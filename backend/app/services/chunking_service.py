import re
from typing import List, Dict, Any, Optional
from langchain_text_splitters import RecursiveCharacterTextSplitter

try:
    import tiktoken
    _cl100k_encoder = tiktoken.get_encoding("cl100k_base")
except Exception:
    _cl100k_encoder = None

DEFAULT_CHUNK_SIZE = 750
DEFAULT_CHUNK_OVERLAP = 140
MIN_CHUNK_CHARS = 80
# all-MiniLM-L6-v2 supports 256 WordPiece tokens; keeping chunks <= 210 tokens avoids truncation
MAX_EMBED_TOKENS = 210

STRATEGY_FIXED_NO_OVERLAP = "fixed_no_overlap"
STRATEGY_FIXED_OVERLAP = "fixed_overlap"
STRATEGY_SEMANTIC_PARAGRAPH = "semantic_paragraph"

SUPPORTED_STRATEGIES = [
    STRATEGY_FIXED_NO_OVERLAP,
    STRATEGY_FIXED_OVERLAP,
    STRATEGY_SEMANTIC_PARAGRAPH
]


class ChunkingService:
    def __init__(self, chunk_size: int = DEFAULT_CHUNK_SIZE, chunk_overlap: int = DEFAULT_CHUNK_OVERLAP):
        self.chunk_size = chunk_size
        self.chunk_overlap = chunk_overlap
        self._init_splitters()

    def _init_splitters(self):
        self.splitter_overlap = RecursiveCharacterTextSplitter(
            chunk_size=self.chunk_size,
            chunk_overlap=self.chunk_overlap,
            separators=["\n\n", "\n", ". ", " ", ""]
        )
        self.splitter_no_overlap = RecursiveCharacterTextSplitter(
            chunk_size=500,
            chunk_overlap=0,
            separators=["\n\n", "\n", ". ", " ", ""]
        )

    def estimate_token_count(self, text: str) -> int:
        """
        Accurate model-dependent token count using BPE tokenization (cl100k_base)
        when available, falling back to subword ratio estimation.
        """
        if not text:
            return 0
        if _cl100k_encoder is not None:
            try:
                return len(_cl100k_encoder.encode(text, disallowed_special=()))
            except Exception:
                pass
        words = text.split()
        return max(len(words), int(len(text) / 3.85))

    def _extract_section_title(self, text: str, current_title: str = "") -> str:
        """Heuristically extracts section or markdown header from text snippet."""
        for line in text.splitlines():
            line_str = line.strip()
            if line_str.startswith("#"):
                heading = line_str.lstrip("#").strip()
                if heading:
                    return heading
            if line_str.isupper() and 4 < len(line_str) < 60:
                return line_str.strip()
        return current_title

    def _is_heading_line(self, paragraph: str) -> bool:
        lines = [ln.strip() for ln in paragraph.splitlines() if ln.strip()]
        if len(lines) != 1:
            return False
        ln = lines[0]
        return ln.startswith("#") or (ln.isupper() and 4 < len(ln) < 60)

    def _chunk_semantic_paragraph(
        self,
        text: str,
        target_size: int = 680,
        max_size: int = 850,
        initial_section: str = ""
    ) -> List[Dict[str, Any]]:
        """
        Heading- and paragraph-aware semantic chunking:
        - Keeps headings attached to the paragraph that follows them.
        - Avoids splitting mid-sentence or splitting short paragraphs unnecessarily.
        - Respects embedding token budget (MAX_EMBED_TOKENS).
        - Merges trailing tiny fragments when compatible.
        """
        paragraphs = re.split(r"\n\s*\n", text)
        chunks: List[Dict[str, Any]] = []
        curr_buffer: List[str] = []
        curr_len = 0
        current_section = initial_section
        pending_heading = ""

        def _flush_buffer():
            nonlocal curr_buffer, curr_len
            if curr_buffer:
                merged = "\n\n".join(curr_buffer).strip()
                if merged:
                    chunks.append({"text": merged, "section_title": current_section})
                curr_buffer = []
                curr_len = 0

        for p in paragraphs:
            clean_p = p.strip()
            if not clean_p:
                continue

            if self._is_heading_line(clean_p):
                # Flush previous section before starting a new heading
                if curr_buffer:
                    _flush_buffer()
                current_section = self._extract_section_title(clean_p, current_section)
                pending_heading = clean_p
                continue

            if pending_heading:
                clean_p = f"{pending_heading}\n{clean_p}"
                pending_heading = ""

            current_section = self._extract_section_title(clean_p, current_section)
            p_len = len(clean_p)
            p_tokens = self.estimate_token_count(clean_p)

            # Split overly long single paragraph by sentences while respecting max_size and token cap
            if p_len > max_size or p_tokens > MAX_EMBED_TOKENS:
                _flush_buffer()
                sentences = re.split(r"(?<=[.?!])\s+", clean_p)
                s_buffer: List[str] = []
                s_len = 0
                for s in sentences:
                    clean_s = s.strip()
                    if not clean_s:
                        continue
                    candidate = " ".join(s_buffer + [clean_s]).strip()
                    if s_buffer and (
                        s_len + len(clean_s) > max_size
                        or self.estimate_token_count(candidate) > MAX_EMBED_TOKENS
                    ):
                        chunks.append({"text": " ".join(s_buffer).strip(), "section_title": current_section})
                        # Carry over last sentence as overlap when small enough
                        overlap_seed = s_buffer[-1] if len(s_buffer[-1]) <= 180 else ""
                        s_buffer = [overlap_seed, clean_s] if overlap_seed else [clean_s]
                        s_len = sum(len(x) for x in s_buffer)
                    else:
                        s_buffer.append(clean_s)
                        s_len += len(clean_s)
                if s_buffer:
                    chunks.append({"text": " ".join(s_buffer).strip(), "section_title": current_section})
                continue

            candidate_text = "\n\n".join(curr_buffer + [clean_p]).strip()
            if curr_buffer and (
                curr_len + p_len > target_size
                or self.estimate_token_count(candidate_text) > MAX_EMBED_TOKENS
            ):
                _flush_buffer()
                curr_buffer = [clean_p]
                curr_len = p_len
            else:
                curr_buffer.append(clean_p)
                curr_len += p_len

        if pending_heading:
            curr_buffer.append(pending_heading)

        _flush_buffer()

        # Merge small trailing fragments into preceding chunk if within max_size
        merged_chunks: List[Dict[str, Any]] = []
        for ch in chunks:
            if (
                merged_chunks
                and len(ch["text"]) < MIN_CHUNK_CHARS
                and len(merged_chunks[-1]["text"]) + len(ch["text"]) + 2 <= max_size + 100
                and self.estimate_token_count(merged_chunks[-1]["text"] + "\n\n" + ch["text"]) <= MAX_EMBED_TOKENS
            ):
                merged_chunks[-1]["text"] = f"{merged_chunks[-1]['text']}\n\n{ch['text']}"
            else:
                merged_chunks.append(ch)

        return merged_chunks

    def chunk_text(
        self,
        text: str,
        strategy: str = STRATEGY_FIXED_OVERLAP,
        chunk_size: Optional[int] = None,
        chunk_overlap: Optional[int] = None
    ) -> List[Dict[str, Any]]:
        """
        Splits text into chunks using the specified chunking strategy.
        Preserves backward compatibility while supporting multi-strategy experimentation.
        """
        pages = [{"page_number": 1, "text": text}]
        return self.chunk_document_pages(
            pages=pages,
            strategy=strategy,
            chunk_size=chunk_size,
            chunk_overlap=chunk_overlap
        )

    def chunk_document_pages(
        self,
        pages: List[Dict[str, Any]],
        strategy: str = STRATEGY_FIXED_OVERLAP,
        chunk_size: Optional[int] = None,
        chunk_overlap: Optional[int] = None
    ) -> List[Dict[str, Any]]:
        """
        Splits page-aware documents into chunks while preserving page numbers,
        section headings, and chunk index sequences.
        """
        if not pages:
            return []

        c_size = chunk_size or self.chunk_size
        c_overlap = chunk_overlap if chunk_overlap is not None else self.chunk_overlap

        if strategy == STRATEGY_FIXED_NO_OVERLAP:
            splitter = RecursiveCharacterTextSplitter(
                chunk_size=c_size if chunk_size else 500,
                chunk_overlap=0,
                separators=["\n\n", "\n", ". ", " ", ""]
            )
        elif strategy == STRATEGY_FIXED_OVERLAP:
            splitter = RecursiveCharacterTextSplitter(
                chunk_size=c_size,
                chunk_overlap=c_overlap,
                separators=["\n\n", "\n", ". ", " ", ""]
            )
        else:
            splitter = None

        all_chunks: List[Dict[str, Any]] = []
        global_idx = 0
        current_section = ""

        for page in pages:
            page_num = page.get("page_number", 1)
            page_text = (page.get("text") or "").strip()
            if not page_text:
                continue

            current_section = self._extract_section_title(page_text, current_section)

            if strategy == STRATEGY_SEMANTIC_PARAGRAPH:
                raw_pieces = self._chunk_semantic_paragraph(
                    page_text,
                    target_size=c_size,
                    max_size=c_size + 170,
                    initial_section=current_section
                )
                for item in raw_pieces:
                    raw_str = item["text"].strip()
                    sec = item["section_title"] or current_section
                    current_section = sec
                    if not raw_str:
                        continue
                    all_chunks.append({
                        "chunk_index": global_idx,
                        "chunk_text": raw_str,
                        "character_count": len(raw_str),
                        "token_count": self.estimate_token_count(raw_str),
                        "page_number": page_num,
                        "section_title": sec,
                        "strategy": strategy
                    })
                    global_idx += 1
            else:
                raw_pieces = splitter.split_text(page_text)
                for piece in raw_pieces:
                    raw_str = piece.strip()
                    if not raw_str:
                        continue
                    current_section = self._extract_section_title(raw_str, current_section)
                    all_chunks.append({
                        "chunk_index": global_idx,
                        "chunk_text": raw_str,
                        "character_count": len(raw_str),
                        "token_count": self.estimate_token_count(raw_str),
                        "page_number": page_num,
                        "section_title": current_section,
                        "strategy": strategy
                    })
                    global_idx += 1

        return all_chunks


default_chunking_service = ChunkingService()

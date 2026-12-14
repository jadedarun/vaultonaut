import re
import unicodedata
from collections import Counter
from typing import List, Dict, Any


def preprocess_text(raw_text: str) -> str:
    """
    Normalizes and cleans extracted document text while preserving
    paragraph boundaries, headings, lists, and code blocks.
    """
    if not raw_text:
        return ""

    # 1. Unicode Normalization
    text = unicodedata.normalize("NFC", raw_text)

    # 2. Control Character Filter (keep \n \t \r)
    text = "".join(
        ch for ch in text
        if ch in ("\n", "\t", "\r") or (ord(ch) >= 32 and ord(ch) != 127)
    )

    # 3. Normalize horizontal whitespace inside lines without collapsing indentation/structure
    lines = []
    for line in text.splitlines():
        cleaned_line = re.sub(r"[ \t]{2,}", " ", line.rstrip())
        lines.append(cleaned_line)
    text = "\n".join(lines)

    # 4. Collapse 3+ consecutive newlines into 2 (paragraphs)
    text = re.sub(r"\n{3,}", "\n\n", text)

    return text.strip()


def strip_repeated_headers_footers(pages: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """
    Detects and removes boilerplate headers/footers repeated across >= 60% of pages
    in multi-page documents (minimum 3 pages) while preserving page numbers.
    """
    if not pages or len(pages) < 3:
        return pages

    total_pages = len(pages)
    threshold = max(3, int(total_pages * 0.6))

    first_lines = []
    last_lines = []
    for page in pages:
        lines = [ln.strip() for ln in (page.get("text") or "").splitlines() if ln.strip()]
        if not lines:
            continue
        first_norm = re.sub(r"\d+", "#", lines[0])
        last_norm = re.sub(r"\d+", "#", lines[-1])
        if len(lines[0]) <= 120:
            first_lines.append(first_norm)
        if len(lines) > 1 and len(lines[-1]) <= 120:
            last_lines.append(last_norm)

    repeated_headers = {line for line, cnt in Counter(first_lines).items() if cnt >= threshold}
    repeated_footers = {line for line, cnt in Counter(last_lines).items() if cnt >= threshold}

    if not repeated_headers and not repeated_footers:
        return pages

    cleaned_pages = []
    for page in pages:
        lines = (page.get("text") or "").splitlines()
        if lines:
            first_non_empty = next((i for i, ln in enumerate(lines) if ln.strip()), None)
            if first_non_empty is not None:
                norm = re.sub(r"\d+", "#", lines[first_non_empty].strip())
                if norm in repeated_headers:
                    lines[first_non_empty] = ""
            last_non_empty = next((i for i in range(len(lines) - 1, -1, -1) if lines[i].strip()), None)
            if last_non_empty is not None and last_non_empty != first_non_empty:
                norm = re.sub(r"\d+", "#", lines[last_non_empty].strip())
                if norm in repeated_footers:
                    lines[last_non_empty] = ""

        cleaned_text = preprocess_text("\n".join(lines))
        if cleaned_text:
            cleaned_pages.append({
                "page_number": page.get("page_number", 1),
                "text": cleaned_text
            })

    return cleaned_pages if cleaned_pages else pages

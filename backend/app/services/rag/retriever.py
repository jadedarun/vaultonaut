import re
from typing import List, Dict, Any, Optional, Set
from sqlalchemy.orm import Session

from app.config.settings import settings
from app.models.chunk import DocumentChunk
from app.services.embedding_service import embedding_service
from app.services.vector_store import vector_store_service
from app.services.rag.query_processor import normalize_query

MAX_CONTEXT_CHARS = 12000

QUERY_STOP_WORDS: Set[str] = {
    "the", "and", "that", "have", "for", "not", "with", "you", "this", "but", "his",
    "from", "they", "say", "her", "she", "will", "one", "all", "would", "there",
    "their", "what", "out", "about", "who", "get", "which", "when", "make", "can",
    "like", "time", "just", "him", "know", "take", "into", "your", "some", "could",
    "them", "see", "other", "than", "then", "now", "only", "come", "its", "over",
    "also", "back", "after", "use", "two", "how", "our", "work", "first", "well",
    "even", "new", "want", "because", "any", "these", "give", "most", "are", "was",
    "were", "been", "being", "does", "did", "explain", "describe", "summarize", "tell"
}


def _extract_query_terms(query: str) -> List[str]:
    tokens = re.findall(r"[a-zA-Z0-9_\-\.]{2,}", (query or "").lower())
    return [t for t in tokens if t not in QUERY_STOP_WORDS]


def _compute_lexical_score(query: str, query_terms: List[str], chunk_text: str, section_title: str = "") -> float:
    """
    Computes a bounded [0.0, 1.0] lexical relevance score using:
    - Query term coverage in chunk text
    - Exact multi-word phrase match bonus
    - Section heading overlap bonus
    """
    if not query_terms or not chunk_text:
        return 0.0

    text_lower = chunk_text.lower()
    sec_lower = (section_title or "").lower()

    matched_terms = sum(1 for t in set(query_terms) if t in text_lower)
    term_coverage = matched_terms / len(set(query_terms))

    phrase_bonus = 0.0
    if len(query_terms) >= 2:
        clean_q = normalize_query(query).lower()
        if clean_q in text_lower:
            phrase_bonus = 0.35
        else:
            bigrams = [f"{query_terms[i]} {query_terms[i + 1]}" for i in range(len(query_terms) - 1)]
            if any(bg in text_lower for bg in bigrams):
                phrase_bonus = 0.20

    section_bonus = 0.0
    if sec_lower:
        sec_hits = sum(1 for t in set(query_terms) if t in sec_lower)
        if sec_hits > 0:
            section_bonus = min(0.20, 0.10 * sec_hits)

    score = min(1.0, (term_coverage * 0.55) + phrase_bonus + section_bonus)
    return round(score, 4)


class HybridRetriever:
    def retrieve(
        self,
        user_id: str,
        query: str,
        top_k: Optional[int] = None,
        similarity_threshold: Optional[float] = None,
        db: Optional[Session] = None,
        document_id: Optional[str] = None,
        knowledge_id: Optional[str] = None
    ) -> List[Dict[str, Any]]:
        """
        Hybrid semantic + lexical retrieval with reranking and strict user isolation.
        1. Embeds normalized standalone query.
        2. Queries ChromaDB for top candidate pool (candidate_k = max(top_k * 3, 12)).
        3. Optionally supplements with lexical matches from PostgreSQL DocumentChunk rows
           owned strictly by user_id when exact acronyms/terms are missed by dense embeddings.
        4. Reranks candidates by combined dense cosine similarity + lexical signal.
        5. Enforces threshold gatekeeping to reject out-of-domain queries.
        """
        clean_query = normalize_query(query)
        if not clean_query:
            return []

        effective_top_k = top_k or settings.RAG_TOP_K
        effective_threshold = (
            similarity_threshold
            if similarity_threshold is not None
            else settings.RAG_SIMILARITY_THRESHOLD
        )

        query_vector = embedding_service.generate_query_embedding(clean_query)
        candidate_k = max(effective_top_k * 3, 12)

        # Fetch dense semantic candidates without pre-filtering so hybrid reranking can calibrate properly
        dense_candidates = vector_store_service.similarity_query(
            user_id=str(user_id),
            query_embedding=query_vector,
            top_k=candidate_k,
            score_threshold=None,
            document_id=document_id,
            knowledge_id=knowledge_id
        )

        query_terms = _extract_query_terms(clean_query)
        merged_by_key: Dict[str, Dict[str, Any]] = {}

        for cand in dense_candidates:
            txt = (cand.get("chunk_text") or "").strip()
            if not txt:
                continue
            meta = cand.get("metadata") or {}
            sec = meta.get("section_title", "")
            dense_sim = float(cand.get("similarity_score", 0.0))
            lex_score = _compute_lexical_score(clean_query, query_terms, txt, sec)
            hybrid_score = round(min(1.0, (0.72 * dense_sim) + (0.28 * lex_score)), 4)

            dedup_key = f"{meta.get('document_id', '')}:{meta.get('chunk_index', '')}:{txt[:80]}"
            merged_by_key[dedup_key] = {
                **cand,
                "lexical_score": lex_score,
                "hybrid_score": hybrid_score
            }

        # Supplement with DB lexical hits scoped strictly to user_id when high-signal terms exist
        if db is not None and query_terms and not document_id and not knowledge_id:
            try:
                user_chunks = db.query(DocumentChunk).filter(
                    DocumentChunk.user_id == (user_id if not isinstance(user_id, str) else __import__("uuid").UUID(user_id))
                ).limit(400).all()

                for db_c in user_chunks:
                    txt = (db_c.chunk_text or "").strip()
                    if not txt:
                        continue
                    meta = db_c.metadata_json or {}
                    sec = meta.get("section_title", "")
                    lex_score = _compute_lexical_score(clean_query, query_terms, txt, sec)
                    if lex_score < 0.45:
                        continue

                    doc_id_str = str(db_c.document_id) if db_c.document_id else ""
                    dedup_key = f"{doc_id_str}:{db_c.chunk_index}:{txt[:80]}"
                    if dedup_key not in merged_by_key:
                        merged_by_key[dedup_key] = {
                            "vector_id": f"db_chunk_{db_c.id}",
                            "chunk_text": txt,
                            "similarity_score": round(lex_score * 0.65, 4),
                            "lexical_score": lex_score,
                            "hybrid_score": round(lex_score * 0.70, 4),
                            "metadata": {
                                "user_id": str(user_id),
                                "document_id": doc_id_str,
                                "knowledge_id": str(db_c.knowledge_id) if db_c.knowledge_id else "",
                                "chunk_index": db_c.chunk_index,
                                "page_number": meta.get("page_number", 1),
                                "section_title": sec,
                                "title": meta.get("original_filename") or "Document",
                                "original_filename": meta.get("original_filename") or "Document",
                                "category": "Documents",
                            }
                        }
            except Exception:
                pass

        # Relevance gating
        filtered: List[Dict[str, Any]] = []
        for item in merged_by_key.values():
            dense_sim = float(item.get("similarity_score", 0.0))
            lex_score = float(item.get("lexical_score", 0.0))

            passes_dense = dense_sim >= effective_threshold
            passes_hybrid = lex_score >= 0.45 and dense_sim >= max(0.18, effective_threshold - 0.15)
            if passes_dense or passes_hybrid:
                filtered.append(item)

        # Fallback soft floor ONLY when threshold is moderate/low and nothing met strict floor
        if not filtered and effective_threshold > 0.20 and effective_threshold <= 0.55:
            for item in merged_by_key.values():
                if float(item.get("similarity_score", 0.0)) >= 0.20 and float(item.get("lexical_score", 0.0)) >= 0.25:
                    filtered.append(item)

        # Sort by hybrid score descending, then dense similarity
        filtered.sort(
            key=lambda x: (x.get("hybrid_score", 0.0), x.get("similarity_score", 0.0)),
            reverse=True
        )

        # Enforce top_k and character context budget
        final_results: List[Dict[str, Any]] = []
        char_budget = MAX_CONTEXT_CHARS
        for item in filtered:
            if len(final_results) >= effective_top_k:
                break
            chunk_len = len(item.get("chunk_text", ""))
            if final_results and char_budget - chunk_len < 0:
                break
            final_results.append(item)
            char_budget -= chunk_len

        return final_results


hybrid_retriever = HybridRetriever()

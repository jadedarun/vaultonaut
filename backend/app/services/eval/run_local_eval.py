"""
Reproducible RAG evaluation script comparing Baseline (fixed_overlap + dense-only)
vs Enhanced (semantic_paragraph + hybrid semantic/lexical retriever + conversational rewrite).

Usage:
    python -m app.services.eval.run_local_eval
"""
import math
import time
import uuid
import json
from typing import Dict, Any, List

from app.database.session import SessionLocal
from app.models.document import Document
from app.models.chunk import DocumentChunk
from app.models.user import User
from app.services import vector_sync_service
from app.services.embedding_service import embedding_service
from app.services.vector_store import vector_store_service
from app.services.chunking_service import STRATEGY_FIXED_OVERLAP, STRATEGY_SEMANTIC_PARAGRAPH
from app.services.rag.query_processor import rewrite_conversational_query
from app.services.rag.retriever import hybrid_retriever
from app.services.rag.rag_service import rag_service
from app.services.eval.dataset_service import (
    BENCHMARK_DOCUMENT_TITLE,
    BENCHMARK_DOCUMENT_CONTENT,
    BENCHMARK_ITEMS,
)

SECOND_DOCUMENT_TITLE = "Vault Security & Retrieval Design.md"
SECOND_DOCUMENT_CONTENT = """# Vault Security and Retrieval Architecture

## Authentication Isolation
Every document, note, and vector passage is strictly scoped to the owning user identifier. Cross-tenant queries cannot access another user's chunks.

## Adaptive Context Windows
Vaultonaut bounds retrieved context to 12,000 characters while preserving document page numbers, section titles, and source excerpts for reliable attribution.
"""

FOLLOW_UP_CASES: List[Dict[str, Any]] = [
    {
        "history": [
            {"role": "user", "content": "Explain the Circuit Breaker pattern in distributed services."}
        ],
        "question": "What are its three discrete states?",
        "expected_keywords": ["Closed", "Open", "Half-Open"],
        "expected_doc": BENCHMARK_DOCUMENT_TITLE,
    },
    {
        "history": [
            {"role": "user", "content": "Describe how Raft handles cluster consensus."}
        ],
        "question": "How many nodes are needed for quorum in a 5 node cluster?",
        "expected_keywords": ["quorum", "3 nodes", "floor(N/2)"],
        "expected_doc": BENCHMARK_DOCUMENT_TITLE,
    },
    {
        "history": [
            {"role": "user", "content": "Tell me about consistent hashing for data partitioning."}
        ],
        "question": "How many keys move when a node fails?",
        "expected_keywords": ["K/N", "remapped"],
        "expected_doc": BENCHMARK_DOCUMENT_TITLE,
    },
    {
        "history": [],
        "question": "How does Vaultonaut enforce cross-tenant isolation and context size limits?",
        "expected_keywords": ["owning user identifier", "12,000 characters"],
        "expected_doc": SECOND_DOCUMENT_TITLE,
    },
]


def _score_ir(retrieved_texts: List[str], expected_keywords: List[str], k: int = 5) -> Dict[str, float]:
    kw_lower = [k.lower() for k in expected_keywords if k]
    if not kw_lower:
        return {"hit": 1.0 if not retrieved_texts else 0.0, "mrr": 1.0, "recall": 1.0, "precision": 1.0}

    first_relevant_rank = None
    relevant_chunks = 0
    matched_keywords = set()

    for idx, txt in enumerate(retrieved_texts[:k]):
        tl = txt.lower()
        chunk_hits = [kw for kw in kw_lower if kw in tl]
        if chunk_hits:
            relevant_chunks += 1
            matched_keywords.update(chunk_hits)
            if first_relevant_rank is None:
                first_relevant_rank = idx + 1

    hit = 1.0 if matched_keywords else 0.0
    mrr = (1.0 / first_relevant_rank) if first_relevant_rank else 0.0
    recall = len(matched_keywords) / len(kw_lower)
    precision = relevant_chunks / min(k, len(retrieved_texts)) if retrieved_texts else 0.0
    return {"hit": hit, "mrr": mrr, "recall": recall, "precision": precision}


def _cleanup_eval_user(db, user_id: uuid.UUID) -> None:
    try:
        vector_store_service.collection.delete(where={"user_id": str(user_id)})
    except Exception:
        pass
    try:
        db.query(DocumentChunk).filter(DocumentChunk.user_id == user_id).delete()
        db.query(Document).filter(Document.user_id == user_id).delete()
        db.query(User).filter(User.id == user_id).delete()
        db.commit()
    except Exception:
        db.rollback()


def _seed_user_docs(db, user_id: uuid.UUID, strategy: str) -> None:
    for title, content in [
        (BENCHMARK_DOCUMENT_TITLE, BENCHMARK_DOCUMENT_CONTENT),
        (SECOND_DOCUMENT_TITLE, SECOND_DOCUMENT_CONTENT),
    ]:
        doc = Document(
            id=uuid.uuid4(),
            user_id=user_id,
            original_filename=title,
            stored_filename=f"eval_{uuid.uuid4().hex}.md",
            file_extension=".md",
            mime_type="text/markdown",
            file_size=len(content.encode("utf-8")),
            storage_path=f"eval/{uuid.uuid4().hex}.md",
            status="completed",
            processing_stage="completed",
            checksum_sha256=uuid.uuid4().hex,
        )
        db.add(doc)
        db.commit()
        db.refresh(doc)
        vector_sync_service.process_ai_indexing(
            db=db,
            document=doc,
            text_content=content,
            strategy=strategy,
        )


def run_evaluation() -> Dict[str, Any]:
    db = SessionLocal()
    baseline_user_id = uuid.uuid4()
    enhanced_user_id = uuid.uuid4()
    other_user_id = uuid.uuid4()

    try:
        for uid, prefix in [
            (baseline_user_id, "baseline"),
            (enhanced_user_id, "enhanced"),
            (other_user_id, "isolated"),
        ]:
            db.add(
                User(
                    id=uid,
                    email=f"{prefix}_{uid.hex[:8]}@eval.local",
                    full_name=f"Eval {prefix}",
                    google_id=f"eval-{uid.hex[:12]}",
                    email_verified=True,
                    is_active=True,
                )
            )
        db.commit()

        _seed_user_docs(db, baseline_user_id, STRATEGY_FIXED_OVERLAP)
        _seed_user_docs(db, enhanced_user_id, STRATEGY_SEMANTIC_PARAGRAPH)

        # Evaluate Baseline (vector-only similarity_query, fixed_overlap, no query rewrite)
        baseline_scores = []
        baseline_refusals_correct = 0
        baseline_neg_total = 0
        baseline_latencies = []

        for item in BENCHMARK_ITEMS:
            t0 = time.perf_counter()
            qvec = embedding_service.generate_query_embedding(item["question"])
            hits = vector_store_service.similarity_query(
                user_id=str(baseline_user_id),
                query_embedding=qvec,
                top_k=5,
                score_threshold=0.45,
            )
            elapsed = (time.perf_counter() - t0) * 1000
            baseline_latencies.append(elapsed)

            if item.get("is_unanswerable"):
                baseline_neg_total += 1
                if len(hits) == 0:
                    baseline_refusals_correct += 1
            else:
                texts = [h.get("chunk_text", "") for h in hits]
                baseline_scores.append(_score_ir(texts, item.get("relevant_chunk_keywords", [])))

        # Baseline on follow-up cases (raw follow-up question without rewriting)
        baseline_followup_scores = []
        for fc in FOLLOW_UP_CASES:
            t0 = time.perf_counter()
            qvec = embedding_service.generate_query_embedding(fc["question"])
            hits = vector_store_service.similarity_query(
                user_id=str(baseline_user_id),
                query_embedding=qvec,
                top_k=5,
                score_threshold=0.45,
            )
            baseline_latencies.append((time.perf_counter() - t0) * 1000)
            baseline_followup_scores.append(_score_ir([h.get("chunk_text", "") for h in hits], fc["expected_keywords"]))

        # Evaluate Enhanced (semantic_paragraph + HybridRetriever + conversational rewrite)
        enhanced_scores = []
        enhanced_refusals_correct = 0
        enhanced_neg_total = 0
        enhanced_latencies = []
        citations_with_complete_meta = 0
        total_retrieved_for_citations = 0

        for item in BENCHMARK_ITEMS:
            t0 = time.perf_counter()
            hits = hybrid_retriever.retrieve(
                user_id=str(enhanced_user_id),
                query=item["question"],
                top_k=5,
                similarity_threshold=0.45,
                db=db,
            )
            elapsed = (time.perf_counter() - t0) * 1000
            enhanced_latencies.append(elapsed)

            for h in hits:
                total_retrieved_for_citations += 1
                meta = h.get("metadata") or {}
                if (meta.get("original_filename") or meta.get("title")) and meta.get("page_number") and h.get("chunk_text"):
                    citations_with_complete_meta += 1

            if item.get("is_unanswerable"):
                enhanced_neg_total += 1
                if len(hits) == 0:
                    enhanced_refusals_correct += 1
            else:
                texts = [h.get("chunk_text", "") for h in hits]
                enhanced_scores.append(_score_ir(texts, item.get("relevant_chunk_keywords", [])))

        enhanced_followup_scores = []
        for fc in FOLLOW_UP_CASES:
            t0 = time.perf_counter()
            rewritten = rewrite_conversational_query(
                query=fc["question"],
                history=fc["history"],
                use_llm=False,  # deterministic reproducible evaluation
            )
            hits = hybrid_retriever.retrieve(
                user_id=str(enhanced_user_id),
                query=rewritten,
                top_k=5,
                similarity_threshold=0.45,
                db=db,
            )
            enhanced_latencies.append((time.perf_counter() - t0) * 1000)
            enhanced_followup_scores.append(_score_ir([h.get("chunk_text", "") for h in hits], fc["expected_keywords"]))

        # User Isolation verification: other_user_id has 0 documents
        isolation_hits = hybrid_retriever.retrieve(
            user_id=str(other_user_id),
            query="What is the CAP theorem?",
            top_k=5,
            similarity_threshold=0.1,
            db=db,
        )

        # Optional live Gemini end-to-end generation probe
        e2e_probe = {"executed": False, "error": None, "latency_ms": None, "grounded": None, "citations": 0}
        try:
            t0 = time.perf_counter()
            res = rag_service.answer_question(
                db=db,
                user_id=enhanced_user_id,
                query="What are the three discrete states of a Circuit Breaker?",
                top_k=5,
                similarity_threshold=0.45,
            )
            e2e_probe = {
                "executed": True,
                "error": None,
                "latency_ms": round((time.perf_counter() - t0) * 1000, 1),
                "grounded": res.get("grounded"),
                "grounding_status": res.get("grounding_status"),
                "citations": len(res.get("citations") or []),
            }
        except Exception as exc:
            e2e_probe = {"executed": False, "error": str(exc), "latency_ms": None, "grounded": None, "citations": 0}

        def _avg(lst, key):
            return round(sum(x[key] for x in lst) / len(lst), 4) if lst else 0.0

        report = {
            "dataset_counts": {
                "benchmark_answerable": len(baseline_scores),
                "benchmark_unanswerable": baseline_neg_total,
                "follow_up_and_multi_doc": len(FOLLOW_UP_CASES),
            },
            "baseline": {
                "recall_at_5": _avg(baseline_scores, "recall"),
                "mrr": _avg(baseline_scores, "mrr"),
                "precision_at_5": _avg(baseline_scores, "precision"),
                "hit_rate_at_5": _avg(baseline_scores, "hit"),
                "unanswerable_refusal_rate": round(baseline_refusals_correct / max(1, baseline_neg_total), 4),
                "followup_hit_rate": _avg(baseline_followup_scores, "hit"),
                "followup_recall": _avg(baseline_followup_scores, "recall"),
                "avg_retrieval_latency_ms": round(sum(baseline_latencies) / max(1, len(baseline_latencies)), 2),
            },
            "enhanced": {
                "recall_at_5": _avg(enhanced_scores, "recall"),
                "mrr": _avg(enhanced_scores, "mrr"),
                "precision_at_5": _avg(enhanced_scores, "precision"),
                "hit_rate_at_5": _avg(enhanced_scores, "hit"),
                "unanswerable_refusal_rate": round(enhanced_refusals_correct / max(1, enhanced_neg_total), 4),
                "followup_hit_rate": _avg(enhanced_followup_scores, "hit"),
                "followup_recall": _avg(enhanced_followup_scores, "recall"),
                "citation_metadata_completeness": round(
                    citations_with_complete_meta / max(1, total_retrieved_for_citations), 4
                ),
                "avg_retrieval_latency_ms": round(sum(enhanced_latencies) / max(1, len(enhanced_latencies)), 2),
            },
            "user_isolation_zero_leak": len(isolation_hits) == 0,
            "live_e2e_generation_probe": e2e_probe,
        }
        return report
    finally:
        _cleanup_eval_user(db, baseline_user_id)
        _cleanup_eval_user(db, enhanced_user_id)
        _cleanup_eval_user(db, other_user_id)
        db.close()


if __name__ == "__main__":
    results = run_evaluation()
    print(json.dumps(results, indent=2))

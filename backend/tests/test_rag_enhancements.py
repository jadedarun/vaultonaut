import io
import math
import uuid
import pytest
import fitz

from app.models.user import User
from app.models.document import Document
from app.models.conversation import Conversation, ConversationMessage
from app.core.security import create_access_token
from app.services.text_preprocessor import strip_repeated_headers_footers
from app.services.chunking_service import (
    default_chunking_service,
    STRATEGY_SEMANTIC_PARAGRAPH,
    MAX_EMBED_TOKENS,
)
from app.services.embedding_service import embedding_service
from app.services.vector_store import vector_store_service
from app.services.document_service import check_duplicate_document
from app.services.rag.query_processor import needs_contextual_rewrite, rewrite_conversational_query
from app.services.rag.retriever import hybrid_retriever
from app.services.rag.context_builder import context_builder_service
from app.services.rag.citation_service import citation_service


@pytest.fixture
def enh_user(db_session):
    user = User(
        id=uuid.uuid4(),
        google_id=f"google_enh_{uuid.uuid4().hex[:8]}",
        email=f"enh_{uuid.uuid4().hex[:8]}@example.com",
        full_name="RAG Enhancement Test User",
        email_verified=True,
        is_active=True,
    )
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)
    return user


@pytest.fixture
def second_user(db_session):
    user = User(
        id=uuid.uuid4(),
        google_id=f"google_iso_{uuid.uuid4().hex[:8]}",
        email=f"iso_{uuid.uuid4().hex[:8]}@example.com",
        full_name="Isolated User",
        email_verified=True,
        is_active=True,
    )
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)
    return user


@pytest.fixture
def enh_headers(enh_user):
    token = create_access_token(user_id=enh_user.id, email=enh_user.email)
    return {"Authorization": f"Bearer {token}"}


def test_strip_repeated_headers_and_footers():
    pages = [
        {"page_number": i, "text": f"Confidential Company Handbook\nUnique topic for page {i} details.\nPage {i} of 4"}
        for i in range(1, 5)
    ]
    cleaned = strip_repeated_headers_footers(pages)
    assert len(cleaned) == 4
    for i, page in enumerate(cleaned, start=1):
        assert "Confidential Company Handbook" not in page["text"]
        assert f"Page {i} of 4" not in page["text"]
        assert f"Unique topic for page {i} details." in page["text"]
        assert page["page_number"] == i


def test_scanned_pdf_rejected_gracefully(client, enh_headers):
    doc = fitz.open()
    doc.new_page()  # blank / image-only PDF page with no extractable text
    pdf_bytes = doc.tobytes()
    doc.close()

    files = {"file": ("scanned_notes.pdf", io.BytesIO(pdf_bytes), "application/pdf")}
    response = client.post("/api/documents/upload", headers=enh_headers, files=files)
    assert response.status_code == 422
    body = response.json()
    detail = (body.get("message") or body.get("detail") or "").lower()
    assert "scanned" in detail or "text" in detail


def test_semantic_chunking_attaches_headings_and_respects_token_cap():
    long_body = " ".join(["Consensus algorithms ensure replicas agree on ordered state transitions."] * 45)
    sample = f"## Consensus Fundamentals\n\n{long_body}\n\n## Second Section\n\nShort explanation about quorum math."
    chunks = default_chunking_service.chunk_text(sample, strategy=STRATEGY_SEMANTIC_PARAGRAPH)
    assert len(chunks) >= 2
    assert any("## Consensus Fundamentals" in c["chunk_text"] for c in chunks)
    for c in chunks:
        assert default_chunking_service.estimate_token_count(c["chunk_text"]) <= MAX_EMBED_TOKENS + 15


def test_embedding_service_produces_unit_normalized_vectors():
    vectors = embedding_service.generate_embeddings(["Fault tolerance uses retries with jitter."])
    assert len(vectors) == 1
    vec = vectors[0]
    assert len(vec) == 384
    norm = math.sqrt(sum(v * v for v in vec))
    assert abs(norm - 1.0) < 0.02


def test_conversational_query_rewriter_handles_followups():
    history = [
        {"role": "user", "content": "Explain the Circuit Breaker pattern in distributed services."}
    ]
    assert needs_contextual_rewrite("What are its three discrete states?", history) is True
    assert needs_contextual_rewrite("Explain consistent hashing with a virtual circular ring in detail", history) is False

    rewritten = rewrite_conversational_query("What are its three states?", history, use_llm=False)
    assert "Circuit Breaker" in rewritten
    assert "three states" in rewritten


def test_hybrid_retriever_user_isolation_and_lexical_boost(db_session, enh_user, second_user):
    text_secret = "Project Zephyr achieves RPO = 0 via synchronous primary-replica replication."
    vec = embedding_service.generate_embeddings([text_secret])[0]
    doc_id = str(uuid.uuid4())

    try:
        vector_store_service.upsert_chunks(
            user_id=str(enh_user.id),
            document_id=doc_id,
            knowledge_id=None,
            chunks=[{
                "db_chunk_id": f"{enh_user.id.hex[:8]}_{doc_id[:8]}_0",
                "chunk_text": text_secret,
                "chunk_index": 0,
                "character_count": len(text_secret),
                "token_count": 16,
                "page_number": 3,
                "section_title": "Replication",
                "strategy": STRATEGY_SEMANTIC_PARAGRAPH,
            }],
            embeddings=[vec],
            document_metadata={
                "title": "Zephyr Architecture",
                "original_filename": "zephyr.md",
                "category": "Documents",
            },
        )

        # Owning user finds exact match via hybrid retrieval
        own_hits = hybrid_retriever.retrieve(
            user_id=str(enh_user.id),
            query="What is Project Zephyr RPO?",
            top_k=3,
            similarity_threshold=0.35,
            db=db_session,
        )
        assert len(own_hits) >= 1
        assert "Zephyr" in own_hits[0]["chunk_text"]

        # Another user must never retrieve enh_user's chunks
        other_hits = hybrid_retriever.retrieve(
            user_id=str(second_user.id),
            query="What is Project Zephyr RPO?",
            top_k=5,
            similarity_threshold=0.1,
            db=db_session,
        )
        assert other_hits == []
    finally:
        try:
            vector_store_service.collection.delete(where={"user_id": str(enh_user.id)})
        except Exception:
            pass


def test_chat_distinguishes_empty_vault_and_processing(client, db_session, enh_user, enh_headers):
    # 1. Empty vault
    r1 = client.post("/api/chat", headers=enh_headers, json={"query": "Summarize my notes."})
    assert r1.status_code == 200
    assert r1.json()["grounded"] is False
    assert r1.json()["grounding_status"] == "EMPTY_VAULT"

    # 2. Active processing document (no completed docs yet)
    doc = Document(
        id=uuid.uuid4(),
        user_id=enh_user.id,
        original_filename="in_flight.pdf",
        stored_filename="in_flight.pdf",
        file_extension=".pdf",
        mime_type="application/pdf",
        file_size=1024,
        storage_path="/tmp/in_flight.pdf",
        status="embedding",
        processing_stage="embedding",
        checksum_sha256="in_flight_chk_123",
    )
    db_session.add(doc)
    db_session.commit()

    r2 = client.post("/api/chat", headers=enh_headers, json={"query": "Summarize my notes."})
    assert r2.status_code == 200
    assert r2.json()["grounded"] is False
    assert r2.json()["grounding_status"] == "PROCESSING"


def test_citation_service_propagates_document_id_and_page_number():
    doc_id = str(uuid.uuid4())
    _, raw_citations = context_builder_service.format_context([
        {
            "chunk_text": "Raft requires a quorum of floor(N/2) + 1 nodes.",
            "similarity_score": 0.89,
            "metadata": {
                "document_id": doc_id,
                "original_filename": "consensus.pdf",
                "title": "Consensus Guide",
                "page_number": 7,
                "section_title": "Raft Quorum",
                "chunk_index": 2,
            },
        }
    ])
    citations = citation_service.format_citations(raw_citations)
    assert len(citations) == 1
    cit = citations[0]
    assert cit["document_id"] == doc_id
    assert cit["page_number"] == 7
    assert cit["section_title"] == "Raft Quorum"
    assert "quorum" in cit["chunk_text"]


def test_message_feedback_endpoint(client, db_session, enh_user, enh_headers):
    conv = Conversation(user_id=enh_user.id, title="Feedback Check")
    db_session.add(conv)
    db_session.flush()
    msg = ConversationMessage(
        conversation_id=conv.id,
        role="assistant",
        content="Here is your answer.",
        retrieval_metadata={"grounded": True},
    )
    db_session.add(msg)
    db_session.commit()

    ok = client.post(
        f"/api/chat/messages/{msg.id}/feedback",
        headers=enh_headers,
        json={"feedback": "up"},
    )
    assert ok.status_code == 200
    assert ok.json()["feedback"] == "up"

    bad = client.post(
        f"/api/chat/messages/{msg.id}/feedback",
        headers=enh_headers,
        json={"feedback": "invalid_value"},
    )
    assert bad.status_code == 422


def test_duplicate_check_ignores_failed_uploads(db_session, enh_user):
    checksum = "failed_checksum_abc123"
    failed_doc = Document(
        id=uuid.uuid4(),
        user_id=enh_user.id,
        original_filename="retry_me.pdf",
        stored_filename="retry_me.pdf",
        file_extension=".pdf",
        mime_type="application/pdf",
        file_size=500,
        storage_path="/tmp/retry_me.pdf",
        status="failed",
        processing_stage="text_extraction",
        checksum_sha256=checksum,
    )
    db_session.add(failed_doc)
    db_session.commit()

    assert check_duplicate_document(db_session, enh_user.id, checksum) is False

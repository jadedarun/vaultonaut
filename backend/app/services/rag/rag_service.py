import re
import uuid
import time
from typing import Optional, Dict, Any, List, Tuple
from sqlalchemy.orm import Session

from app.config.settings import settings
from app.core.logging import logger
from app.models.document import Document
from app.models.knowledge import Knowledge
from app.services.rag.query_processor import normalize_query, rewrite_conversational_query
from app.services.rag.retriever import hybrid_retriever
from app.services.rag.context_builder import context_builder_service
from app.services.rag.prompt_builder import prompt_builder_service
from app.services.rag.citation_service import citation_service
from app.services.rag.providers.factory import LLMProviderFactory
from app.services.rag import conversation_service

NO_CONTEXT_REFUSAL = (
    "I couldn't find enough information in your documents to answer that confidently. "
    "Try rephrasing your question or adding more relevant material."
)
EMPTY_VAULT_STATUS = "EMPTY_VAULT"
PROCESSING_STATUS = "PROCESSING"


class RAGService:
    def verify_grounding(self, answer: str, citations: List[Dict[str, Any]]) -> Tuple[str, float]:
        """
        Evaluates faithfulness and groundedness of the generated answer against retrieved context.
        Returns (grounding_status, grounding_score):
          - "REFUSED": When model correctly refused due to lack of evidence
          - "SUPPORTED": Claims are heavily grounded in retrieved chunks (>=60% overlap)
          - "PARTIALLY_SUPPORTED": Partial lexical grounding (35%-59%)
          - "UNSUPPORTED": Claims do not match retrieved chunks (<35%)
        """
        clean_ans = (answer or "").strip().lower()
        if (
            NO_CONTEXT_REFUSAL.lower() in clean_ans
            or "couldn't find enough information" in clean_ans
            or "not enough information" in clean_ans
        ):
            return "REFUSED", 1.0

        if not citations:
            return "UNSUPPORTED", 0.0

        context_text = " ".join([c.get("chunk_text", "") for c in citations]).lower()
        answer_words = set(re.findall(r"\b[a-zA-Z0-9_-]{3,}\b", clean_ans))
        stop_words = {
            "the", "and", "that", "have", "for", "not", "with", "you", "this", "but", "his",
            "from", "they", "say", "her", "she", "will", "one", "all", "would", "there",
            "their", "what", "out", "about", "who", "get", "which", "when", "make", "can",
            "like", "time", "just", "him", "know", "take", "into", "your", "some", "could",
            "them", "see", "other", "than", "then", "now", "look", "only", "come", "its",
            "over", "think", "also", "back", "after", "use", "two", "how", "our", "work",
            "first", "well", "even", "new", "want", "because", "any", "these", "give",
            "day", "most", "us", "are", "was", "were", "been", "being", "does", "did",
            "source", "page", "based", "uploaded", "documents", "document"
        }

        content_words = [w for w in answer_words if w not in stop_words]
        if not content_words:
            return "SUPPORTED", 1.0

        matched = sum(1 for w in content_words if w in context_text)
        overlap_ratio = matched / len(content_words)

        if overlap_ratio >= 0.60:
            return "SUPPORTED", round(overlap_ratio, 2)
        elif overlap_ratio >= 0.35:
            return "PARTIALLY_SUPPORTED", round(overlap_ratio, 2)
        else:
            return "UNSUPPORTED", round(overlap_ratio, 2)

    def _inspect_user_vault_state(self, db: Session, user_id: uuid.UUID) -> str:
        """
        Determines whether no-context was caused by an empty vault, active processing,
        or simply lack of matching passages in existing documents.
        """
        try:
            total_docs = db.query(Document).filter(Document.user_id == user_id).count()
            total_notes = db.query(Knowledge).filter(
                Knowledge.user_id == user_id,
                Knowledge.category.notin_(["Flashcards", "Quizzes"])
            ).count()
            if total_docs == 0 and total_notes == 0:
                return EMPTY_VAULT_STATUS

            completed_docs = db.query(Document).filter(
                Document.user_id == user_id,
                Document.status == "completed"
            ).count()
            processing_docs = db.query(Document).filter(
                Document.user_id == user_id,
                Document.status.in_([
                    "uploading", "stored", "text_extraction", "metadata_extraction",
                    "knowledge_creation", "chunking", "embedding", "vector_indexed"
                ])
            ).count()
            if completed_docs == 0 and total_notes == 0 and processing_docs > 0:
                return PROCESSING_STATUS
        except Exception as err:
            logger.debug(f"Vault state check fallback: {err}")
        return "REFUSED"

    def execute_rag_query(
        self,
        user_id: str,
        query: str,
        top_k: Optional[int] = None,
        similarity_threshold: Optional[float] = None,
        db: Optional[Session] = None,
        history: Optional[List[Dict[str, str]]] = None
    ) -> Dict[str, Any]:
        """
        Executes hybrid retrieval + Gemini generation without persisting chat threads.
        Used by evaluation benchmarks and stateless callers.
        """
        start_time = time.time()
        clean_query = normalize_query(query)
        retrieval_query = rewrite_conversational_query(clean_query, history or [], use_llm=False)

        raw_chunks = hybrid_retriever.retrieve(
            user_id=str(user_id),
            query=retrieval_query,
            top_k=top_k,
            similarity_threshold=similarity_threshold,
            db=db
        )
        retrieval_latency_ms = round((time.time() - start_time) * 1000, 2)

        if not raw_chunks:
            return {
                "content": NO_CONTEXT_REFUSAL,
                "grounded": False,
                "grounding_status": "REFUSED",
                "grounding_score": 1.0,
                "retrieved_count": 0,
                "citations": [],
                "raw_chunks": [],
                "model_name": settings.GEMINI_MODEL,
                "retrieval_latency_ms": retrieval_latency_ms,
                "llm_latency_ms": 0.0,
                "total_latency_ms": retrieval_latency_ms
            }

        context_str, raw_citations = context_builder_service.format_context(raw_chunks)
        citations = citation_service.format_citations(raw_citations)

        system_prompt = prompt_builder_service.build_system_prompt()
        rag_prompt = prompt_builder_service.build_rag_prompt(
            user_question=clean_query,
            context_str=context_str,
            history=history
        )

        llm_start_time = time.time()
        try:
            provider = LLMProviderFactory.get_provider("gemini")
            llm_output = provider.generate_response(
                prompt=rag_prompt,
                system_prompt=system_prompt,
                temperature=settings.RAG_TEMPERATURE
            )
            llm_latency_ms = round((time.time() - llm_start_time) * 1000, 2)
            assistant_content = llm_output.get("content", "").strip() or NO_CONTEXT_REFUSAL
            model_name = llm_output.get("model", settings.GEMINI_MODEL)
        except Exception as err:
            logger.error(f"Generation error during RAG evaluation: {err}")
            llm_latency_ms = round((time.time() - llm_start_time) * 1000, 2)
            assistant_content = "Relevant document content was retrieved, but generation encountered an error."
            model_name = settings.GEMINI_MODEL

        total_latency_ms = round((time.time() - start_time) * 1000, 2)
        grounding_status, grounding_score = self.verify_grounding(assistant_content, citations)
        grounded = grounding_status in ["SUPPORTED", "PARTIALLY_SUPPORTED"]

        return {
            "content": assistant_content,
            "grounded": grounded,
            "grounding_status": grounding_status,
            "grounding_score": grounding_score,
            "retrieved_count": len(citations),
            "citations": citations,
            "raw_chunks": raw_chunks,
            "model_name": model_name,
            "retrieval_latency_ms": retrieval_latency_ms,
            "llm_latency_ms": llm_latency_ms,
            "total_latency_ms": total_latency_ms
        }

    def answer_question(
        self,
        db: Session,
        user_id: uuid.UUID,
        query: str,
        conversation_id: Optional[uuid.UUID] = None,
        top_k: Optional[int] = None,
        similarity_threshold: Optional[float] = None,
        response_style: Optional[str] = "detailed"
    ) -> Dict[str, Any]:
        """
        Executes end-to-end conversation-aware grounded RAG pipeline:
        1. Resolve/Create Conversation Thread.
        2. Record User prompt in DB.
        3. Rewrite conversational follow-up into standalone query when needed.
        4. Hybrid semantic + lexical retrieval scoped strictly to user_id.
        5. Grounding & vault-state check (Empty Vault / Processing / Refused).
        6. Construct bounded prompt & generate response.
        7. Verify Grounding and persist citation metadata.
        """
        start_time = time.time()
        clean_query = normalize_query(query)

        # 1. Resolve Conversation Session
        if conversation_id:
            conv = conversation_service.get_conversation_by_id(db, conversation_id, user_id)
        else:
            conv = conversation_service.create_conversation(db, user_id, title=clean_query[:40])

        # Capture prior history before adding the new message
        prior_history = [
            {"role": m.role, "content": m.content}
            for m in (conv.messages or [])
        ]

        # 2. Record User Message
        user_msg = conversation_service.add_message(
            db=db,
            conversation_id=conv.id,
            role="user",
            content=clean_query
        )

        # 3. Conversation-aware standalone query rewriting
        retrieval_query = rewrite_conversational_query(clean_query, prior_history, use_llm=True)
        if retrieval_query != clean_query:
            logger.info("Rewrote conversational follow-up query for retrieval.")

        # 4. Hybrid Semantic + Lexical Retrieval scoped strictly to user_id
        raw_chunks = hybrid_retriever.retrieve(
            user_id=str(user_id),
            query=retrieval_query,
            top_k=top_k,
            similarity_threshold=similarity_threshold,
            db=db
        )

        # 5. Grounding Check: Insufficient Context / Empty Vault / Processing
        if not raw_chunks:
            retrieval_latency = round((time.time() - start_time) * 1000, 2)
            vault_state = self._inspect_user_vault_state(db, user_id)
            refusal_metadata = {
                "retrieved_count": 0,
                "citations": [],
                "retrieval_latency_ms": retrieval_latency,
                "llm_latency_ms": 0,
                "total_latency_ms": retrieval_latency,
                "grounded": False,
                "grounding_status": vault_state,
                "grounding_score": 1.0,
                "model_name": settings.GEMINI_MODEL
            }

            assistant_msg = conversation_service.add_message(
                db=db,
                conversation_id=conv.id,
                role="assistant",
                content=NO_CONTEXT_REFUSAL,
                retrieval_metadata=refusal_metadata
            )

            return {
                "conversation_id": conv.id,
                "conversation_title": conv.title,
                "user_message_id": user_msg.id,
                "message_id": assistant_msg.id,
                "role": "assistant",
                "content": NO_CONTEXT_REFUSAL,
                "grounded": False,
                "grounding_status": vault_state,
                "grounding_score": 1.0,
                "retrieved_count": 0,
                "citations": [],
                "model_name": settings.GEMINI_MODEL,
                "latency_ms": refusal_metadata
            }

        # 6. Build Context & Format Citations
        context_str, raw_citations = context_builder_service.format_context(raw_chunks)
        citations = citation_service.format_citations(raw_citations)

        # 7. Construct Prompt & Invoke Generation Provider
        system_prompt = prompt_builder_service.build_system_prompt()
        rag_prompt = prompt_builder_service.build_rag_prompt(
            user_question=clean_query,
            context_str=context_str,
            history=prior_history,
            response_style=response_style
        )

        retrieval_latency_ms = round((time.time() - start_time) * 1000, 2)
        llm_start_time = time.time()

        try:
            provider = LLMProviderFactory.get_provider("gemini")
            llm_output = provider.generate_response(
                prompt=rag_prompt,
                system_prompt=system_prompt,
                temperature=settings.RAG_TEMPERATURE
            )
            llm_latency_ms = round((time.time() - llm_start_time) * 1000, 2)
            assistant_content = llm_output.get("content", "").strip() or NO_CONTEXT_REFUSAL
            model_name = llm_output.get("model", settings.GEMINI_MODEL)
        except Exception as err:
            logger.error(f"Generation error during chat: {err}")
            llm_latency_ms = round((time.time() - llm_start_time) * 1000, 2)
            assistant_content = "I ran into a temporary issue while preparing your answer. Please try again in a moment."
            model_name = settings.GEMINI_MODEL

        total_latency_ms = round((time.time() - start_time) * 1000, 2)

        # 8. Verify Grounding
        grounding_status, grounding_score = self.verify_grounding(assistant_content, citations)
        grounded = grounding_status in ["SUPPORTED", "PARTIALLY_SUPPORTED"]

        meta_payload = {
            "retrieved_count": len(citations),
            "citations": citations,
            "retrieval_latency_ms": retrieval_latency_ms,
            "llm_latency_ms": llm_latency_ms,
            "total_latency_ms": total_latency_ms,
            "grounded": grounded,
            "grounding_status": grounding_status,
            "grounding_score": grounding_score,
            "model_name": model_name
        }

        # 9. Persist Assistant Response in DB
        assistant_msg = conversation_service.add_message(
            db=db,
            conversation_id=conv.id,
            role="assistant",
            content=assistant_content,
            retrieval_metadata=meta_payload
        )

        # 10. Return Complete Response Object
        return {
            "conversation_id": conv.id,
            "conversation_title": conv.title,
            "user_message_id": user_msg.id,
            "message_id": assistant_msg.id,
            "role": "assistant",
            "content": assistant_content,
            "grounded": grounded,
            "grounding_status": grounding_status,
            "grounding_score": grounding_score,
            "retrieved_count": len(citations),
            "citations": citations,
            "model_name": model_name,
            "latency_ms": meta_payload
        }


rag_service = RAGService()

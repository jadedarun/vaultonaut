import re
from typing import List, Dict
from app.core.logging import logger
from app.config.settings import settings
from app.services.rag.providers.factory import LLMProviderFactory

FOLLOW_UP_PATTERNS = (
    r"\b(it|its|that|this|those|these|they|them|he|she)\b",
    r"\b(first|second|third|fourth|last|previous|above|latter|former)\b",
    r"\b(more detail|elaborate|clarify|explain further|example of|what about|how about|why does|expand on)\b",
)

REWRITE_SYSTEM_PROMPT = (
    "You rewrite follow-up user questions into concise standalone search queries. "
    "Use ONLY the user's prior questions and topic context to resolve pronouns or references. "
    "Do not invent facts or answer the question. Output only the rewritten search query."
)


def normalize_query(query: str) -> str:
    """Cleans extraneous whitespace while preserving technical terms and symbols."""
    if not query:
        return ""
    return re.sub(r"\s+", " ", query).strip()


def needs_contextual_rewrite(query: str, history: List[Dict[str, str]]) -> bool:
    """Detects whether a query depends on prior conversation turns."""
    if not history:
        return False
    q_clean = normalize_query(query)
    if not q_clean:
        return False

    q_lower = q_clean.lower()
    for pat in FOLLOW_UP_PATTERNS:
        if re.search(pat, q_lower):
            return True

    # Very short queries inside an active conversation often omit the subject
    if len(q_clean.split()) <= 5:
        return True

    return False


def _deterministic_fallback_rewrite(query: str, history: List[Dict[str, str]]) -> str:
    """Anchors a follow-up query to recent user topic terms without LLM calls."""
    prior_user_msgs = [
        normalize_query(m.get("content", ""))
        for m in history
        if m.get("role") == "user" and m.get("content")
    ]
    if not prior_user_msgs:
        return query
    last_topic = prior_user_msgs[-1][:140]
    return f"{query} ({last_topic})"


def rewrite_conversational_query(
    query: str,
    history: List[Dict[str, str]],
    use_llm: bool = True
) -> str:
    """
    Rewrites a conversational follow-up into a standalone retrieval query.
    Bounds history strictly to the last 4 messages (capped at 1200 chars) and
    never treats assistant claims as verified evidence.
    """
    clean_q = normalize_query(query)
    if not needs_contextual_rewrite(clean_q, history):
        return clean_q

    recent = history[-4:]
    history_lines = []
    budget = 1200
    for msg in recent:
        role_label = "User" if msg.get("role") == "user" else "Assistant"
        snippet = normalize_query(msg.get("content", ""))[:300]
        if not snippet:
            continue
        line = f"{role_label}: {snippet}"
        if budget - len(line) < 0:
            break
        history_lines.append(line)
        budget -= len(line)

    if not history_lines:
        return clean_q

    if use_llm and settings.GEMINI_API_KEY:
        try:
            provider = LLMProviderFactory.get_provider("gemini")
            rewrite_prompt = (
                "Conversation history:\n"
                + "\n".join(history_lines)
                + f"\n\nFollow-up question: {clean_q}\n\nStandalone search query:"
            )
            res = provider.generate_response(
                prompt=rewrite_prompt,
                system_prompt=REWRITE_SYSTEM_PROMPT,
                temperature=0.0,
                max_tokens=96
            )
            rewritten = normalize_query(res.get("content", "").strip().strip('"').strip("'"))
            if rewritten and len(rewritten) >= 4:
                return rewritten
        except Exception as err:
            logger.debug(f"Query rewrite fallback activated: {err}")

    return _deterministic_fallback_rewrite(clean_q, history)

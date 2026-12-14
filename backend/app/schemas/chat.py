import uuid
from datetime import datetime
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, ConfigDict, Field


class ChatRequest(BaseModel):
    query: str = Field(..., min_length=1, description="User prompt / question for Vaultonaut")
    conversation_id: Optional[uuid.UUID] = Field(default=None, description="Existing conversation thread ID")
    top_k: Optional[int] = Field(default=5, ge=1, le=50, description="Top-K items to retrieve")
    similarity_threshold: Optional[float] = Field(default=None, ge=0.0, le=1.0, description="Minimum similarity score filter")
    response_style: Optional[str] = Field(default="detailed", description="Response style preference: detailed, concise, or bullets")


class CitationItem(BaseModel):
    source_num: int
    document_id: Optional[str] = None
    document_title: str
    filename: str
    category: str
    page_number: int = 1
    section_title: Optional[str] = ""
    chunk_index: int
    similarity_score: float
    vector_id: Optional[str] = None
    snippet: str
    chunk_text: Optional[str] = ""


class ChatResponse(BaseModel):
    conversation_id: uuid.UUID
    conversation_title: str
    user_message_id: uuid.UUID
    message_id: uuid.UUID
    role: str
    content: str
    grounded: bool
    grounding_status: Optional[str] = "SUPPORTED"
    retrieved_count: int
    citations: List[CitationItem]
    model_name: str
    latency_ms: Dict[str, Any]


class MessageFeedbackRequest(BaseModel):
    feedback: Optional[str] = Field(default=None, pattern="^(up|down)$", description="User feedback: up, down, or null")


class ConversationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    created_at: datetime
    updated_at: datetime


class ConversationMessageResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    conversation_id: uuid.UUID
    role: str
    content: str
    token_count: int
    retrieval_metadata: Dict[str, Any]
    created_at: datetime


class ConversationDetailResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    created_at: datetime
    updated_at: datetime
    messages: List[ConversationMessageResponse]


class RenameConversationRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=255, description="New conversation title")

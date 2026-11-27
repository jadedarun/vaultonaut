import uuid
from datetime import datetime
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, ConfigDict


class PipelineStageItem(BaseModel):
    id: str
    label: str
    status: str  # pending | processing | completed | failed | unavailable
    details: Optional[str] = None
    duration_ms: Optional[int] = None


class DocumentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: uuid.UUID
    knowledge_id: Optional[uuid.UUID] = None
    original_filename: str
    stored_filename: str
    file_extension: str
    mime_type: str
    file_size: int
    status: str
    processing_stage: str
    checksum_sha256: str
    page_count: Optional[int] = None
    word_count: Optional[int] = None
    character_count: Optional[int] = None
    token_count: Optional[int] = None
    chunk_count: Optional[int] = None
    processing_duration_ms: Optional[int] = None
    reading_time: Optional[int] = None
    language: Optional[str] = None
    uploaded_at: datetime
    processed_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime
    pipeline_stages: Optional[List[PipelineStageItem]] = None


class DocumentListResponse(BaseModel):
    items: List[DocumentResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class DocumentStatusResponse(BaseModel):
    id: uuid.UUID
    original_filename: str
    status: str
    processing_stage: str
    page_count: Optional[int] = None
    word_count: Optional[int] = None
    character_count: Optional[int] = None
    token_count: Optional[int] = None
    chunk_count: Optional[int] = None
    processing_duration_ms: Optional[int] = None
    processed_at: Optional[datetime] = None
    pipeline_stages: Optional[List[PipelineStageItem]] = None


class DocumentStatisticsResponse(BaseModel):
    total_documents: int
    completed_count: int
    failed_count: int
    processing_count: int
    total_storage_bytes: int
    total_storage_mb: float
    file_types: Dict[str, int]
    chunks_created: int
    vectors_stored: int
    documents_indexed: int
    avg_chunk_size: float
    embedding_model: str
    ai_ready_count: int
    total_conversations: Optional[int] = 0
    total_flashcards: Optional[int] = 0
    total_questions: Optional[int] = 0
    total_quizzes: Optional[int] = 0
    total_flashcard_decks: Optional[int] = 0
    total_study_materials: Optional[int] = 0
    total_tokens_processed: Optional[int] = 0
    total_words_extracted: Optional[int] = 0
    total_collections: Optional[int] = 0

import uuid
from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, ConfigDict


class OverviewMetrics(BaseModel):
    total_documents: int
    total_collections: int
    total_words_extracted: int
    total_tokens_processed: int
    total_chunks_generated: int
    total_embeddings_created: int
    total_conversations: int
    total_questions_asked: int

    ai_ready_documents: Optional[int] = 0
    total_study_materials: Optional[int] = 0
    flashcard_decks: Optional[int] = 0
    total_flashcards: Optional[int] = 0
    quizzes_count: Optional[int] = 0
    total_quiz_questions: Optional[int] = 0

    model_config = ConfigDict(from_attributes=True)


class FileTypeCount(BaseModel):
    extension: str
    count: int
    percentage: float


class RecentDocumentItem(BaseModel):
    id: uuid.UUID
    title: str
    file_extension: str
    file_size_formatted: str
    status: str
    uploaded_at: datetime
    has_study_materials: bool


class KnowledgeLibraryAnalysis(BaseModel):
    total_documents: int
    ai_ready_count: int
    file_type_distribution: List[FileTypeCount]
    total_storage_mb: float
    total_words: int
    total_pages: int
    total_reading_time_mins: int
    documents_with_study_materials: int
    recent_documents: List[RecentDocumentItem]


class DailyActivityPoint(BaseModel):
    date: str
    label: str
    questions: int
    documents: int
    study_materials: int


class StudyActivity(BaseModel):
    time_range: str
    period_questions: int
    period_conversations: int
    period_materials: int
    daily_activity: List[DailyActivityPoint]


class MostStudiedItem(BaseModel):
    document_id: Optional[uuid.UUID] = None
    title: str
    file_extension: str
    query_citations_count: int
    has_flashcards: bool
    has_quiz: bool
    last_studied_at: Optional[datetime] = None


class ActivityEvent(BaseModel):
    id: str
    event_type: str
    title: str
    details: str
    timestamp: datetime
    target_id: Optional[str] = None
    target_type: Optional[str] = None


class LearningProgress(BaseModel):
    quizzes_available: int
    total_quiz_questions: int
    flashcard_decks: int
    total_flashcards: int
    quiz_attempts_recorded: bool
    message: str


class LearningInsight(BaseModel):
    id: str
    category: str
    title: str
    text: str
    type: str


class DocumentAnalytics(BaseModel):
    documents_uploaded_over_time: List[DailyActivityPoint]
    pdf_count: int
    docx_count: int
    txt_count: int
    md_count: int
    file_type_distribution: List[FileTypeCount]
    processing_success_rate: float
    failed_documents_count: int
    average_processing_duration_sec: float
    total_indexed_documents: int


class KnowledgeAnalytics(BaseModel):
    knowledge_growth_over_time: List[DailyActivityPoint]
    recent_documents: List[RecentDocumentItem]
    most_frequently_accessed: List[MostStudiedItem]
    collection_distribution: List[FileTypeCount]


class AIUsageAnalytics(BaseModel):
    total_conversations: int
    total_questions_asked: int
    most_active_collections: List[str]
    ai_usage_over_time: List[DailyActivityPoint]


class AnalyticsOverviewResponse(BaseModel):
    time_range: str
    has_data: bool
    overview: OverviewMetrics
    document_analytics: Optional[DocumentAnalytics] = None
    knowledge_analytics: Optional[KnowledgeAnalytics] = None
    ai_usage_analytics: Optional[AIUsageAnalytics] = None
    knowledge_library: Optional[KnowledgeLibraryAnalysis] = None
    study_activity: Optional[StudyActivity] = None
    most_studied: Optional[List[MostStudiedItem]] = None
    learning_progress: Optional[LearningProgress] = None
    recent_activity: Optional[List[ActivityEvent]] = None
    insights: Optional[List[LearningInsight]] = None

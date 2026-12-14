import os
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    PROJECT_NAME: str = "Vaultonaut Backend API"
    VERSION: str = "1.0.0"
    ENVIRONMENT: str = "development"

    # Database
    DATABASE_URL: str = "postgresql://postgres:postgres@localhost:5432/vaultonaut_db"

    # JWT Security
    JWT_SECRET: str = "super-secret-key-change-this-in-production-vaultonaut-2026"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 10080  # 7 days
    DEVELOPER_PASSWORD: str = "vaultonaut-dev-pass-2026"
    ENABLE_DEV_AUTH_BYPASS: bool = False

    # Google OAuth
    GOOGLE_CLIENT_ID: str = "1049489293832-ool2v684u0df5a34cc1jnjeg3t2mv35u.apps.googleusercontent.com"

    # Gemini & RAG Configuration
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-3.5-flash"
    RAG_SIMILARITY_THRESHOLD: float = 0.25
    RAG_TOP_K: int = 5
    RAG_TEMPERATURE: float = 0.2

    # CORS
    ALLOWED_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"

    @property
    def cors_origins(self) -> List[str]:
        return [origin.strip() for origin in self.ALLOWED_ORIGINS.split(",") if origin.strip()]

    model_config = SettingsConfigDict(
        env_file=os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), ".env"),
        env_file_encoding="utf-8",
        extra="ignore"
    )


settings = Settings()

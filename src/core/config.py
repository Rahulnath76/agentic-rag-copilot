from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

PROJECT_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=PROJECT_ROOT / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # App
    app_name: str = "Agentic RAG"
    admin_api_key: str = "change-me"
    upload_dir: str = str(PROJECT_ROOT / "data" / "uploads")
    audit_db_path: str = str(PROJECT_ROOT / "data" / "audit.db")

    # API Keys (loaded from .env)
    groq_api_key: str
    tavily_api_key: str
    pinecone_api_key: str

    # LLM
    groq_model: str = "openai/gpt-oss-20b"
    llm_temperature: float = 0.0

    # Embeddings
    embedding_model: str = "multilingual-e5-large"
    embedding_dimension: int = 1024

    # Pinecone
    pinecone_index_name: str = "industry-agentic-rag-kb"
    pinecone_namespace: str = "industry-agentic-rag"
    pinecone_cloud: str = "aws"
    pinecone_region: str = "us-east-1"
    pinecone_metric: str = "cosine"
    top_k: int = 4

    # Chunking
    chunk_size: int = 1000
    chunk_overlap: int = 150

    # Web Search (Tavily)
    tavily_max_results: int = 5

    # Agent
    max_retries: int = 1


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()

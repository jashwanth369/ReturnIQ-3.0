from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict

PROJECT_ROOT = Path(__file__).resolve().parents[2]
DATABASE_DIR = PROJECT_ROOT / "database"
DATABASE_DIR.mkdir(parents=True, exist_ok=True)
SQLITE_URL = f"sqlite:///{(DATABASE_DIR / 'returniq.db').as_posix()}"


class Settings(BaseSettings):
    app_name: str = "ReturnIQ API"
    frontend_origin: str = "http://localhost:5173"
    # Local, server-free database. Override with DATABASE_URL only if needed.
    database_url: str = SQLITE_URL
    model_dir: str = "models/tfidf"
    model_config = SettingsConfigDict(
        env_file=str(PROJECT_ROOT / ".env"),
        extra="ignore"
    )


settings = Settings()

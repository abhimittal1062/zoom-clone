"""Environment-based application configuration."""

from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv

load_dotenv()


class Settings:
    """Small settings object without an additional configuration dependency."""

    app_name: str = "VideoMeet API"
    _frontend_origins: str = os.getenv("FRONTEND_URL", "http://localhost:3000")
    frontend_url: str = _frontend_origins.split(",")[0].strip().rstrip("/")
    database_url: str = os.getenv("DATABASE_URL", "sqlite:///./zoom_clone.db")

    @property
    def allowed_origins(self) -> list[str]:
        """Return configured frontend origins, supporting comma-separated values."""
        raw_origins = os.getenv("FRONTEND_URL", self.frontend_url)
        return [origin.strip().rstrip("/") for origin in raw_origins.split(",") if origin.strip()]

    def ensure_sqlite_directory(self) -> None:
        """Create the parent directory for an absolute SQLite database path."""
        prefix = "sqlite:///"
        if not self.database_url.startswith(prefix):
            return

        database_path = self.database_url.removeprefix(prefix)
        if database_path.startswith("/"):
            Path(database_path).parent.mkdir(parents=True, exist_ok=True)


settings = Settings()
settings.ensure_sqlite_directory()

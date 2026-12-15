"""Resolve settings. Keep existing SQLite installations in place."""

import os
from pathlib import Path
from urllib.parse import urlsplit

BASE_DIR = Path(__file__).resolve().parent.parent
DATABASE_DIR = BASE_DIR / "database"
DATABASE_DIR.mkdir(exist_ok=True)
legacy = DATABASE_DIR / "agentic_meetings.db"
DB_PATH = Path(
    os.getenv("RESOLVE_DB", legacy if legacy.exists() else DATABASE_DIR / "resolve.db")
)
DATABASE_URL = f"sqlite:///{DB_PATH}"
OLLAMA_BASE_URL = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434").rstrip("/")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "mistral")
LOCAL = {"localhost", "127.0.0.1", "::1"}
DOCKER = os.getenv("RESOLVE_DOCKER") == "1"
PROVIDERS = LOCAL | ({"host.docker.internal"} if DOCKER else set())
REMOTE = urlsplit(OLLAMA_BASE_URL).hostname not in PROVIDERS
WEBHOOK_SECRET = os.getenv("WEBHOOK_SECRET", "")
WEBHOOK_URL = os.getenv("WEBHOOK_URL", "")
API_PREFIX = "/api"
APP_TITLE = "Resolve"
SUBTITLE = "Private Meeting Decisions & Action Tracker"
APP_VERSION = "4.0.0"

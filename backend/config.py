"""
Application configuration settings.
All paths and constants are defined here for easy modification.
"""

import os
from pathlib import Path

# Base directory (project root)
BASE_DIR = Path(__file__).resolve().parent.parent

# Database
DATABASE_DIR = BASE_DIR / "database"
DATABASE_DIR.mkdir(exist_ok=True)
DATABASE_URL = f"sqlite:///{DATABASE_DIR / 'agentic_meetings.db'}"

# File uploads folder (stores uploaded .txt transcript files)
UPLOADS_DIR = BASE_DIR / "uploads"
UPLOADS_DIR.mkdir(exist_ok=True)

# Ollama AI settings (local LLM)
OLLAMA_BASE_URL = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "mistral")

# API settings
API_PREFIX = "/api"
APP_TITLE = "Agentic AI Meeting Management System"
APP_VERSION = "2.0.0"

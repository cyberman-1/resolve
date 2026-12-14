"""
FastAPI Application Entry Point
Agentic AI Meeting Management System

Run with: uvicorn backend.main:app --reload
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse

from backend.config import API_PREFIX, APP_TITLE, APP_VERSION, BASE_DIR
from backend.database import init_db
from backend.routers import meetings, ai, dashboard

# Create FastAPI app
app = FastAPI(
    title=APP_TITLE,
    version=APP_VERSION,
    description=(
        "Upload meeting transcripts and use agentic AI (Ollama) to generate "
        "summaries, key decisions, and action items. Local student project."
    ),
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register API routers
app.include_router(meetings.router, prefix=API_PREFIX)
app.include_router(ai.router, prefix=API_PREFIX)
app.include_router(dashboard.router, prefix=API_PREFIX)


@app.on_event("startup")
def on_startup():
    """Initialize database tables when the app starts."""
    init_db()
    print("[OK] Database initialized at", BASE_DIR / "database" / "agentic_meetings.db")
    print("[OK] Open http://localhost:8000 in your browser")


# Serve frontend static files
FRONTEND_DIR = BASE_DIR / "frontend"
if FRONTEND_DIR.exists():
    app.mount("/css", StaticFiles(directory=FRONTEND_DIR / "css"), name="css")
    app.mount("/js", StaticFiles(directory=FRONTEND_DIR / "js"), name="js")


@app.get("/")
def serve_frontend():
    """Serve the main HTML page."""
    index_path = FRONTEND_DIR / "index.html"
    if index_path.exists():
        return FileResponse(index_path)
    return {"message": f"{APP_TITLE} API is running."}


@app.get("/health")
def health_check():
    """Simple health check endpoint."""
    return {"status": "healthy", "app": APP_TITLE, "version": APP_VERSION}

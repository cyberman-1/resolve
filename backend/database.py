"""
Database connection and session management using SQLAlchemy.
Creates the SQLite engine and provides a dependency for FastAPI routes.
"""

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base

from backend.config import DATABASE_URL

# Create SQLite engine (check_same_thread=False is required for SQLite + FastAPI)
engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False},
    echo=False,  # Set True to see SQL queries in console (useful for debugging)
)

# Session factory - each request gets its own database session
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# Base class for all database models
Base = declarative_base()


def get_db():
    """
    FastAPI dependency that provides a database session.
    Automatically closes the session when the request is done.
    """
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db():
    """Create all database tables if they don't exist, then run migrations."""
    from backend import models  # noqa: F401
    Base.metadata.create_all(bind=engine)
    _migrate_columns()


def _migrate_columns():
    """Add new columns to existing tables (safe for SQLite student project)."""
    migrations = [
        "ALTER TABLE meetings ADD COLUMN participants TEXT DEFAULT ''",
        "ALTER TABLE meetings ADD COLUMN word_count INTEGER DEFAULT 0",
        "ALTER TABLE action_items ADD COLUMN status VARCHAR(20) DEFAULT 'pending'",
    ]
    with engine.connect() as conn:
        for sql in migrations:
            try:
                conn.execute(__import__("sqlalchemy").text(sql))
                conn.commit()
            except Exception:
                pass  # Column already exists

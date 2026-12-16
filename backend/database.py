"""
Database connection and session management using SQLAlchemy.
Creates the SQLite engine and provides a dependency for FastAPI routes.
"""

from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import declarative_base, sessionmaker

from backend.config import DATABASE_URL

# Create SQLite engine (check_same_thread=False is required for SQLite + FastAPI)
engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False},
    hide_parameters=True,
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
    """Add new columns to existing tables (existing SQLite archives)."""
    migrations = [
        "ALTER TABLE meetings ADD COLUMN revision VARCHAR(32) NOT NULL DEFAULT 'initial'",
        "ALTER TABLE meetings ADD COLUMN notes JSON DEFAULT '{}'",
        "ALTER TABLE meetings ADD COLUMN cues JSON DEFAULT '[]'",
        "ALTER TABLE meetings ADD COLUMN participants TEXT DEFAULT ''",
        "ALTER TABLE meetings ADD COLUMN word_count INTEGER DEFAULT 0",
        "ALTER TABLE action_items ADD COLUMN status VARCHAR(20) DEFAULT 'pending'",
    ]
    with engine.begin() as conn:
        inspector = inspect(conn)
        for sql in migrations:
            table, column = sql.split()[2], sql.split()[5]
            if column not in {c["name"] for c in inspector.get_columns(table)}:
                conn.execute(text(sql))
        # SQLite builds without FTS5 can still search using the fallback query.
        columns = {c["name"] for c in inspector.get_columns("meetings")}
        if (
            "transcript" in columns
            and conn.exec_driver_sql(
                "SELECT sqlite_compileoption_used('ENABLE_FTS5')"
            ).scalar()
        ):
            if not inspector.has_table("speech"):
                conn.exec_driver_sql(
                    "CREATE VIRTUAL TABLE speech USING fts5(transcript,content='meetings',content_rowid='id')"
                )
                conn.exec_driver_sql("INSERT INTO speech(speech) VALUES ('rebuild')")
            for event, sql in [
                (
                    "insert",
                    "INSERT INTO speech(rowid,transcript) VALUES(new.id,new.transcript);",
                ),
                (
                    "delete",
                    "INSERT INTO speech(speech,rowid,transcript) VALUES('delete',old.id,old.transcript);",
                ),
                (
                    "update of transcript",
                    "INSERT INTO speech(speech,rowid,transcript) VALUES('delete',old.id,old.transcript); INSERT INTO speech(rowid,transcript) VALUES(new.id,new.transcript);",
                ),
            ]:
                conn.exec_driver_sql(
                    f"CREATE TRIGGER IF NOT EXISTS speech_{event.split()[0]} AFTER {event} ON meetings BEGIN {sql} END"
                )

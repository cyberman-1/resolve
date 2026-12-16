"""
SQLAlchemy database models.
Meetings, summaries, actions and analysis progress.
"""

from uuid import uuid4
from datetime import date, datetime, timezone

from sqlalchemy import JSON, Column, Date, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship

from backend.database import Base


class Meeting(Base):
    """Meeting record - stores uploaded transcript text (no audio)."""

    __tablename__ = "meetings"

    id = Column(Integer, primary_key=True, index=True)
    revision = Column(String(32), nullable=False)
    __mapper_args__ = {
        "version_id_col": revision,
        "version_id_generator": lambda _: uuid4().hex,
    }
    title = Column(String(200), nullable=False)
    notes = Column(JSON, default=dict)
    cues = Column(JSON, default=list)
    job = relationship("AnalysisJob", cascade="all, delete-orphan", uselist=False)
    transcript = Column(Text, nullable=False)
    participants = Column(Text, default="")  # Comma-separated, extracted by AI
    word_count = Column(Integer, default=0)
    meeting_date = Column(Date, nullable=False, default=date.today)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    summary = relationship(
        "Summary", back_populates="meeting", uselist=False, cascade="all, delete-orphan"
    )
    action_items = relationship(
        "ActionItem", back_populates="meeting", cascade="all, delete-orphan"
    )


class Summary(Base):
    """AI-generated meeting summary with key decisions."""

    __tablename__ = "summaries"

    id = Column(Integer, primary_key=True, index=True)
    meeting_id = Column(Integer, ForeignKey("meetings.id"), nullable=False, unique=True)
    summary_text = Column(Text, default="")
    key_decisions = Column(Text, default="")  # JSON array
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    meeting = relationship("Meeting", back_populates="summary")


class ActionItem(Base):
    """Action item with assignee, deadline, and completion status."""

    __tablename__ = "action_items"

    id = Column(Integer, primary_key=True, index=True)
    meeting_id = Column(Integer, ForeignKey("meetings.id"), nullable=False)
    title = Column(String(300), nullable=False)
    assignee = Column(String(100), default="")
    due_date = Column(Date, nullable=True)
    status = Column(String(20), default="pending")  # pending | completed
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    meeting = relationship("Meeting", back_populates="action_items")


class AnalysisJob(Base):
    __tablename__ = "analysis_jobs"
    meeting_id = Column(Integer, ForeignKey("meetings.id"), primary_key=True)
    state = Column(String, default="queued")
    stage = Column(String, default="")
    progress = Column(String, default="")
    error = Column(String, default="")

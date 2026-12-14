"""
Dashboard API - overview statistics for the home page.
"""

from datetime import date

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from backend.database import get_db
from backend.models import Meeting, ActionItem
from backend.schemas import DashboardStats

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("/stats", response_model=DashboardStats)
def get_stats(db: Session = Depends(get_db)):
    meetings = db.query(Meeting).all()
    actions = db.query(ActionItem).all()
    today = date.today()

    analyzed = sum(1 for m in meetings if m.summary is not None)
    completed = sum(1 for a in actions if a.status == "completed")
    overdue = sum(
        1 for a in actions
        if a.due_date and a.due_date < today and a.status != "completed"
    )

    return DashboardStats(
        total_meetings=len(meetings),
        analyzed_meetings=analyzed,
        pending_analysis=len(meetings) - analyzed,
        total_actions=len(actions),
        completed_actions=completed,
        overdue_actions=overdue,
        total_words_processed=sum(m.word_count or 0 for m in meetings),
    )

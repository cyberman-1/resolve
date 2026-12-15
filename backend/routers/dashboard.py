"""
Dashboard API - overview statistics for the home page.
"""

from datetime import date

from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from backend.database import get_db
from backend.models import ActionItem, Meeting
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
        1
        for a in actions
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


@router.get("/actions")
def actions(db: Session = Depends(get_db)):
    return [
        dict(
            id=a.id,
            title=a.title,
            assignee=a.assignee,
            due_date=a.due_date,
            status=a.status,
            meeting_id=a.meeting_id,
            meeting_title=title,
        )
        for a, title in db.query(ActionItem, Meeting.title).join(Meeting).all()
    ]


@router.get("/search")
def search(q: str = "", db: Session = Depends(get_db)):
    from backend.models import Summary
    from backend.schemas import SummaryResponse

    query = q.strip()[:128].casefold()
    results = {"Meetings": [], "Decisions": [], "Action items": []}
    for mid, title, summary in (
        db.query(Meeting.id, Meeting.title, Summary)
        .outerjoin(Summary)
        .order_by(Meeting.created_at.desc())
    ):
        if query in title.casefold():
            results["Meetings"].append(dict(id=mid, title=title))
        if query and summary:
            for i, d in enumerate(
                SummaryResponse.model_validate(summary).key_decisions
            ):
                if query in d.casefold():
                    results["Decisions"].append(
                        dict(id=mid, title=d, meeting=title, target=f"d{i}")
                    )
    if query:
        for a in actions(db):
            if query in a["title"].casefold():
                results["Action items"].append(
                    dict(
                        id=a["meeting_id"],
                        title=a["title"],
                        meeting=a["meeting_title"],
                        target=f"a{a['id']}",
                    )
                )
    if query:
        exists = db.scalar(text("SELECT 1 FROM sqlite_master WHERE name='speech'"))
        if exists and any(c.isalnum() for c in query):
            phrase = '"' + query.replace('"', '""') + '"*'
            rows = db.execute(
                text("""SELECT m.id,m.title,snippet(speech,0,'','','…',12)
                FROM speech JOIN meetings m ON m.id=speech.rowid
                WHERE speech MATCH :phrase ORDER BY rank LIMIT 8"""),
                {"phrase": phrase},
            )
        else:
            rows = (
                db.query(Meeting.id, Meeting.title, Meeting.transcript)
                .filter(Meeting.transcript.icontains(query, autoescape=True))
                .limit(8)
            )
        results["Transcript"] = [
            dict(
                id=i,
                title=excerpt[:250],
                meeting=title,
                target="t" + query.encode().hex(),
            )
            for i, title, excerpt in rows
        ]
    return {k: v[:8] for k, v in results.items()}

"""
Meetings API routes.
Upload, history, detail, download, action item status.
"""

import json
import re
from datetime import date
from typing import List, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from fastapi.responses import PlainTextResponse
from sqlalchemy.orm import Session

from backend.database import get_db
from backend.models import Meeting, Summary, ActionItem
from backend.schemas import TranscriptUpload, MeetingListItem, MeetingDetailResponse, ActionItemResponse
from backend.services.ai_service import ai_service

router = APIRouter(prefix="/meetings", tags=["Meetings"])


def _save_meeting(db, title, transcript, meeting_date):
    """Helper to create and save a meeting record."""
    meeting = Meeting(
        title=title,
        transcript=transcript.strip(),
        meeting_date=meeting_date or date.today(),
        word_count=ai_service.count_words(transcript),
    )
    db.add(meeting)
    db.commit()
    db.refresh(meeting)
    return meeting


@router.post("/upload", response_model=MeetingDetailResponse, status_code=201)
def upload_transcript(data: TranscriptUpload, db: Session = Depends(get_db)):
    """Upload transcript text. Set analyze=true to run AI immediately."""
    meeting = _save_meeting(db, data.title, data.transcript, data.meeting_date)
    return meeting


@router.post("/upload-file", response_model=MeetingDetailResponse, status_code=201)
async def upload_transcript_file(
    title: str = Form(...),
    meeting_date: Optional[str] = Form(None),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    """Upload a .txt transcript file."""
    if not file.filename.endswith(".txt"):
        raise HTTPException(status_code=400, detail="Only .txt files supported. No audio.")

    content = await file.read()
    try:
        transcript = content.decode("utf-8")
    except UnicodeDecodeError:
        transcript = content.decode("latin-1")

    if len(transcript.strip()) < 10:
        raise HTTPException(status_code=400, detail="Transcript too short (min 10 characters).")

    parsed_date = date.today()
    if meeting_date:
        try:
            parsed_date = date.fromisoformat(meeting_date)
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid date. Use YYYY-MM-DD.")

    return _save_meeting(db, title, transcript, parsed_date)


@router.get("/history", response_model=List[MeetingListItem])
def get_meeting_history(
    search: Optional[str] = Query(None),
    status: Optional[str] = Query(None, description="analyzed or pending"),
    db: Session = Depends(get_db),
):
    """List all meetings with optional search and status filter."""
    query = db.query(Meeting).order_by(Meeting.created_at.desc())
    meetings = query.all()

    result = []
    for m in meetings:
        if search and search.lower() not in m.title.lower():
            continue
        has_summary = m.summary is not None
        if status == "analyzed" and not has_summary:
            continue
        if status == "pending" and has_summary:
            continue
        pending = sum(1 for a in m.action_items if a.status == "pending")
        result.append(MeetingListItem(
            id=m.id,
            title=m.title,
            meeting_date=m.meeting_date,
            created_at=m.created_at,
            word_count=m.word_count or 0,
            participants=m.participants or "",
            has_summary=has_summary,
            action_count=len(m.action_items),
            pending_actions=pending,
        ))
    return result


@router.get("/{meeting_id}", response_model=MeetingDetailResponse)
def get_meeting_detail(meeting_id: int, db: Session = Depends(get_db)):
    meeting = db.query(Meeting).filter(Meeting.id == meeting_id).first()
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")
    return meeting


@router.get("/{meeting_id}/download")
def download_summary(meeting_id: int, db: Session = Depends(get_db)):
    """Download formatted .txt intelligence report."""
    meeting = db.query(Meeting).filter(Meeting.id == meeting_id).first()
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")
    if not meeting.summary:
        raise HTTPException(status_code=400, detail="Run AI analysis first.")

    try:
        decisions = json.loads(meeting.summary.key_decisions)
    except (json.JSONDecodeError, TypeError):
        decisions = []

    actions = [
        {
            "title": a.title, "assignee": a.assignee,
            "due_date": str(a.due_date) if a.due_date else None,
            "status": a.status,
        }
        for a in meeting.action_items
    ]

    report = ai_service.format_download_report(
        title=meeting.title,
        meeting_date=str(meeting.meeting_date),
        participants=meeting.participants,
        summary=meeting.summary.summary_text,
        key_decisions=decisions,
        action_items=actions,
    )
    safe_title = re.sub(r"[^\w\-]", "_", meeting.title[:30])
    filename = f"meeting_report_{meeting.id}_{safe_title}.txt"
    return PlainTextResponse(
        content=report,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.patch("/actions/{action_id}/status", response_model=ActionItemResponse)
def toggle_action_status(action_id: int, db: Session = Depends(get_db)):
    """Toggle action item between pending and completed."""
    action = db.query(ActionItem).filter(ActionItem.id == action_id).first()
    if not action:
        raise HTTPException(status_code=404, detail="Action item not found")
    action.status = "completed" if action.status == "pending" else "pending"
    db.commit()
    db.refresh(action)
    return action


@router.delete("/{meeting_id}")
def delete_meeting(meeting_id: int, db: Session = Depends(get_db)):
    meeting = db.query(Meeting).filter(Meeting.id == meeting_id).first()
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")
    db.delete(meeting)
    db.commit()
    return {"message": "Meeting deleted", "id": meeting_id}

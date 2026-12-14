"""
Meetings API routes.
Upload, history, detail, download, action item status.
"""

from datetime import date
from typing import Literal
from urllib.parse import urlsplit

import httpx
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from fastapi.responses import PlainTextResponse
from sqlalchemy.orm import Session, selectinload, defer

from backend import config
from backend.database import get_db
from backend.models import ActionItem, Meeting
from backend.schemas import (
    ActionItemResponse,
    MeetingDetailResponse,
    MeetingListItem,
    TranscriptUpload,
)
from backend.services.ai_service import ai_service
from backend.services.reports import payload, report
from backend.services.transcripts import parse_file

router = APIRouter(prefix="/meetings", tags=["Meetings"])


def _save_meeting(db, title, transcript, meeting_date, cues=None):
    title = title.strip()
    if not 1 <= len(title) <= 200 or len(transcript.strip()) < 10:
        raise HTTPException(400, "Enter a title and at least 10 characters of speech.")
    meeting = Meeting(
        title=title,
        cues=cues or [],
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
    """Upload transcript text."""
    meeting = _save_meeting(db, data.title, data.transcript, data.meeting_date)
    return meeting


@router.post("/upload-file", response_model=MeetingDetailResponse, status_code=201)
async def upload_transcript_file(
    title: str = Form(...),
    meeting_date: str | None = Form(None),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    try:
        text, cues = parse_file(file.filename or "", await file.read(2000001))
        day = date.fromisoformat(meeting_date) if meeting_date else date.today()
    except UnicodeDecodeError:
        raise HTTPException(400, "Save the transcript as UTF-8.")
    except ValueError as exc:
        raise HTTPException(400, str(exc))
    return _save_meeting(db, title, text, day, cues)


@router.get("/history", response_model=list[MeetingListItem])
def get_meeting_history(
    search: str | None = Query(None),
    status: str | None = Query(None, description="analyzed or pending"),
    db: Session = Depends(get_db),
):
    """List all meetings with optional search and status filter."""
    query = (
        db.query(Meeting)
        .options(
            defer(Meeting.transcript),
            defer(Meeting.cues),
            selectinload(Meeting.action_items),
            selectinload(Meeting.summary),
        )
        .order_by(Meeting.created_at.desc())
    )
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
        result.append(
            MeetingListItem(
                id=m.id,
                title=m.title,
                meeting_date=m.meeting_date,
                created_at=m.created_at,
                word_count=m.word_count or 0,
                participants=m.participants or "",
                has_summary=has_summary,
                action_count=len(m.action_items),
                pending_actions=pending,
            )
        )
    return result


@router.get("/{meeting_id}", response_model=MeetingDetailResponse)
def get_meeting_detail(meeting_id: int, db: Session = Depends(get_db)):
    meeting = db.query(Meeting).filter(Meeting.id == meeting_id).first()
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")
    return meeting


@router.get("/{meeting_id}/download")
def download_summary(
    meeting_id: int,
    format: Literal["txt", "md", "csv"] = "txt",
    db: Session = Depends(get_db),
):
    meeting = db.get(Meeting, meeting_id)
    if not meeting:
        raise HTTPException(404, "Meeting not found")
    if not meeting.summary:
        raise HTTPException(400, "Analyze this meeting first.")
    return PlainTextResponse(
        report(meeting, format),
        media_type={"md": "text/markdown", "csv": "text/csv", "txt": "text/plain"}[
            format
        ],
        headers={
            "Content-Disposition": f'attachment; filename="resolve-{meeting_id}.{format}"'
        },
    )


@router.patch("/actions/{action_id}/status", response_model=ActionItemResponse)
def toggle_action_status(
    action_id: int,
    status: Literal["completed", "pending"] | None = None,
    db: Session = Depends(get_db),
):
    """Toggle action item between pending and completed."""
    action = db.query(ActionItem).filter(ActionItem.id == action_id).first()
    if not action:
        raise HTTPException(status_code=404, detail="Action item not found")
    action.status = status or ("completed" if action.status == "pending" else "pending")
    db.commit()
    db.refresh(action)
    return action


@router.delete("/{meeting_id}")
def delete_meeting(meeting_id: int, db: Session = Depends(get_db)):
    meeting = db.query(Meeting).filter(Meeting.id == meeting_id).first()
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")
    if meeting.job and meeting.job.state in ("queued", "running"):
        raise HTTPException(409, "Wait for analysis to finish.")
    db.delete(meeting)
    db.commit()
    return {"message": "Meeting deleted", "id": meeting_id}


@router.post("/{meeting_id}/webhook")
def deliver(meeting_id: int, db: Session = Depends(get_db)):
    target = urlsplit(config.WEBHOOK_URL)
    if not target.hostname or (
        target.scheme != "https"
        and not (target.scheme == "http" and target.hostname in config.LOCAL)
    ):
        raise HTTPException(400, "Configure an HTTPS webhook or loopback receiver.")
    meeting = db.get(Meeting, meeting_id)
    if not meeting or not meeting.summary:
        raise HTTPException(400, "Select an analyzed meeting.")
    try:
        with httpx.Client(
            timeout=10, trust_env=False, follow_redirects=False
        ) as client:
            client.post(config.WEBHOOK_URL, json=payload(meeting)).raise_for_status()
    except httpx.HTTPError:
        raise HTTPException(502, "Delivery failed. Check the webhook receiver.")
    return {"sent": True}

"""
Meetings API routes.
Upload, history, detail, download, action item status.
"""

import json
from datetime import date
from typing import Literal

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from fastapi.responses import PlainTextResponse
from pydantic import BaseModel, Field
from sqlalchemy.orm.attributes import flag_modified
from sqlalchemy.orm.exc import StaleDataError
from sqlalchemy.orm import Session, defer, selectinload

from backend.database import get_db
from backend.models import ActionItem, Meeting
from backend.schemas import (
    ActionItemResponse,
    MeetingDetailResponse,
    MeetingListItem,
    SummaryResponse,
    TranscriptUpload,
)
from backend.services import delivery
from backend.services.ai_service import ai_service
from backend.services.evidence import lines
from backend.services.reports import payload, report
from backend.services.sample import add_example
from backend.services.transcripts import parse_file

router = APIRouter(prefix="/meetings", tags=["Meetings"])


def _save_meeting(db, title, transcript, meeting_date, cues=None):
    title = title.strip()
    if len(transcript.encode()) > 2_000_000 or "\x00" in transcript:
        raise HTTPException(400, "Choose text under 2 MB without null bytes.")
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
def upload_transcript_file(
    title: str = Form(...),
    meeting_date: str | None = Form(None),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    try:
        text, cues = parse_file(file.filename or "", file.file.read(2000001))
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
            defer(Meeting.notes),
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
                decisions=SummaryResponse.model_validate(m.summary).key_decisions
                if has_summary
                else [],
                action_count=len(m.action_items),
                pending_actions=pending,
            )
        )
    return result


@router.post("/sample", response_model=MeetingDetailResponse, status_code=201)
def sample(db: Session = Depends(get_db)):
    m = add_example(db)
    db.commit()
    return m


@router.get("/{meeting_id}", response_model=MeetingDetailResponse)
def get_meeting_detail(meeting_id: int, db: Session = Depends(get_db)):
    meeting = db.query(Meeting).filter(Meeting.id == meeting_id).first()
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")
    return meeting


@router.get("/{meeting_id}/download")
def download_summary(
    meeting_id: int,
    format: Literal["txt", "md", "csv", "json", "ics"] = "txt",
    db: Session = Depends(get_db),
):
    meeting = db.get(Meeting, meeting_id)
    if not meeting:
        raise HTTPException(404, "Meeting not found")
    if not meeting.summary:
        raise HTTPException(400, "Analyze this meeting first.")
    return PlainTextResponse(
        report(meeting, format),
        media_type={
            "json": "application/json",
            "ics": "text/calendar",
            "md": "text/markdown",
            "csv": "text/csv",
            "txt": "text/plain",
        }[format],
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
def deliver(
    meeting_id: int, preview: dict | None = None, db: Session = Depends(get_db)
):
    meeting = db.get(Meeting, meeting_id)
    if not meeting or not meeting.summary:
        raise HTTPException(400, "Select an analyzed meeting.")
    report = payload(meeting)
    if preview is not None and preview != report:
        raise HTTPException(409, "Report changed. Close and preview it again.")
    return delivery.send(report)


@router.post("/webhook/test")
def test_delivery():
    return delivery.send({"event": "resolve.test"})


class Review(BaseModel):
    revision: str | None = None
    title: str = Field(min_length=1, max_length=300)
    line: int | None = Field(default=None, ge=1)
    assignee: str = Field(default="", max_length=100)
    due_date: date | None = None
    status: Literal["proposed", "decided", "reversed"] = "decided"


@router.patch(
    "/{meeting_id}/review/{kind}/{item}", response_model=MeetingDetailResponse
)
def review(
    meeting_id: int,
    kind: Literal["d", "a"],
    item: int,
    change: Review,
    db: Session = Depends(get_db),
):
    m = db.get(Meeting, meeting_id)
    if not m or not m.summary or item < 0:
        raise HTTPException(404, "No such record.")
    if m.job and m.job.state in ("queued", "running"):
        raise HTTPException(409, "Wait for analysis to finish.")
    conflict = "Meeting changed in another tab. Reload before saving."
    if change.revision is not None and change.revision != m.revision:
        raise HTTPException(409, conflict)
    if not change.title.strip() or (change.line and change.line > len(lines(m))):
        raise HTTPException(400, "Check the title and transcript line.")
    ref = {"line": change.line, "verified": True}
    if kind == "d":
        choices = SummaryResponse.model_validate(m.summary).key_decisions
        if item >= len(choices):
            raise HTTPException(404, "No such decision.")
        choices[item] = change.title.strip()
        m.summary.key_decisions = json.dumps(choices)
        ref["status"] = change.status
    else:
        action = next((a for a in m.action_items if a.id == item), None)
        if not action:
            raise HTTPException(404, "No such action.")
        action.title = change.title.strip()
        action.assignee = change.assignee.strip()
        action.due_date = change.due_date
    notes = m.notes or {}
    m.notes = {**notes, "refs": {**notes.get("refs", {}), f"{kind}{item}": ref}}
    # Bump the meeting version even if only a related title changed.
    flag_modified(m, "notes")
    try:
        db.commit()
    except StaleDataError:
        db.rollback()
        raise HTTPException(409, conflict) from None
    return m

"""Single-process local analysis queue, with durable progress."""

import json
from datetime import date
from threading import Lock
from urllib.parse import urlsplit

from fastapi import APIRouter, BackgroundTasks, HTTPException

from backend import config
from backend.services import delivery
from backend.database import SessionLocal
from backend.models import ActionItem, AnalysisJob, Meeting, Summary
from backend.schemas import GenerateSummaryResponse
from backend.services.ai_service import ai_service, identity

router = APIRouter(prefix="/ai", tags=["Analysis"])
lock = Lock()
worker = Lock()
active = ("queued", "running")


@router.get("/status")
def status():
    with delivery.lock:
        attempts = list(delivery.recent)
    return dict(
        database=str(config.DB_PATH),
        signed=bool(config.WEBHOOK_SECRET),
        deliveries=attempts,
        **ai_service.check_ollama_status(),
        remote=config.REMOTE,
        host=urlsplit(config.OLLAMA_BASE_URL).hostname,
        webhook=urlsplit(config.WEBHOOK_URL).hostname
        if urlsplit(config.WEBHOOK_URL).hostname in config.LOCAL
        else None,
    )


def recover():
    with SessionLocal() as db:
        db.query(AnalysisJob).filter(AnalysisJob.state.in_(active)).update(
            dict(state="failed", error="Server restarted. Retry analysis.")
        )
        db.commit()


def reserve(mid, allow_remote):
    if config.REMOTE:
        raise HTTPException(400, "Use a local Ollama provider.")
    with lock, SessionLocal() as db:
        if not db.get(Meeting, mid):
            raise HTTPException(404, "Meeting not found")
        job = db.get(AnalysisJob, mid)
        if job and job.state in active:
            raise HTTPException(409, "Analysis already running")
        db.merge(
            AnalysisJob(meeting_id=mid, state="queued", stage="", progress="", error="")
        )
        db.commit()


def save(db, m, result):
    if not m.summary:
        m.summary = Summary()
    m.summary.summary_text = result["summary"]
    m.summary.key_decisions = json.dumps(result["key_decisions"])
    m.participants = result["participants"]
    existing = {identity(a.title, a.assignee): a for a in m.action_items}
    # Merge additions. Never silently remove prior commitments or reopen completed work.
    for item in result["action_items"]:
        key = identity(item["title"], item.get("assignee", ""))
        if key in existing:
            continue
        due = item.get("due_date")
        action = ActionItem(
            title=item["title"],
            assignee=item.get("assignee", ""),
            due_date=date.fromisoformat(due) if due else None,
        )
        m.action_items.append(action)
        existing[key] = action
    m.job.state = "complete"
    db.commit()
    return GenerateSummaryResponse(
        meeting_id=m.id,
        summary=m.summary,
        action_items=m.action_items,
        participants=m.participants,
        agent_steps=result.get("agent_steps", []),
        message="Analysis complete",
    )


def execute(mid):
    def progress(stage, part):
        with SessionLocal() as db:
            job = db.get(AnalysisJob, mid)
            job.state, job.stage, job.progress = "running", stage, part
            db.commit()

    with worker:
        try:
            with SessionLocal() as db:
                m = db.get(Meeting, mid)
                title, text = m.title, m.transcript
            result = ai_service.analyze_transcript(title, text, progress)
            with SessionLocal() as db:
                return save(db, db.get(Meeting, mid), result)
        except Exception as exc:
            with SessionLocal() as db:
                job = db.get(AnalysisJob, mid)
                job.state = "failed"
                job.error = "Check Ollama and the selected model, then retry. Your transcript is saved."
                db.commit()
            raise HTTPException(
                503, "Analysis failed. Check Ollama and retry."
            ) from exc


def background(mid):
    try:
        execute(mid)
    except HTTPException:
        pass  # Failure is persisted for the polling client.


@router.post("/jobs/{mid}", status_code=202)
def start(mid: int, tasks: BackgroundTasks, allow_remote: bool = False):
    reserve(mid, allow_remote)
    tasks.add_task(background, mid)
    return {"state": "queued"}


@router.get("/jobs")
def jobs():
    with SessionLocal() as db:
        return db.query(AnalysisJob).all()


@router.post("/generate/{meeting_id}", response_model=GenerateSummaryResponse)
def generate_summary(meeting_id: int, allow_remote: bool = False):
    reserve(meeting_id, allow_remote)
    return execute(meeting_id)

"""Single-process local analysis queue, with durable progress."""

import json
import httpx
from datetime import date
from threading import Lock
from urllib.parse import urlsplit

from fastapi import APIRouter, BackgroundTasks, HTTPException

from backend import config
from backend.database import SessionLocal
from backend.models import ActionItem, AnalysisJob, Meeting, Summary
from backend.schemas import GenerateSummaryResponse, SummaryResponse
from backend.services import delivery
from backend.services.ai_service import AgenticAIService, ai_service, identity

router = APIRouter(prefix="/ai", tags=["Analysis"])
lock = Lock()
worker = Lock()
cancelled = set()
active = ("queued", "running")


@router.get("/status")
def status():
    with delivery.lock:
        attempts = list(delivery.recent)
    try:
        receiver = urlsplit(config.WEBHOOK_URL).hostname
    except ValueError:
        receiver = None
    return dict(
        database=str(config.DB_PATH),
        signed=bool(config.WEBHOOK_SECRET),
        deliveries=attempts,
        **ai_service.check_ollama_status(),
        docker=config.DOCKER,
        remote=config.REMOTE,
        host=urlsplit(config.OLLAMA_BASE_URL).hostname,
        webhook=receiver if receiver in config.LOCAL else None,
    )


def recover():
    with SessionLocal() as db:
        db.query(AnalysisJob).filter(AnalysisJob.state.in_(active)).update(
            {"state": "failed", "error": "Server restarted. Retry analysis."}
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
    previous = (
        SummaryResponse.model_validate(m.summary).key_decisions if m.summary else []
    )
    if not m.summary:
        m.summary = Summary()
    m.summary.summary_text = result["summary"]
    m.summary.key_decisions = json.dumps(result["key_decisions"])
    m.participants = result["participants"]
    existing = {identity(a.title, a.assignee): a for a in m.action_items}
    # Merge additions. Never silently remove prior commitments or reopen completed work.
    linked = []
    for item in result["action_items"]:
        key = identity(item["title"], item.get("assignee", ""))
        if key in existing:
            linked.append(existing[key])
            continue
        due = item.get("due_date")
        action = ActionItem(
            title=item["title"],
            assignee=item.get("assignee", ""),
            due_date=date.fromisoformat(due) if due else None,
        )
        m.action_items.append(action)
        existing[key] = action
        linked.append(action)
    db.flush()
    decisions = result["key_decisions"]
    # The service uses zero-based positions. Persist the assigned action IDs.
    refs = {
        (f"a{linked[int(key[1:])].id}" if key.startswith("a") else key): ref
        for key, ref in result["refs"].items()
    }
    for key, ref in (m.notes or {}).get("refs", {}).items():
        if key.startswith("a") and key not in refs:
            refs[key] = ref
        if not ref.get("verified"):
            continue
        if key.startswith("d"):
            old = previous[int(key[1:])]
            if old not in decisions:
                continue
            key = f"d{decisions.index(old)}"
        refs[key] = ref
    m.notes = {
        "refs": refs,
        "unsupported": result["unsupported"],
        "questions": result.get("questions", []),
        "risks": result.get("risks", []),
    }
    from sqlalchemy.orm.attributes import flag_modified

    flag_modified(m, "notes")
    m.job.state = "complete"
    db.commit()
    return GenerateSummaryResponse(
        meeting_id=m.id,
        summary=m.summary,
        action_items=m.action_items,
        participants=m.participants,
        notes=m.notes,
        agent_steps=result.get("agent_steps", []),
        message="Analysis complete",
    )


@router.delete("/jobs/{mid}", status_code=202)
def cancel(mid: int):
    with lock, SessionLocal() as db:
        job = db.get(AnalysisJob, mid)
        if not job or job.state not in active:
            raise HTTPException(409, "No active analysis.")
        cancelled.add(mid)
        return {"message": "Stopping after the current model request."}


def check_cancelled(mid):
    if mid in cancelled:
        raise InterruptedError


def execute(mid, model=None):
    def progress(stage, part):
        with lock, SessionLocal() as db:
            check_cancelled(mid)
            job = db.get(AnalysisJob, mid)
            job.state, job.stage, job.progress = "running", stage, part
            db.commit()

    with worker:
        try:
            with SessionLocal() as db:
                m = db.get(Meeting, mid)
                title, text, day = m.title, m.transcript, m.meeting_date
            service = ai_service
            if model:
                service = AgenticAIService()
                service.model = model
            result = service.analyze_transcript(title, text, progress, day)
            with lock, SessionLocal() as db:
                check_cancelled(mid)
                return save(db, db.get(Meeting, mid), result)
        except Exception as exc:
            with lock, SessionLocal() as db:
                if mid in cancelled:
                    message = "Analysis cancelled. Retry when ready."
                elif isinstance(exc, httpx.TimeoutException):
                    message = (
                        "Ollama timed out. Try a smaller model or shorter transcript."
                    )
                elif isinstance(exc, (ValueError, TypeError)):
                    message = "Invalid or incomplete model output. Retry with another installed local model."
                else:
                    message = "Check Ollama and the selected model, then retry. Your transcript is saved."
                cancelled.discard(mid)
                job = db.get(AnalysisJob, mid)
                job.state = "failed"
                job.error = message
                db.commit()
            raise HTTPException(503, message) from None


def background(mid, model):
    try:
        execute(mid, model)
    except HTTPException:
        pass  # Failure is persisted for the polling client.


@router.post("/jobs/{mid}", status_code=202)
def start(
    mid: int,
    tasks: BackgroundTasks,
    allow_remote: bool = False,
    model: str | None = None,
):
    if model and (
        len(model) > 140
        or model not in ai_service.check_ollama_status().get("available_models", [])
    ):
        raise HTTPException(400, "Choose an installed local model.")
    reserve(mid, allow_remote)
    tasks.add_task(background, mid, model)
    return {"state": "queued"}


@router.get("/jobs")
def jobs():
    with SessionLocal() as db:
        return db.query(AnalysisJob).all()


@router.post("/generate/{meeting_id}", response_model=GenerateSummaryResponse)
def generate_summary(meeting_id: int, allow_remote: bool = False):
    reserve(meeting_id, allow_remote)
    return execute(meeting_id)

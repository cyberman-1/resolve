"""Single-process local analysis queue, with durable progress."""

import json
import httpx
from datetime import date
from threading import Event, Lock
from dataclasses import dataclass, field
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


@dataclass
class Run:
    stop: Event = field(default_factory=Event)
    previews: list = field(default_factory=list)
    completed: int = 0
    total: int = 0


# Keep draft text out of SQLite. The object identity also protects a retry
# from a queued worker that has since been cancelled.
runs: dict[int, Run] = {}
CANCELLED = "Analysis cancelled. Retry when ready."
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
    with lock, SessionLocal() as db:
        runs.clear()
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
        run = runs[mid] = Run()
        return run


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
        run = runs[mid]
        run.stop.set()
        run.previews.clear()
        if job.state == "queued":
            job.state, job.error = "failed", CANCELLED
            db.commit()
            runs.pop(mid)
            return {"message": CANCELLED}
        return {"message": "Stopping analysis. Your last saved report is unchanged."}


def execute(mid, model=None, run=None, *, streaming=False):
    def check():
        if run.stop.is_set():
            raise InterruptedError

    def progress(stage, part):
        with lock, SessionLocal() as db:
            check()
            job = db.get(AnalysisJob, mid)
            job.state, job.stage, job.progress = "running", stage, part
            db.commit()

    def partial(stage, number, total, excerpt):
        with lock:
            check()
            run.completed += 1
            run.total = 3 * total
            run.previews = run.previews[-2:] + [
                {"stage": stage, "number": number, "text": excerpt}
            ]

    with worker:
        with lock:
            run = run or runs.get(mid)
            if not run or runs.get(mid) is not run:
                raise HTTPException(409, CANCELLED)
        try:
            with SessionLocal() as db:
                m = db.get(Meeting, mid)
                title, text, day = m.title, m.transcript, m.meeting_date
            service = AgenticAIService()
            if model:
                service.model = model
            if streaming:
                service.stop = run.stop
            result = service.analyze_transcript(title, text, progress, day, partial)
            with lock, SessionLocal() as db:
                check()
                return save(db, db.get(Meeting, mid), result)
        except Exception as exc:
            with lock, SessionLocal() as db:
                if runs.get(mid) is not run:
                    raise HTTPException(409, CANCELLED) from None
                if run.stop.is_set():
                    message = CANCELLED
                elif isinstance(exc, httpx.TimeoutException):
                    message = (
                        "Ollama timed out. Try a smaller model or shorter transcript."
                    )
                elif isinstance(exc, (ValueError, TypeError)):
                    message = "Invalid or incomplete model output. Retry with another installed local model."
                else:
                    message = "Check Ollama and the selected model, then retry. Your transcript is saved."
                job = db.get(AnalysisJob, mid)
                job.state = "failed"
                job.error = message
                db.commit()
            raise HTTPException(503, message) from None

        finally:
            with lock:
                if runs.get(mid) is run:
                    runs.pop(mid)


def background(mid, model, run):
    try:
        execute(mid, model, run, streaming=True)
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
    run = reserve(mid, allow_remote)
    tasks.add_task(background, mid, model, run)
    return {"state": "queued"}


@router.get("/jobs")
def jobs():
    with lock, SessionLocal() as db:
        results = []
        for job in db.query(AnalysisJob).all():
            row = {
                k: getattr(job, k)
                for k in ("meeting_id", "stage", "state", "progress", "error")
            }
            run = runs.get(job.meeting_id)
            if run and job.state in active:
                row.update(
                    cancelling=run.stop.is_set(),
                    previews=list(run.previews),
                    completed=run.completed,
                    total=run.total,
                )
            results.append(row)
        return results


@router.post("/generate/{meeting_id}", response_model=GenerateSummaryResponse)
def generate_summary(meeting_id: int, allow_remote: bool = False):
    run = reserve(meeting_id, allow_remote)
    return execute(meeting_id, run=run)

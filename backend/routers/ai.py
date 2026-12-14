"""
AI API routes - multi-agent analysis pipeline.
"""

import json
from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from backend.database import get_db
from backend.models import Meeting, Summary, ActionItem
from backend.schemas import GenerateSummaryResponse, AgentStep
from backend.services.ai_service import ai_service

router = APIRouter(prefix="/ai", tags=["AI Agents"])


@router.get("/status")
def get_ai_status():
    return ai_service.check_ollama_status()


@router.post("/generate/{meeting_id}", response_model=GenerateSummaryResponse)
def generate_summary(meeting_id: int, db: Session = Depends(get_db)):
    """
    Run the 3-agent AI pipeline on a meeting transcript.
    Agents: Reader → Analyst → Tracker
    """
    meeting = db.query(Meeting).filter(Meeting.id == meeting_id).first()
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")
    if not meeting.transcript.strip():
        raise HTTPException(status_code=400, detail="No transcript to analyze.")

    try:
        result = ai_service.analyze_transcript(meeting.title, meeting.transcript)
    except ConnectionError as e:
        raise HTTPException(status_code=503, detail=str(e))
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"AI pipeline failed: {str(e)}")

    # Clear previous analysis
    if meeting.summary:
        db.delete(meeting.summary)
    for item in meeting.action_items:
        db.delete(item)
    db.flush()

    # Save participants on meeting
    meeting.participants = result.get("participants", "")

    # Save summary
    summary = Summary(
        meeting_id=meeting.id,
        summary_text=result["summary"],
        key_decisions=json.dumps(result["key_decisions"]),
    )
    db.add(summary)

    # Save action items
    created_actions = []
    for item_data in result["action_items"]:
        due_date = None
        if item_data.get("due_date"):
            try:
                due_date = date.fromisoformat(item_data["due_date"])
            except ValueError:
                pass
        action = ActionItem(
            meeting_id=meeting.id,
            title=item_data["title"],
            assignee=item_data.get("assignee", ""),
            due_date=due_date,
            status="pending",
        )
        db.add(action)
        created_actions.append(action)

    db.commit()
    db.refresh(summary)
    for a in created_actions:
        db.refresh(a)

    steps = [AgentStep(**s) for s in result.get("agent_steps", [])]

    return GenerateSummaryResponse(
        meeting_id=meeting_id,
        summary=summary,
        action_items=created_actions,
        participants=result.get("participants", ""),
        agent_steps=steps,
        message=(
            f"3 agents completed: {len(result['key_decisions'])} decisions, "
            f"{len(created_actions)} action items extracted"
        ),
    )

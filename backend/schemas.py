"""
Pydantic schemas for request/response validation.
"""

import json
from datetime import date, datetime

from pydantic import BaseModel, Field, field_validator

# ----- Action Item -----


class ActionItemResponse(BaseModel):
    id: int
    meeting_id: int
    title: str
    assignee: str = ""
    due_date: date | None = None
    status: str = "pending"
    created_at: datetime

    model_config = {"from_attributes": True}


# ----- Summary -----


class SummaryResponse(BaseModel):
    id: int
    meeting_id: int
    summary_text: str
    key_decisions: list[str] = []
    created_at: datetime

    model_config = {"from_attributes": True}

    @field_validator("key_decisions", mode="before")
    @classmethod
    def parse_decisions(cls, value):
        if isinstance(value, str):
            try:
                parsed = json.loads(value)
                return parsed if isinstance(parsed, list) else []
            except json.JSONDecodeError:
                return [l.strip() for l in value.split("\n") if l.strip()]
        return value or []


# ----- Meeting -----


class TranscriptUpload(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    transcript: str = Field(..., min_length=10, max_length=2000000)
    meeting_date: date | None = None


class MeetingListItem(BaseModel):
    id: int
    title: str
    meeting_date: date
    created_at: datetime
    word_count: int = 0
    participants: str = ""
    decisions: list[str] = Field(default_factory=list)
    has_summary: bool = False
    action_count: int = 0
    pending_actions: int = 0

    model_config = {"from_attributes": True}


class MeetingDetailResponse(BaseModel):
    revision: str
    notes: dict = Field(default_factory=dict)
    cues: list[dict] = Field(default_factory=list)
    id: int
    title: str
    transcript: str
    participants: str = ""
    word_count: int = 0
    meeting_date: date
    created_at: datetime
    summary: SummaryResponse | None = None
    action_items: list[ActionItemResponse] = []

    model_config = {"from_attributes": True}


# ----- AI -----


class AgentStep(BaseModel):
    agent: str
    role: str
    status: str  # running | done | error
    output: str = ""


class GenerateSummaryResponse(BaseModel):
    notes: dict = Field(default_factory=dict)
    meeting_id: int
    summary: SummaryResponse
    action_items: list[ActionItemResponse]
    participants: str = ""
    agent_steps: list[AgentStep] = []
    message: str = "AI analysis completed successfully"


# ----- Dashboard -----


class DashboardStats(BaseModel):
    total_meetings: int
    analyzed_meetings: int
    pending_analysis: int
    total_actions: int
    completed_actions: int
    overdue_actions: int
    total_words_processed: int

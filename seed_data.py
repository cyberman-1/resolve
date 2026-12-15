"""
Resolve sample data seeder - populates meetings, summaries, and action items.

Usage:
    python seed_data.py          # Seed only if database is empty
    python seed_data.py --force  # Clear all data and reseed
"""

import argparse
import json
from datetime import date, timedelta

from backend.database import SessionLocal, init_db
from backend.models import ActionItem, Meeting, Summary

# ---------------------------------------------------------------------------
# Sample meeting data
# Each entry: title, meeting_date offset (days ago), transcript,
#              optional summary + key_decisions + action_items
# ---------------------------------------------------------------------------

SAMPLE_MEETINGS = [
    {
        "title": "Weekly Project Review",
        "days_ago": 1,
        "transcript": """
Alice: Good morning everyone. Let's start our weekly project review meeting.
Bob: I finished the backend API last week. All CRUD endpoints are working.
Charlie: I found a bug in the login module. The session expires too quickly.
Alice: Thanks Bob. For the bug, Charlie please fix it by this Friday.
Bob: I'll also send the API documentation to the team by Wednesday.
Alice: Good. We decided to use SQLite for the database for local storage.
Charlie: Agreed. I'll also prepare the test cases by next Monday.
Alice: One more thing - we need to submit the project report by March 15th. Bob, can you handle that?
Bob: Yes, I'll write the report and submit it by March 15.
Alice: Meeting adjourned. Thanks everyone.
""".strip(),
        "summary": (
            "The team reviewed project progress. Bob completed the backend API. "
            "Charlie reported a login session bug. The team decided to use SQLite. "
            "Several action items were assigned with deadlines."
        ),
        "key_decisions": [
            "Use SQLite for the database",
            "Bob will handle the project report submission",
        ],
        "participants": "Alice, Bob, Charlie",
        "action_items": [
            {"title": "Fix login session bug", "assignee": "Charlie", "due_days": 4},
            {
                "title": "Send API documentation to team",
                "assignee": "Bob",
                "due_days": -2,
            },
            {"title": "Prepare test cases", "assignee": "Charlie", "due_days": 7},
            {
                "title": "Write and submit project report",
                "assignee": "Bob",
                "due_days": 14,
            },
        ],
    },
    {
        "title": "Sprint Planning - Sprint 4",
        "days_ago": 3,
        "transcript": """
Manager: Welcome to Sprint 4 planning. We have two weeks for this sprint.
Dev1: I can take the user dashboard feature. Estimated 5 days.
Dev2: I'll work on the export-to-PDF module. Should be done by next Thursday.
QA: I need the staging environment ready by Monday for testing.
Manager: Agreed. We decided to prioritize the dashboard over the mobile view.
Dev1: I'll also update the README with setup instructions by Wednesday.
Manager: Good. Dev2, please review Dev1's pull request by Friday.
QA: I'll prepare the test plan document by Tuesday.
Manager: Sprint goal is to complete dashboard and PDF export. Let's go.
""".strip(),
        "summary": (
            "Sprint 4 planning session for a two-week sprint. Dev1 will build the user dashboard, "
            "Dev2 will handle PDF export. QA needs staging ready Monday. Dashboard prioritized over mobile view."
        ),
        "key_decisions": [
            "Prioritize dashboard feature over mobile view",
            "Sprint goal: complete dashboard and PDF export in 2 weeks",
        ],
        "participants": "Manager, Dev1, Dev2, QA",
        "action_items": [
            {
                "title": "Build user dashboard feature",
                "assignee": "Dev1",
                "due_days": 5,
            },
            {
                "title": "Implement export-to-PDF module",
                "assignee": "Dev2",
                "due_days": 8,
            },
            {
                "title": "Prepare staging environment for QA",
                "assignee": "Dev1",
                "due_days": 2,
            },
            {
                "title": "Update README with setup instructions",
                "assignee": "Dev1",
                "due_days": 3,
            },
            {"title": "Review Dev1 pull request", "assignee": "Dev2", "due_days": 5},
            {"title": "Prepare test plan document", "assignee": "QA", "due_days": 1},
        ],
    },
    {
        "title": "Client Requirements Discussion",
        "days_ago": 5,
        "transcript": """
Client: We need the system to support meeting transcript uploads.
Client: The AI should generate summaries and extract action items automatically.
PM: Understood. We'll use Ollama for local AI processing - no cloud dependency.
Dev: We decided to use FastAPI for the backend and vanilla JS for the frontend.
Client: Can we download the summary as a text file?
PM: Yes, that will be included. Client also wants meeting history view.
Client: Perfect. Please deliver a working demo by end of month.
PM: Sarah will send the requirements document by tomorrow.
Dev: I'll create the database schema this week.
Client: Thank you. Looking forward to the demo.
""".strip(),
        "summary": (
            "Client discussed requirements for Resolve. "
            "Key features: transcript upload, AI summary generation, action item extraction, "
            "meeting history, and summary download. Tech stack: FastAPI, vanilla JS, Ollama."
        ),
        "key_decisions": [
            "Use Ollama for local AI processing (no cloud)",
            "Use FastAPI backend and vanilla JS frontend",
            "Include summary download as text file",
        ],
        "action_items": [
            {
                "title": "Send requirements document to client",
                "assignee": "Sarah",
                "due_days": 1,
            },
            {"title": "Create database schema", "assignee": "Dev", "due_days": 5},
            {
                "title": "Deliver working demo to client",
                "assignee": "PM",
                "due_days": 20,
            },
        ],
    },
    {
        "title": "Team Standup - Tuesday",
        "days_ago": 0,
        "transcript": """
Alice: Yesterday I completed the upload module. Today I'll work on the history page.
Bob: I'm stuck on the Ollama integration. Getting timeout errors on long transcripts.
Charlie: I can help Bob debug the timeout issue after standup.
Alice: We should increase the timeout to 180 seconds for AI calls.
Bob: Good idea. I'll make that change today.
Charlie: I finished the CSS styling for the dashboard cards.
Alice: Great work everyone. Let's sync again tomorrow.
""".strip(),
        # No summary - pending AI analysis (for testing Generate Summary module)
        "summary": None,
        "key_decisions": None,
        "action_items": None,
    },
    {
        "title": "Budget Review Meeting",
        "days_ago": 7,
        "transcript": """
Finance: Q1 budget review. We spent 80% of the development budget.
Manager: Are we on track for the student project deadline?
Finance: Yes, but we need to avoid additional cloud service costs.
Manager: Agreed. We decided to keep everything local - SQLite and Ollama only.
Finance: I'll send the budget report to the department head by Friday.
Manager: Please also schedule a follow-up meeting for next week.
Finance: Will do. I'll book the conference room for next Tuesday.
Manager: Meeting closed.
""".strip(),
        "summary": (
            "Q1 budget review showed 80% of development budget used. "
            "Team confirmed staying with local-only tools (SQLite, Ollama) to avoid cloud costs. "
            "Follow-up meeting scheduled for next Tuesday."
        ),
        "key_decisions": [
            "Keep all infrastructure local - no cloud services",
            "Schedule follow-up budget meeting next Tuesday",
        ],
        "action_items": [
            {
                "title": "Send budget report to department head",
                "assignee": "Finance",
                "due_days": 3,
            },
            {
                "title": "Book conference room for follow-up meeting",
                "assignee": "Finance",
                "due_days": 2,
            },
            {
                "title": "Prepare Q2 budget forecast",
                "assignee": "Finance",
                "due_days": 10,
            },
        ],
    },
    {
        "title": "Research Group Sync",
        "days_ago": 2,
        "transcript": """
Dr. Smith: Let's discuss the mini project progress.
Student1: I've set up FastAPI and SQLite. The upload endpoint works.
Student2: I'm working on the Ollama prompt for extracting action items.
Dr. Smith: Good. Remember this is a student project - keep it simple.
Student1: Should we add user authentication?
Dr. Smith: No, skip authentication for now. Focus on core features.
Student2: I'll have the AI agent working by this weekend.
Student1: I'll finish the frontend history page by Thursday.
Dr. Smith: Present a demo in next week's lab session.
""".strip(),
        # No summary - pending AI analysis
        "summary": None,
        "key_decisions": None,
        "action_items": None,
    },
    {
        "title": "Product Launch Retrospective",
        "days_ago": 10,
        "transcript": """
Lead: Retrospective on the beta launch. What went well?
Dev: The upload feature worked smoothly. Users liked the simple UI.
QA: We found 3 bugs during beta - all fixed now.
Lead: What could improve?
Dev: AI generation is slow on long transcripts. Need better timeout handling.
QA: Add more sample data for testing the history page.
Lead: We decided to add a download summary feature based on user feedback.
PM: I'll compile the retrospective report by end of week.
Dev: I'll optimize the Ollama prompt for faster responses.
QA: I'll create 5 more test transcripts for QA.
Lead: Good meeting. Thanks team.
""".strip(),
        "summary": (
            "Beta launch retrospective. Upload feature and UI received positive feedback. "
            "Three bugs found and fixed. Improvements needed: AI timeout handling and more test data. "
            "Download summary feature approved based on user feedback."
        ),
        "key_decisions": [
            "Add download summary feature based on user feedback",
            "Optimize Ollama prompt for faster AI responses",
        ],
        "action_items": [
            {"title": "Compile retrospective report", "assignee": "PM", "due_days": 4},
            {
                "title": "Optimize Ollama prompt for speed",
                "assignee": "Dev",
                "due_days": 6,
            },
            {
                "title": "Create 5 test transcripts for QA",
                "assignee": "QA",
                "due_days": 3,
            },
            {
                "title": "Implement download summary feature",
                "assignee": "Dev",
                "due_days": 5,
            },
        ],
    },
]


def clear_all_data(db):
    """Delete all records from all tables."""
    from backend.models import AnalysisJob

    db.query(AnalysisJob).delete()
    db.query(ActionItem).delete()
    db.query(Summary).delete()
    db.query(Meeting).delete()
    db.commit()


def seed(force: bool = False):
    """Insert sample meetings, summaries, and action items."""
    init_db()
    db = SessionLocal()

    existing = db.query(Meeting).count()
    if existing > 0 and not force:
        print(f"Database already has {existing} meeting(s). Skipping seed.")
        print("Run: python seed_data.py --force   (to clear and reseed)")
        db.close()
        return

    if force and existing > 0:
        print(f"Clearing {existing} existing meeting(s)...")
        clear_all_data(db)

    today = date.today()
    total_summaries = 0
    total_actions = 0

    for data in SAMPLE_MEETINGS:
        transcript = data["transcript"]
        meeting = Meeting(
            title=data["title"],
            transcript=transcript,
            meeting_date=today - timedelta(days=data["days_ago"]),
            word_count=len(transcript.split()),
            participants=data.get("participants", ""),
        )
        db.add(meeting)
        db.flush()

        # Add summary and action items if provided
        if data.get("summary"):
            summary = Summary(
                meeting_id=meeting.id,
                summary_text=data["summary"],
                key_decisions=json.dumps(data.get("key_decisions", [])),
            )
            db.add(summary)
            total_summaries += 1

        if data.get("action_items"):
            for i, item in enumerate(data["action_items"]):
                action = ActionItem(
                    meeting_id=meeting.id,
                    title=item["title"],
                    assignee=item.get("assignee", ""),
                    due_date=today + timedelta(days=item.get("due_days", 7)),
                    status=item.get(
                        "status",
                        "completed" if i == 0 and data.get("summary") else "pending",
                    ),
                )
                db.add(action)
                total_actions += 1

    from backend.services.sample import add_example
    from backend.services.evidence import suggest

    db.flush()
    for m in db.query(Meeting).all():
        if m.summary:
            m.notes = {"refs": suggest(m, json.loads(m.summary.key_decisions))}
    add_example(db)
    total_actions += 2
    total_summaries += 1
    db.commit()
    db.close()

    pending = len(SAMPLE_MEETINGS) + 1 - total_summaries
    print("[OK] Seed complete!")
    print(f"     Meetings:  {len(SAMPLE_MEETINGS) + 1}")
    print(f"     Summaries: {total_summaries}")
    print(f"     Actions:   {total_actions}")
    print(f"     Awaiting analysis: {pending} meeting(s) without summary")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Seed sample meeting data")
    parser.add_argument(
        "--force", action="store_true", help="Clear existing data and reseed"
    )
    args = parser.parse_args()
    seed(force=args.force)

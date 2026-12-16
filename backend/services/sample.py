"""A pre-reviewed example for first run, seed data and launch photography."""

import json
from datetime import date, timedelta

from backend.models import ActionItem, Meeting, Summary


def launch_review():
    today = date.today()
    friday = today + timedelta(days=(4 - today.weekday()) % 7)
    text = """Sam: How many readers can we invite?
Leo: We have space for fifty.
Nina: Let’s cap the beta at 50 readers.
Sam: I’ll send the invites by Friday.
Nina: Who will check the signup form?
Leo: We need a second pair of eyes before it goes out."""
    return Meeting(
        title="Launch review",
        meeting_date=today,
        participants="Sam, Leo, Nina",
        word_count=len(text.split()),
        transcript=text,
        summary=Summary(
            summary_text="The team agreed on a small beta. Sam will send invites by Friday.",
            key_decisions=json.dumps(["Limit the beta to 50 readers."]),
        ),
        action_items=[
            ActionItem(title="Send the invites", assignee="Sam", due_date=friday),
            ActionItem(title="Check the signup form", assignee=""),
        ],
        notes={
            "questions": ["Who will check the signup form?"],
            "refs": {"d0": {"line": 3, "verified": True, "status": "decided"}},
        },
    )


def add_example(db):
    meeting = launch_review()
    db.add(meeting)
    db.flush()
    notes = meeting.notes
    meeting.notes = {
        **notes,
        "refs": {
            **notes["refs"],
            **{
                f"a{a.id}": {"line": n, "verified": True}
                for n, a in enumerate(meeting.action_items, 4)
            },
        },
    }
    return meeting

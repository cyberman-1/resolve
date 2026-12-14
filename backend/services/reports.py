import csv
import io

from backend.config import APP_TITLE, SUBTITLE
from backend.schemas import MeetingDetailResponse


def payload(meeting):
    data = MeetingDetailResponse.model_validate(meeting).model_dump(mode="json")
    return {
        key: data[key]
        for key in ("title", "meeting_date", "participants", "summary", "action_items")
    }


def safe_cell(value):
    if str(value).lstrip().startswith(("=", "+", "-", "@")):
        return "'" + str(value)
    return value


def report(m, fmt):
    data = payload(m)
    if fmt == "csv":
        out = io.StringIO()
        writer = csv.writer(out)
        writer.writerow(
            [APP_TITLE + " meeting", "Date", "Action", "Assignee", "Due date", "Status"]
        )
        for a in m.action_items:
            writer.writerow(
                map(
                    safe_cell,
                    [
                        m.title,
                        m.meeting_date,
                        a.title,
                        a.assignee,
                        a.due_date,
                        a.status,
                    ],
                )
            )
        return out.getvalue()
    md = fmt == "md"
    h = "## " if md else ""
    lines = [
        ("# " if md else "") + APP_TITLE,
        SUBTITLE,
        "",
        h + m.title,
        str(m.meeting_date),
        m.participants,
        "",
        h + "Executive summary",
        "",
        m.summary.summary_text,
        "",
        h + "Key decisions",
        "",
    ]
    lines.extend("- " + d for d in data["summary"]["key_decisions"])
    lines.extend(["", h + "Action items", ""])
    for a in m.action_items:
        mark = "x" if a.status == "completed" else " "
        lines.append(
            f"- [{mark}] {a.title} — {a.assignee or 'Unassigned'} ({a.due_date or 'No deadline'})"
        )
    return "\n".join(lines) + "\n"

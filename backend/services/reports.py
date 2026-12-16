import csv
import io
import json
import re

from backend.config import APP_TITLE, SUBTITLE
from backend.schemas import MeetingDetailResponse


def payload(meeting):
    data = MeetingDetailResponse.model_validate(meeting).model_dump(mode="json")
    return {
        key: data[key]
        for key in (
            "title",
            "meeting_date",
            "participants",
            "summary",
            "action_items",
            "notes",
        )
    }


def safe_cell(value):
    if re.match(r"^[\s\ufeff\x00-\x1f]*[=+@-]", str(value)):
        return "'" + str(value)
    return value


def report(m, fmt):
    data = payload(m)
    if fmt == "json":
        return json.dumps(data, indent=2, ensure_ascii=False)
    if fmt == "ics":
        return calendar(m)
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

    def field(value):
        if not md:
            return value
        # Keep each field on one line and neutralize raw HTML, links and blocks.
        return re.sub(
            r"([\\`*_{}\[\]()<>#|~!&])", r"\\\1", " ".join(value.splitlines())
        )

    h = "## " if md else ""
    lines = [
        ("# " if md else "") + APP_TITLE,
        SUBTITLE,
        "",
        h + field(m.title),
        str(m.meeting_date),
        field(m.participants),
        "",
        h + "Executive summary",
        "",
        field(m.summary.summary_text),
        "",
        h + "Key decisions",
        "",
    ]
    for i, decision in enumerate(data["summary"]["key_decisions"]):
        ref = data["notes"].get("refs", {}).get(f"d{i}", {})
        lines.append(
            "- " + field(decision) + " (" + field(ref.get("status", "proposed")) + ")"
        )
    for label in ["questions", "risks"]:
        items = data["notes"].get(label)
        if items:
            lines.extend(
                ["", h + label.capitalize(), *["- " + field(item) for item in items]]
            )
    lines.extend(["", h + "Action items", ""])
    for a in m.action_items:
        mark = "x" if a.status == "completed" else " "
        lines.append(
            f"- [{mark}] {field(a.title)} — {field(a.assignee or 'Unassigned')} ({a.due_date or 'No deadline'})"
        )
    return "\n".join(lines) + "\n"


def calendar(meeting):
    """RFC 5545 all-day events. Fold at UTF-8 octet boundaries."""
    from datetime import datetime, timezone

    def escape(s):
        return (
            s.replace("\\", "\\\\")
            .replace("\r", "")
            .replace("\n", "\\n")
            .replace(";", "\\;")
            .replace(",", "\\,")
        )

    def fold(line):
        current = ""
        for char in line:
            if len((current + char).encode()) > 75:
                yield current
                current = " "
            current += char
        yield current

    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Resolve//Meeting brief//EN"]
    for a in meeting.action_items:
        if a.due_date and a.status != "completed":
            lines.extend(
                [
                    "BEGIN:VEVENT",
                    f"UID:{meeting.id}-{a.id}-{a.created_at:%Y%m%d%H%M%S}@resolve.local",
                    f"DTSTAMP:{stamp}",
                    f"DTSTART;VALUE=DATE:{a.due_date:%Y%m%d}",
                    "SUMMARY:" + escape(a.title),
                    "DESCRIPTION:"
                    + escape(meeting.title + " / " + (a.assignee or "Unassigned")),
                    "END:VEVENT",
                ]
            )
    lines.append("END:VCALENDAR")
    return "".join(part + "\r\n" for line in lines for part in fold(line))

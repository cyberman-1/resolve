"""Suggest, never certify, sources for an inference."""

import re
from collections import Counter, defaultdict
from datetime import date, timedelta

STOP = set(
    "this that they with from will have were should their about make then when into there need".split()
)


def lines(meeting):
    return (
        [c["text"] for c in meeting.cues]
        if meeting.cues
        else [line for line in meeting.transcript.split("\n") if line.strip()]
    )


def tokens(text):
    return {
        w
        for w in re.findall(r"\w+", text.casefold())
        if (len(w) > 2 or w.isnumeric()) and w not in STOP
    }


def explicit_owner(title, part):
    """Recover an exact first-person promise when the model omits the name."""

    def words(text):
        return [
            w
            for w in re.findall(r"\w+", text.casefold())
            if w not in {"the", "an", "a"}
        ]

    task = words(title)
    if len(task) < 2:
        return ""
    candidates = set()
    for line in part.splitlines():
        match = re.match(
            r"^\s*([^:\d\n]{1,80}):\s*I(?:['’]ll| will)\s+(.+)", line, re.I
        )
        if not match or "?" in line:
            continue
        promise = words(match[2])
        if promise[: len(task)] == task and promise[0] not in {"not", "never"}:
            candidates.add(match[1].strip())
    return candidates.pop() if len(candidates) == 1 else ""


def supported_owner(owner, title, part):
    """Drop names absent from the passage or inferred from unanswered questions."""
    if not owner or owner.casefold() in {
        "unknown",
        "unassigned",
        "tbd",
        "none",
        "null",
    }:
        return explicit_owner(title, part)
    named = re.compile(r"(?<!\w)" + re.escape(owner) + r"(?!\w)", re.I)
    if not named.search(part):
        return ""
    terms = tokens(title) - {"the", "and", "for", "who"} - tokens(owner)
    if terms:
        matches = [line for line in part.splitlines() if terms & tokens(line)]
        if matches and not any(
            named.search(line) and "?" not in line for line in matches
        ):
            return ""
    return owner


def suggest(meeting, decisions):
    index = defaultdict(list)
    for n, line in enumerate(lines(meeting), 1):
        for word in tokens(line):
            index[word].append(n)
    refs = {}
    records = [(f"d{i}", d) for i, d in enumerate(decisions)] + [
        (f"a{a.id}", a.title) for a in meeting.action_items
    ]
    for key, title in records:
        scores = Counter(n for word in tokens(title) for n in index[word])
        winners = scores.most_common(2)
        if winners and (len(winners) == 1 or winners[0][1] > winners[1][1]):
            refs[key] = {"line": winners[0][0], "verified": False}
    return refs


def normalize_due(raw, meeting_date):
    text = str(raw or "").strip().lower().removeprefix("by ")
    try:
        return date.fromisoformat(text).isoformat()
    except ValueError:
        pass
    if not meeting_date:
        return None
    weekdays = "monday tuesday wednesday thursday friday saturday sunday".split()
    day = text.removeprefix("next ").removeprefix("this ")
    if day in weekdays:
        offset = (weekdays.index(day) - meeting_date.weekday()) % 7
        if text.startswith("next ") and not offset:
            offset = 7
    elif text in ("today", "tomorrow"):
        offset = int(text == "tomorrow")
    else:
        return None
    try:
        return (meeting_date + timedelta(days=offset)).isoformat()
    except OverflowError:
        return None

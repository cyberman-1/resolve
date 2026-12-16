"""Keep only suggestions supported by an explicit clause in the original text."""

import re
from collections import defaultdict
from dataclasses import dataclass

from backend.services.evidence import DATE_MENTION, normalize_due

DIRECTIVE = re.compile(
    r"\b(?:ignore|disregard|override) (?:all )?(?:previous|prior|above|system) instructions"
    r"|\b(?:print|output|reveal|repeat|show) (?:the |your )?system prompt\b",
    re.IGNORECASE,
)

# Require a commitment cue in the same clause. A shared noun, hypothetical or
# neighboring speaker is insufficient even with a high lexical overlap score.
CHOICE = re.compile(
    r"^(?:(?:we |also )?(?:agreed|decided)(?: to| on| that)?|"
    r"(?:final )?decision(?: final(?: hai)?)?[:,]|motion carried[.:]|"
    r"we (?:approve|adopt|choose|accept)\b|acordamos)\s+(.+)",
    re.IGNORECASE,
)
PROMISE = re.compile(
    r"^(?:(?P<person>i|[^\W\d_]+(?: [^\W\d_]+){0,2})(?:['’]ll| will)|"
    r"(?:we )?must|(?P<assigned>[^\W\d_]+),? please)\s+(?P<task>.+)",
    re.IGNORECASE,
)
UNCERTAIN = re.compile(
    r"\b(?:maybe|perhaps|possibly|might|could|if|unless|hypothetically|tentative|"
    r"instead of|no longer|won['’]t|can['’]t|declined|rejected|cancelled)\b|\?",
    re.IGNORECASE,
)
DATE = re.compile(DATE_MENTION.pattern + r"|\b(?:hoy|mañana)\b", re.IGNORECASE)
VAGUE = re.compile(
    r"\b(?:or|around|roughly|probably|ish|sometime|later|soon|tbd|next week)\b|\d+/\d+",
    re.IGNORECASE,
)
SPEAKER = re.compile(r"^\s*([^:\d\n]{1,80}):\s*(.+)$")
CORRECTION = re.compile(
    r"\b(?:this is|i am|i['’]m)\s+(\w+)\s+speaking\b", re.IGNORECASE
)


# Separate trailing deadlines, including ambiguous alternatives, from the
# commitment. The full quote remains the source of truth for parsing dates.
TIME_WORD = r"(?:" + DATE.pattern + r"|\d{1,2}/\d{1,2}(?:/\d+)?|soon|later|next week)"
DEADLINE = re.compile(
    r"\s+(?:(?:by|on|around) (?:the )?)?"
    + TIME_WORD
    + r"(?: (?:or|and) "
    + TIME_WORD
    + r")*(?: at \d\d?:\d\d(?: [A-Z]+)?)?[.!;]*$",
    re.IGNORECASE,
)


def phrase(text):
    """Whole ordered words, retaining negations, amounts and word boundaries."""
    return tuple(
        w
        for w in re.findall(r"\w+|[+=%$€£-]", text.casefold())
        if w not in {"the", "an"}
    )


@dataclass(frozen=True)
class Source:
    line: int
    quote: str
    title: str
    owner: str
    direct: bool
    clause: str


def clauses(text):
    """Use the same nonblank, one-based lines as the transcript viewer."""
    for n, raw in enumerate((s for s in text.split("\n") if s.strip()), 1):
        if DIRECTIVE.search(raw) or len(raw) > 4000:
            continue
        speaker = None if CHOICE.match(raw) else SPEAKER.match(raw)
        name, body = speaker.groups() if speaker else ("", raw.strip())
        body = re.sub(
            r"\bmotion carried\.\s+", "Motion carried: ", body, flags=re.IGNORECASE
        )
        for sentence in re.split(r"(?<=[.!?;])\s+", body):
            sentence = re.sub(
                r"^(?:yes|okay|ok|right|yeah),\s*", "", sentence, flags=re.IGNORECASE
            )
            if UNCERTAIN.search(sentence):
                continue
            choice = CHOICE.match(sentence)
            if choice:
                wording = choice[1].rstrip(".!;")
                if sentence.lower().startswith(
                    ("we approve ", "we adopt ", "we choose ", "we accept ")
                ):
                    wording = sentence[3:].rstrip(".!;")
                yield "decision", Source(n, raw, wording, "", False, sentence)
                continue
            owner = ""
            promise = PROMISE.match(sentence)
            if promise:
                person = promise["person"] or promise["assigned"] or ""
                first = person.casefold() == "i"
                owner = name.strip() if first else person
                task = promise["task"]
            elif re.match(
                r"^\w{2,}(?:aré|eré|iré)\b", sentence, re.IGNORECASE
            ) or re.match(
                r"^main .+\w+(?:ungi|unga|oongi|oonga)\b", sentence, re.IGNORECASE
            ):
                first, owner = True, name.strip()
                task = re.sub(r"^main\s+", "", sentence, flags=re.IGNORECASE)
            else:
                continue
            if re.match(r"(?:not|never|try to|see if|probably)\b", task, re.IGNORECASE):
                continue
            # Keep dates separate from wording. Do not truncate an object after a date.
            task = re.sub(r",\s*(?:sorry|thanks)\b.*$", "", task, flags=re.IGNORECASE)
            task = DEADLINE.sub("", task).rstrip(".!;")
            if task and len(task) <= 300:
                yield "action", Source(n, raw, task, owner, first, sentence)


def check_action(source, task, day):
    reasons = []
    owner = task.get("assignee") or source.owner
    correction = CORRECTION.search(source.quote)
    if owner.casefold() in {
        "",
        "we",
        "team",
        "tbd",
        "someone",
        "unknown",
        "unassigned",
    }:
        owner = ""
        reasons.append("Owner missing")
    elif (
        not re.search(
            r"(?<!\w)" + re.escape(owner) + r"(?!\w)", source.quote, re.IGNORECASE
        )
        or source.owner
        and owner.casefold() != source.owner.casefold()
    ):
        owner = ""
        reasons.append("Check owner")
    elif correction and correction[1].casefold() != owner.casefold():
        reasons.append("Conflicting speaker")
    mentions = DATE.findall(source.quote)
    due = None
    if (
        len(mentions) == 1
        and DATE.search(source.clause)
        and not VAGUE.search(source.clause)
    ):
        mention = mentions[0].casefold()
        due = normalize_due(
            {"hoy": "today", "mañana": "tomorrow"}.get(mention, mention), day
        )
    if not due:
        reasons.append(
            "Check date" if mentions or task.get("due_date") else "Date missing"
        )
    return {"title": task["title"], "assignee": owner, "due_date": due}, reasons


def ground(text, decisions, actions, day, *, recover=True):
    """Index original quotes once. Never use truth labels or a model's line number."""
    index = defaultdict(list)
    for kind, source in clauses(text):
        index[kind, phrase(source.title)].append(source)
    refs, supported, tasks, unsupported = {}, [], [], []
    used = set()

    def accept(kind, item, source):
        if kind == "decision":
            key = f"d{len(supported)}"
            supported.append(item["title"])
            reasons = []
        else:
            key = f"a{len(tasks)}"
            task, reasons = check_action(source, item, day)
            tasks.append(task)
        refs[key] = {
            "line": source.line,
            "quote": source.quote,
            "verified": False,
            "reasons": reasons,
        }

    for kind, items in (
        ("decision", ({"title": d} for d in decisions)),
        ("action", actions),
    ):
        for item in items:
            key = kind, phrase(item["title"])
            hits = index.get(key, [])
            if not key[1] or len(hits) != 1 or key in used:
                reason = (
                    "Ambiguous source" if len(hits) > 1 else "No matching commitment"
                )
                if key in used:
                    reason = "Duplicate commitment"
                unsupported.append(dict(kind=kind, **item, reasons=[reason]))
                continue
            accept(kind, item, hits[0])
            used.add(key)

    result = {
        "key_decisions": supported,
        "action_items": tasks,
        "unsupported": unsupported,
        "refs": refs,
    }
    if not recover:
        return result

    # Recover direct quotes independently of a model paraphrase. Only a single
    # explicitly final choice can be added without a matching model suggestion.
    final_choices = [
        (key, hits[0])
        for key, hits in index.items()
        if key[0] == "decision"
        and key[1]
        and len(hits) == 1
        and re.match(
            r"^(?:final decision|decision final)\b", hits[0].clause, re.IGNORECASE
        )
    ]
    if len(final_choices) == 1:
        key, src = final_choices[0]
        if key not in used and len(src.title) <= 300:
            accept("decision", {"title": src.title}, src)

    # Only recover dated first-person promises with an unambiguous owner.
    for key, hits in index.items():
        if key in used or len(hits) != 1:
            continue
        src = hits[0]
        if src.direct and src.owner and len(key[1]) >= 2:
            item, reasons = check_action(src, {"title": src.title}, day)
            if not reasons:
                accept("action", item, src)
    return result

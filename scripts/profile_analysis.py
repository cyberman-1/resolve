"""Measure one synthetic 10k-line job against local Ollama in a disposable container."""

import json
import os
from collections import Counter
from time import perf_counter
from unittest.mock import patch

import httpx

from backend import database
from backend.models import Meeting
from backend.routers import ai
from backend.services import ai_service


def transcript():
    lines = []
    for n in range(1000):
        lines.extend(
            [
                f"Batch {n}.",
                "Any updates?",
                "No issues.",
                "All clear.",
                "Next item.",
                "Is it ready?",
                "Checking now.",
                "Looks good.",
                "Thank you.",
                "Moving on.",
            ]
        )
    lines[2] = "Eva: We decided to keep the pilot private."
    lines[-1] = "Max: I'll send minutes tomorrow. Markerunique"
    return "\n".join(lines)


def profile():
    if os.getenv("RESOLVE_DB") != "/tmp/phase4b-profile.db":
        raise RuntimeError("Run only with a new temporary profile database")
    text = transcript()
    database.init_db()
    with database.SessionLocal() as db:
        m = Meeting(title="Capacity", transcript=text, word_count=len(text.split()))
        db.add(m)
        db.commit()
        mid = m.id
    print(len(text.splitlines()), len(text), len(text.split()), flush=True)
    totals = Counter()
    original_chunks = ai_service.chunks
    post = httpx.Client.post
    compact = getattr(ai_service, "compact_repeats", None)

    def timed_compact(text):
        start = perf_counter()
        result = compact(text)
        totals["compaction"] += perf_counter() - start
        print("model input", len(result.splitlines()), len(result), flush=True)
        return result

    def timed_chunks(*args, **kwargs):
        start = perf_counter()
        result = list(original_chunks(*args, **kwargs))
        totals["chunking"] += perf_counter() - start
        print("chunks", len(result), flush=True)
        return result

    def timed_post(client, url, **kwargs):
        start = perf_counter()
        response = post(client, url, **kwargs)
        elapsed = perf_counter() - start
        totals["http"] += elapsed
        if url.endswith("/generate"):
            body = response.json()
            for key in (
                "prompt_eval_duration",
                "eval_duration",
                "load_duration",
                "total_duration",
            ):
                totals[key] += body[key] / 1e9
            totals["calls"] += 1
            print(totals["calls"], round(elapsed, 3), flush=True)
        return response

    with (
        patch.object(ai_service, "chunks", timed_chunks),
        patch.object(ai_service, "compact_repeats", timed_compact, create=True),
        patch.object(httpx.Client, "post", timed_post),
    ):
        start = perf_counter()
        ai.reserve(mid, False)
        try:
            result = ai.execute(mid)
            print(
                "decisions",
                result.summary.key_decisions,
                "actions",
                [a.title for a in result.action_items],
            )
        finally:
            totals["wall"] = perf_counter() - start
            totals["inference"] = (
                totals["prompt_eval_duration"] + totals["eval_duration"]
            )
            totals["io_and_other"] = (
                totals["wall"]
                - totals["chunking"]
                - totals["compaction"]
                - totals["inference"]
            )
            totals["outside_http_and_chunking"] = (
                totals["wall"]
                - totals["http"]
                - totals["chunking"]
                - totals["compaction"]
            )
            print(json.dumps(totals, indent=2), flush=True)


if __name__ == "__main__":
    profile()

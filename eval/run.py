"""Invoke the actual pipeline, setting only temperature for the comparison."""

import sys, json, time
from datetime import date
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

import httpx

from backend.services.ai_service import AgenticAIService
from backend.services.evidence import suggest


def run(label, model):
    split = "held" if label == "held" else "dev"
    data = json.loads(Path(f"eval/{split}.json").read_text())
    service = AgenticAIService()
    service.model = model
    output = Path(f"review/logs/{label}.jsonl")
    post = httpx.Client.post

    def deterministic(client, url, *, json):
        if url.endswith("/generate"):
            json["options"]["temperature"] = 0
        return post(client, url, json=json)

    with output.open("x") as log, patch.object(httpx.Client, "post", deterministic):
        for n in range(3):
            for i, (name, day, lines, *_) in enumerate(data):
                started = time.monotonic()
                text = "\n".join(lines)
                try:
                    r = service.analyze_transcript(
                        name, text, meeting_date=date.fromisoformat(day)
                    )
                    tasks = [
                        SimpleNamespace(id=j, **a)
                        for j, a in enumerate(r["action_items"])
                    ]
                    meeting = SimpleNamespace(
                        cues=[], transcript=text, action_items=tasks
                    )
                    refs = suggest(meeting, r["key_decisions"])
                    row = dict(
                        decisions=r["key_decisions"],
                        actions=r["action_items"],
                        refs=refs,
                    )
                except Exception as error:
                    row = {"error": type(error).__name__}
                row.update(
                    model=model,
                    run=n,
                    case=i,
                    seconds=round(time.monotonic() - started, 2),
                )
                print(json.dumps(row, ensure_ascii=False), file=log, flush=True)
                print(n, i, row["seconds"], row.get("error", "ok"), flush=True)


if __name__ == "__main__":
    run(*sys.argv[1:])

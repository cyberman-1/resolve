"""Run the shipped pipeline once and retain every failure and unsupported item."""

import json
import subprocess
import sys
import time
from datetime import date
from pathlib import Path

from backend.services.ai_service import AgenticAIService


def run(label, model):
    if label not in {"dev-4b", "held-4b"}:
        raise ValueError("Use dev-4b or held-4b. Historical logs are read-only.")
    split = label.split("-")[0]
    path = Path(f"eval/{split}.json")
    if split == "held":
        blob = subprocess.check_output(["git", "hash-object", path], text=True).strip()
        if blob != "1a2a572fb83c911977138b60b4113c7e5db295ca":
            raise ValueError("Original held set changed")
    service = AgenticAIService()
    service.model = model
    output = Path(f"review/logs/{label}.jsonl")
    output.parent.mkdir(parents=True, exist_ok=True)
    with output.open("x") as log:
        for i, (name, day, lines, *_) in enumerate(json.loads(path.read_text())):
            started = time.monotonic()
            try:
                result = service.analyze_transcript(
                    name, "\n".join(lines), meeting_date=date.fromisoformat(day)
                )
                row = {
                    "decisions": result["key_decisions"],
                    "actions": result["action_items"],
                    "refs": result["refs"],
                    "unsupported": result["unsupported"],
                }
            except Exception as error:
                row = {"error": type(error).__name__}
            row.update(
                model=model, run=0, case=i, seconds=round(time.monotonic() - started, 2)
            )
            print(json.dumps(row, ensure_ascii=False), file=log, flush=True)
            print(i, row["seconds"], row.get("error", "ok"), flush=True)


if __name__ == "__main__":
    run(*sys.argv[1:])

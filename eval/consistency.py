"""Compare one vs three observed zero-temperature dev passes, without re-inference."""

import json
from collections import Counter
from datetime import date
from pathlib import Path
from time import perf_counter

from backend.services.grounding import ground
from eval.score import measure, metrics


def benchmark():
    truth = json.loads(Path("eval/dev.json").read_text())
    rows = list(
        map(json.loads, Path("review/logs/after.jsonl").read_text().splitlines())
    )
    assert [(row["run"], row["case"]) for row in rows] == [
        (n, i) for n in range(3) for i in range(len(truth))
    ]
    for repeats in (1, 3):
        selected = rows[: repeats * len(truth)]
        counts = Counter()
        discordant = 0
        start = perf_counter()
        for i, case in enumerate(truth):
            outputs = [
                ground(
                    "\n".join(case[2]),
                    r["decisions"],
                    r["actions"],
                    date.fromisoformat(case[1]),
                )
                for r in selected
                if r["case"] == i
            ]
            first = outputs[0]
            for key, ref in first["refs"].items():
                field = "key_decisions" if key.startswith("d") else "action_items"
                item = first[field][int(key[1:])]
                if any(
                    not any(
                        value == item
                        and other["refs"][key[0] + str(j)]["line"] == ref["line"]
                        for j, value in enumerate(other[field])
                    )
                    for other in outputs[1:]
                ):
                    ref["reasons"].append("Inconsistent extraction")
                    discordant += 1
            row = {
                "decisions": first["key_decisions"],
                "actions": first["action_items"],
                "refs": first["refs"],
                "unsupported": first["unsupported"],
            }
            counts.update(measure(row, case))
        elapsed = perf_counter() - start
        print(
            repeats,
            "passes",
            len(selected),
            "calls to analysis",
            round(sum(r["seconds"] for r in selected), 2),
            "recorded seconds",
            round(elapsed, 6),
            "replay and scoring seconds",
            discordant,
            "inconsistent items",
        )
        print(counts, metrics(counts))


if __name__ == "__main__":
    benchmark()

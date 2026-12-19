"""Public documentation should match the routes and the recorded runs."""

import inspect
import json
import re
from collections import Counter
from pathlib import Path
from typing import get_args

from backend.routers.meetings import download_summary
from eval.score import measure


def test_export_lists_match_api():
    formats = get_args(inspect.signature(download_summary).parameters["format"].annotation)
    assert formats
    for path in ["frontend/index.html", "README.md"]:
        content = " ".join(Path(path).read_text().split())
        sentence = re.search(r"Download plain text .*?\.", content).group()
        assert re.findall(r"\b[A-Z]{2,4}\b", sentence) == [f.upper() for f in formats]


def test_documented_matches():
    for split in ["dev", "held"]:
        truth = json.loads(Path(f"eval/{split}.json").read_text())
        output = Path(f"eval/results/{split}.jsonl")
        rows = [json.loads(line) for line in output.read_text().splitlines()]
        assert [row["case"] for row in rows] == list(range(len(truth)))
        counts = Counter()
        for row, sample in zip(rows, truth):
            counts.update(measure(row, sample))
        assert not counts["failures"]
        totals = (
            f'| {len(rows)} | {counts["matched_decisions"]}/{counts["truth_decisions"]} '
            f'| {counts["matched_actions"]}/{counts["truth_actions"]} | {counts["unsupported"]} |'
        )
        for path in ["README.md", "eval/METRICS.md"]:
            assert any(
                output.name in line and line.endswith(totals)
                for line in Path(path).read_text().splitlines()
            )

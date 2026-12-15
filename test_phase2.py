"""Keep the printed example and its install command honest."""

import json
from pathlib import Path

from backend.services.sample import launch_review

pytest_plugins = ["test_api"]


def test_printed_example(client):
    sample = launch_review()
    html = client.get("/").text
    for line in sample.transcript.splitlines():
        speaker, text = line.split(": ", 1)
        assert f"<strong>{speaker}</strong>" in html
        assert text in " ".join(html.split())
    assert json.loads(sample.summary.key_decisions)[0] in html
    command = "docker compose up -d --build"
    assert command in Path("README.md").read_text() and command in html
    for name in ("proof", "paper", "mark"):
        assert client.get(f"/assets/img/{name}.svg").status_code == 200

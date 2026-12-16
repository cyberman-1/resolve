"""Resolve integration tests. No external services or user databases."""

import csv
import io
import json

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine

from backend import config, database
from backend.main import app
from backend.services.ai_service import AgenticAIService, chunks


@pytest.fixture
def client(tmp_path, monkeypatch):
    engine = create_engine(
        f"sqlite:///{tmp_path / 'test.db'}", connect_args={"check_same_thread": False}
    )
    monkeypatch.setattr(database, "engine", engine)
    old = database.SessionLocal.kw["bind"]
    database.SessionLocal.configure(bind=engine)
    monkeypatch.setattr(config, "REMOTE", False)
    monkeypatch.setattr(config, "WEBHOOK_URL", "")
    try:
        with TestClient(app, base_url="http://localhost:8000") as c:
            yield c
    finally:
        database.SessionLocal.configure(bind=old)
        engine.dispose()


@pytest.mark.parametrize(
    "ext,text",
    [
        ("txt", "Alice: Hello world"),
        (
            "vtt",
            "WEBVTT\n\n00:01.000 --> 00:03.000 align:start\n<v Alice>Hello world</v>",
        ),
        ("srt", "1\r\n00:00:01,000 --> 00:00:03,000\r\nAlice: <i>Hello</i> world"),
    ],
)
def test_formats(client, ext, text):
    r = client.post(
        "/api/meetings/upload-file",
        data={"title": "Review"},
        files={"file": ("demo." + ext, text.encode("utf-8-sig"))},
    )
    assert r.status_code == 201, r.text
    assert r.json()["transcript"] == "Alice: Hello world"
    assert len(r.json()["cues"]) == int(ext != "txt")


@pytest.mark.parametrize(
    "file,data",
    [
        ("bad.vtt", b"not subtitles"),
        ("a.pdf", b"invalid file"),
        ("bad.txt", b"\0" * 30),
        ("a.srt", b"1\nbad time\nhello world!"),
    ],
)
def test_invalid(client, file, data):
    assert (
        client.post(
            "/api/meetings/upload-file",
            data={"title": "Test"},
            files={"file": (file, data)},
        ).status_code
        == 400
    )


@pytest.fixture
def model(monkeypatch):
    calls = []

    def fake(self, prompt, system_message):
        calls.append(prompt)
        if "Reader" in system_message:
            return json.dumps({"participants": ["Alice"], "context": "Review"})
        if "Analyst" in system_message:
            return json.dumps(
                {"summary": "Launch", "key_decisions": ["Ship now", "ship NOW."]}
            )
        return json.dumps(
            {
                "action_items": [
                    {"title": "=launch", "assignee": "Alice", "due_date": "2026-01-01"}
                ]
            }
        )

    monkeypatch.setattr(AgenticAIService, "_call_ollama", fake)
    return calls


def test_chunks(model):
    transcript = "word " * 700 + "x" * 6100 + "\nLast detail"
    parts = list(chunks(transcript))
    assert "".join(parts) == transcript and max(map(len, parts)) <= 3000
    result = AgenticAIService().extract_candidates("test", transcript)
    assert len(model) == 3 * len(parts)
    assert sum("Last detail" in call for call in model) == 3
    assert result["key_decisions"] == ["Ship now"]
    assert len(result["action_items"]) == 1
    assert result["participants"] == "Alice"


@pytest.fixture
def analyzed(client, model):
    meeting = client.post(
        "/api/meetings/upload",
        json={
            "title": "Review",
            "transcript": "Alice: We decided to ship now!\nAlice: I will =launch by 2026-01-01.",
        },
    )
    assert meeting.status_code == 201
    r = client.post("/api/ai/generate/1")
    assert r.status_code == 200, r.text
    return r.json()


def test_preserve(client, analyzed, monkeypatch):
    client.patch("/api/meetings/actions/1/status?status=completed")
    client.patch("/api/meetings/actions/1/status?status=completed")
    assert client.post("/api/ai/jobs/1").status_code == 202
    assert client.get("/api/ai/jobs").json()[0]["state"] == "complete"
    monkeypatch.setattr(
        AgenticAIService, "_agent_tracker", lambda *args: {"action_items": []}
    )
    tasks = client.post("/api/ai/generate/1").json()["action_items"]
    assert len(tasks) == 1 and tasks[0]["status"] == "completed" and tasks[0]["id"] == 1


@pytest.mark.parametrize("fmt", ["md", "csv", "txt"])
def test_exports(client, analyzed, fmt):
    r = client.get("/api/meetings/1/download?format=" + fmt)
    assert r.status_code == 200 and "Resolve" in r.text
    if fmt == "csv":
        row = list(csv.reader(io.StringIO(r.text)))[1]
        assert row[2:] == ["'=launch", "Alice", "2026-01-01", "pending"]
    else:
        assert "Ship now" in r.text and "- [ ] =launch" in r.text
        if fmt == "md":
            assert "## Executive summary" in r.text


def test_search(client, analyzed):
    assert (
        client.get("/api/dashboard/search?q=ship").json()["Decisions"][0]["target"]
        == "d0"
    )
    assert (
        client.get("/api/dashboard/search?q=launch").json()["Action items"][0]["target"]
        == "a1"
    )


def test_privacy(client, analyzed, monkeypatch):
    assert client.post("/api/meetings/1/webhook").status_code == 400
    assert (
        client.post(
            "/api/ai/jobs/1", headers={"Origin": "https://example.org"}
        ).status_code
        == 403
    )
    monkeypatch.setattr(config, "REMOTE", True)
    assert client.post("/api/ai/jobs/1").status_code == 400
    monkeypatch.setattr(config, "WEBHOOK_URL", "https://example.org/secret")
    import httpx

    sent = []

    def post(self, url, json):
        sent.append(json)
        return httpx.Response(200, request=httpx.Request("POST", url))

    monkeypatch.setattr(httpx.Client, "post", post)
    assert client.request("POST", "/api/meetings/1/webhook").status_code == 200
    assert (
        "transcript" not in sent[0] and sent[0]["summary"]["summary_text"] == "Launch"
    )


def test_failure(client, analyzed, monkeypatch):
    monkeypatch.setattr(AgenticAIService, "_call_ollama", lambda *args: "broken")
    assert client.post("/api/ai/generate/1").status_code == 503
    assert client.get("/api/meetings/1").json()["summary"] == analyzed["summary"]


def test_all_stages_and_chunks(model):
    steps = []
    AgenticAIService().analyze_transcript(
        "Sync", "a" * 3001, lambda name, part: steps.append((name, part))
    )
    assert steps == [
        (name, part)
        for name in ("Reader", "Analyst", "Tracker")
        for part in ("1 of 2", "2 of 2")
    ]


def test_frontend_routes(client):
    for path, script in [("/", "/assets/js/main.js"), ("/app", "/js/app.js")]:
        response = client.get(path)
        assert response.status_code == 200
        assert script in response.text
        assert "default-src 'self'" in response.headers["content-security-policy"]
    for font in ("geist", "geist-mono", "fraunces"):
        assert client.get(f"/assets/fonts/{font}.woff2").content.startswith(b"wOF2")


def test_local_headers(client):
    r = client.get("/")
    assert "default-src 'self'" in r.headers["content-security-policy"]
    for origin, allowed in [
        ("http://localhost:8000", True),
        ("https://example.org", False),
    ]:
        result = client.options(
            "/api/meetings/upload",
            headers={"Origin": origin, "Access-Control-Request-Method": "POST"},
        )
        assert (result.headers.get("access-control-allow-origin") == origin) == allowed


def test_archive_migration(tmp_path, monkeypatch):
    from sqlalchemy import text

    engine = create_engine(f"sqlite:///{tmp_path / 'archive.db'}")
    monkeypatch.setattr(database, "engine", engine)
    with engine.begin() as conn:
        conn.execute(text("CREATE TABLE meetings (id INTEGER PRIMARY KEY,title TEXT)"))
        conn.execute(text("INSERT INTO meetings VALUES (1,'existing')"))
    database.init_db()
    database.init_db()
    with engine.connect() as conn:
        assert conn.execute(text("SELECT title,cues FROM meetings")).one() == (
            "existing",
            "[]",
        )
    engine.dispose()

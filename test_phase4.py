import pytest

pytest_plugins = ["test_api"]


def test_health_depends_on_database(client):
    from backend.database import engine

    with engine.begin() as conn:
        conn.exec_driver_sql("DROP TABLE meetings")
    assert client.get("/health").status_code == 503


def test_stale_preview_cannot_send_new_content(client, monkeypatch):
    from backend.services import delivery

    calls = []
    monkeypatch.setattr(delivery, "send", lambda report: calls.append(report))
    m = client.post("/api/meetings/sample").json()
    preview = {
        k: m[k]
        for k in (
            "title",
            "meeting_date",
            "participants",
            "summary",
            "action_items",
            "notes",
        )
    }
    url = "/api/meetings/1/webhook"
    assert client.post(url, json=preview).status_code == 200
    client.patch("/api/meetings/1/review/d/0", json={"title": "Private correction"})
    assert client.post(url, json=preview).status_code == 409
    assert calls == [preview]


def test_two_tab_review(client):
    original = client.post("/api/meetings/sample").json()
    path = "/api/meetings/1/review/d/0"
    body = {
        "title": "First edit",
        "line": 3,
        "revision": original.get("revision", "initial"),
    }
    saved = client.patch(path, json=body)
    assert saved.status_code == 200
    body["title"] = "Stale edit"
    assert client.patch(path, json=body).status_code == 409
    assert client.get("/api/meetings/1").json()["summary"]["key_decisions"] == [
        "First edit"
    ]

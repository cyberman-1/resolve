# Share the v1 fixtures without modifying the original tests.
pytest_plugins = ["test_api"]


def test_only_assign_supported_owners(monkeypatch):
    from backend.services.ai_service import AgenticAIService
    from backend.services.sample import launch_review

    service = AgenticAIService()
    sample = launch_review()
    monkeypatch.setattr(
        service, "_agent_reader", lambda *_: {"participants": [], "context": ""}
    )
    monkeypatch.setattr(
        service, "_agent_analyst", lambda *_: {"summary": "Beta", "key_decisions": []}
    )
    monkeypatch.setattr(
        service,
        "_agent_tracker",
        lambda *_: {
            "action_items": [
                {"title": "Check signup form", "assignee": "Leo"},
                {"title": "Send invites", "assignee": "Sam"},
                {"title": "Read policy", "assignee": "Anna"},
                {"title": "Check form", "assignee": "Nina"},
            ]
        },
    )
    actions = service.extract_candidates(sample.title, sample.transcript)[
        "action_items"
    ]
    assert [item["assignee"] for item in actions] == ["", "Sam", "", ""]


def test_project_notes(client):
    assert client.get("/source").text.startswith("# Resolve")
    assert "4.0.0" in client.get("/changelog").text
    assert client.get("/health").json()["version"] == "4.0.0"
    assert client.get("/").headers["content-encoding"] == "gzip"


def test_critical_styles(client):
    for path in ("/", "/app"):
        r = client.get(path)
        assert '<link rel="stylesheet"' not in r.text
        nonce = r.text.split('nonce="')[1].split('"')[0]
        assert f"'nonce-{nonce}'" in r.headers["content-security-policy"]
        assert nonce not in client.get(path).text


def test_docx_and_markdown(client):
    import io
    from zipfile import ZipFile

    def upload(name, content):
        return client.post(
            "/api/meetings/upload-file",
            data={"title": "Private"},
            files={"file": (name, content)},
        )

    assert upload("report.md", b"# Launch plan").status_code == 201
    assert upload("broken.docx", b"text").status_code == 400
    for doctype in ["", "<!DOCTYPE d>"]:
        doc = io.BytesIO()
        with ZipFile(doc, "w") as f:
            f.writestr(
                "word/document.xml",
                doctype
                + '<d xmlns="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><p><t>Alex: </t><t>Launch now</t></p></d>',
            )
        response = upload("../../../file.docx", doc.getvalue())
        if doctype:
            assert response.status_code == 400
        else:
            assert response.json()["transcript"] == "Alex: Launch now"


def test_local_policy(client, monkeypatch):
    import pytest

    from backend import config
    from backend.services.ai_service import AgenticAIService

    service = AgenticAIService()
    service.base_url = "https://example.org"
    with pytest.raises(ValueError):
        service._call_ollama("secret")
    monkeypatch.setattr(config, "WEBHOOK_URL", "https://example.org/remote")
    assert client.post("/api/meetings/webhook/test").status_code == 400
    monkeypatch.setattr(config, "REMOTE", True)
    assert client.post("/api/ai/jobs/1?allow_remote=true").status_code == 400


def test_signed_delivery(client, monkeypatch):
    import hmac

    import httpx

    from backend import config
    from backend.services import delivery

    monkeypatch.setattr(config, "WEBHOOK_URL", "http://127.0.0.1/test")
    monkeypatch.setattr(config, "WEBHOOK_SECRET", "test")
    monkeypatch.setattr(delivery.time, "sleep", lambda seconds: None)
    calls = []

    def receive(self, request):
        assert (
            request.headers["X-Resolve-Signature"]
            == "sha256=" + hmac.digest(b"test", request.content, "sha256").hex()
        )
        calls.append(request.content)
        return httpx.Response(503 if len(calls) == 1 else 204)

    monkeypatch.setattr(httpx.HTTPTransport, "handle_request", receive)
    assert client.post("/api/meetings/webhook/test").json() == {"sent": True}
    assert len(calls) == 2 and calls[0] == calls[1]
    assert delivery.recent[0]["attempt"] == 2


def test_report_portability(client, analyzed):
    prefix = "/api/meetings/1/download?format="
    data = client.get(prefix + "json").json()
    assert data["summary"]["summary_text"] == "Launch" and "transcript" not in data
    event = client.get(prefix + "ics").content
    assert b"DTSTART;VALUE=DATE:20260101\r\n" in event and event.endswith(
        b"END:VCALENDAR\r\n"
    )
    client.patch("/api/meetings/actions/1/status?status=completed")
    assert b"VEVENT" not in client.get(prefix + "ics").content


def test_sample_review_and_index(client):
    m = client.post("/api/meetings/sample").json()
    assert m["notes"]["refs"]["d0"]["line"] == 3
    assert (
        client.get("/api/dashboard/search?q=pair").json()["Transcript"][0]["id"]
        == m["id"]
    )
    assert client.get("/api/meetings/history").json()[0]["decisions"] == [
        "Limit the beta to 50 readers."
    ]
    url = "/api/meetings/1/review/"
    assert (
        client.patch(url + "a/2", json={"title": "Check", "line": 7}).status_code == 400
    )
    assert (
        client.patch(
            url + "d/0", json={"title": "Cap at fifty", "status": "proposed", "line": 3}
        ).json()["notes"]["refs"]["d0"]["status"]
        == "proposed"
    )
    change = {
        "assignee": "Leo",
        "title": "Check form",
        "line": 5,
        "due_date": "2026-04-22",
    }
    assert client.patch(url + "a/2", json=change).status_code == 200
    assert client.get("/api/meetings/1").json()["action_items"][1]["assignee"] == "Leo"
    assert client.patch(url + "a/999", json=change).status_code == 404
    client.delete("/api/meetings/1")
    assert client.get("/api/dashboard/search?q=pair").json()["Transcript"] == []


def test_relative_dates_and_candidates(client, analyzed):
    from datetime import date

    from backend.services.evidence import normalize_due

    day = date(2026, 12, 15)
    assert normalize_due("by Friday", day) == "2026-12-18"
    assert normalize_due("tomorrow", day) == "2026-12-16"
    assert normalize_due("later", day) is None
    m = client.get("/api/meetings/1").json()
    for key, line in (("d0", 1), ("a1", 2)):
        ref = m["notes"]["refs"][key]
        assert ref["line"] == line and ref["verified"] is False
        assert ref["quote"] == m["transcript"].splitlines()[line - 1]


def test_long_search(client):
    text = "Ana: Long agenda here.\n" * 10800 + "Nina: FINALCONCLUSION"
    assert (
        client.post(
            "/api/meetings/upload", json={"title": "Three hours", "transcript": text}
        ).status_code
        == 201
    )
    for q in ["finalconclusion", '"""', "*"]:
        r = client.get("/api/dashboard/search", params={"q": q})
        assert r.status_code == 200
        if q == "finalconclusion":
            assert len(r.json()["Transcript"]) == 1


def test_local_model_preference(client, model, monkeypatch):
    from backend.services.ai_service import ai_service

    monkeypatch.setattr(
        ai_service,
        "check_ollama_status",
        lambda: {"available_models": ["small:latest"]},
    )
    client.post("/api/meetings/sample")
    assert client.post("/api/ai/jobs/1?model=other").status_code == 400
    assert client.post("/api/ai/jobs/1?model=small:latest").status_code == 202
    assert (
        len(model) == 3 and client.get("/api/ai/jobs").json()[0]["state"] == "complete"
    )


def test_cloud_stub_refused(monkeypatch):
    import httpx
    import pytest

    from backend.services.ai_service import AgenticAIService

    def post(self, url, json):
        assert url.endswith("/api/show") and "prompt" not in json
        return httpx.Response(
            200,
            json={"remote_host": "example.org", "model_info": {"n": 20}},
            request=httpx.Request("POST", url),
        )

    monkeypatch.setattr(httpx.Client, "post", post)
    with pytest.raises(ValueError):
        AgenticAIService()._call_ollama("must not leave")


def test_explicit_first_person_owner():
    from backend.services.evidence import supported_owner
    from backend.services.sample import launch_review

    text = launch_review().transcript
    assert supported_owner("", "Send invites", text) == "Sam"
    assert supported_owner("", "Check signup form", text) == ""
    assert (
        supported_owner("", "Send invites", text + "\nNina: I will send invites") == ""
    )
    assert supported_owner("", "Send invites", "Leo: I'll not send invites.") == ""
    assert (
        supported_owner("", "Send invites", "Nina: I will ask Leo to send invites.")
        == ""
    )

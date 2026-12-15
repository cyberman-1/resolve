from test_api import client, model, analyzed  # noqa: F401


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
    from backend import config
    from backend.services.ai_service import AgenticAIService
    import pytest

    service = AgenticAIService()
    service.base_url = "https://example.org"
    with pytest.raises(ValueError):
        service._call_ollama("secret")
    monkeypatch.setattr(config, "WEBHOOK_URL", "https://example.org/remote")
    assert client.post("/api/meetings/webhook/test").status_code == 400
    monkeypatch.setattr(config, "REMOTE", True)
    assert client.post("/api/ai/jobs/1?allow_remote=true").status_code == 400


def test_signed_delivery(client, monkeypatch):
    from backend import config
    from backend.services import delivery
    import hmac
    import httpx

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

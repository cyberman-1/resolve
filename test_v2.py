from test_api import client  # noqa: F401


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

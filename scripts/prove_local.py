"""Run the production app with only loopback. Bridge fixed Ollama endpoints via stdio."""

import http.client
import json
import subprocess
import sys
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from threading import Thread


def host(model):
    args = [
        "docker",
        "run",
        "--rm",
        "-i",
        "--network=none",
        "--read-only",
        "--tmpfs",
        "/tmp",
        "-e",
        "RESOLVE_DB=/tmp/proof.db",
        "-e",
        "OLLAMA_MODEL=" + model,
        "-e",
        "OLLAMA_BASE_URL=http://127.0.0.1:11434",
        "-e",
        "WEBHOOK_URL=http://127.0.0.1:9090/report",
        "-e",
        "PYTHONPATH=/app",
        "-v",
        str(Path(__file__).resolve()) + ":/proof.py:ro",
        "resolve-proof-local",
        "python",
        "/proof.py",
        "--inside",
    ]
    with subprocess.Popen(
        args, stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True
    ) as p:
        try:
            for line in p.stdout:
                method, path, body = json.loads(line)
                if (method, path) not in {
                    ("GET", "/api/tags"),
                    ("POST", "/api/show"),
                    ("POST", "/api/generate"),
                }:
                    raise ValueError("Unexpected request")
                print("relay", method, path, "to 127.0.0.1:11434", flush=True)
                conn = http.client.HTTPConnection("127.0.0.1", 11434, timeout=180)
                conn.request(
                    method, path, body.encode(), {"Content-Type": "application/json"}
                )
                response = conn.getresponse()
                print(
                    json.dumps([response.status, response.read().decode()]),
                    file=p.stdin,
                    flush=True,
                )
                conn.close()
        finally:
            p.stdin.close()
        sys.exit(p.wait())


def inside():
    def log(*a):
        print(*a, file=sys.stderr, flush=True)

    unexpected = []

    def audit(event, args):
        if event.startswith("socket.get") or event in {
            "socket.connect",
            "socket.sendto",
            "socket.sendmsg",
        }:
            target = args[1] if event == "socket.connect" else args
            log(event, target)
            if event == "socket.connect":
                ok = target in (
                    ("127.0.0.1", 11434),
                    ("127.0.0.1", 9090),
                    ("127.0.0.1", 8000),
                )
            else:
                ok = (
                    event in {"socket.getaddrinfo", "socket.gethostbyaddr"}
                    and args[0] == "127.0.0.1"
                )
            if not ok:
                unexpected.append(event)

    sys.addaudithook(audit)
    import httpx
    import uvicorn
    from backend.main import app
    import time

    received = []

    class Receiver(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def do_POST(self):
            body = self.rfile.read(int(self.headers.get("Content-Length", 0))).decode()
            if self.server.server_port == 9090:
                received.append(json.loads(body))
                status, reply = 204, ""
            else:
                print(json.dumps([self.command, self.path, body]), flush=True)
                status, reply = json.loads(input())
            self.send_response(status)
            self.end_headers()
            self.wfile.write(reply.encode())

        do_GET = do_POST

    for port in [9090, 11434]:
        server = HTTPServer(("127.0.0.1", port), Receiver)
        Thread(target=server.serve_forever, daemon=True).start()
    api = uvicorn.Server(
        uvicorn.Config(
            app, port=8000, access_log=False, log_level="warning", loop="asyncio"
        )
    )
    Thread(target=api.run, daemon=True).start()
    for _ in range(100):
        if api.started:
            break
        time.sleep(0.05)
    with httpx.Client(
        base_url="http://127.0.0.1:8000/api/", trust_env=False, timeout=600
    ) as c:

        def call(method, path, **kwargs):
            r = c.request(method, path, **kwargs)
            log(method, path, r.status_code)
            return r.raise_for_status()

        assert call("GET", "ai/status").json()["model_available"]
        m = call(
            "POST",
            "meetings/upload-file",
            data={"title": "Synthetic"},
            files={
                "file": (
                    "brief.txt",
                    b"Eva: We agreed on private testing.\nMax: I will send invites tomorrow.",
                )
            },
        ).json()
        mid = str(m["id"])
        assert call("POST", "ai/generate/" + mid).json()["summary"]["summary_text"]
        assert call("GET", "dashboard/search?q=testing").json()["Transcript"]
        for fmt in ["md", "txt", "csv", "ics", "json"]:
            assert call("GET", f"meetings/{mid}/download?format={fmt}").content
        call("POST", f"meetings/{mid}/webhook")
        assert len(received) == 1 and "transcript" not in received[0]
    log("unexpected", unexpected)
    assert not unexpected


if __name__ == "__main__":
    inside() if sys.argv[1] == "--inside" else host(sys.argv[1])

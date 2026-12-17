"""Accept only authenticated, fresh reports from the seeded meeting on loopback."""

import json
import os
from http.server import BaseHTTPRequestHandler, HTTPServer

from backend.services.delivery import ReplayWindow

window = ReplayWindow()


class Handler(BaseHTTPRequestHandler):
    def do_POST(self):
        payload = self.rfile.read(int(self.headers["Content-Length"]))
        valid = self.path == "/report" and window.accept(
            os.environ["WEBHOOK_SECRET"], self.headers, payload
        )
        report = json.loads(payload) if valid else {}
        ok = (
            report.get("title") == "Launch review"
            and "transcript" not in report
            and any(
                item["assignee"] == "Leo" and item["status"] == "completed"
                for item in report.get("action_items", [])
            )
        )
        self.send_response(204 if ok else 403)
        self.end_headers()


HTTPServer(("127.0.0.1", 9090), Handler).serve_forever()

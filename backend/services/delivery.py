"""Last-mile policy runs on HTTPX's normalized URL, before transport."""

import hmac
import logging
import time
import secrets
import re
from collections import deque
from datetime import datetime, timezone
from threading import Lock

import httpx
from fastapi import HTTPException

from backend import config

recent = deque(maxlen=20)
lock = Lock()


def signature(secret, timestamp, identifier, body):
    data = f"{timestamp}.{identifier}.".encode() + body
    return "sha256=" + hmac.digest(secret.encode(), data, "sha256").hex()


class ReplayWindow:
    """Receiver example. One instance per process, shared across requests."""

    def __init__(self):
        self.seen = {}
        self.lock = Lock()

    def accept(self, secret, headers, body):
        timestamp = headers.get("X-Resolve-Timestamp", "")
        identifier = headers.get("X-Resolve-Id", "")
        supplied = headers.get("X-Resolve-Signature-V2", "")
        now = int(time.time())
        if (
            not secret
            or not re.fullmatch("[0-9]{1,12}", timestamp)
            or abs(now - int(timestamp)) > 300
            or not re.fullmatch("[0-9a-f]{32}", identifier)
            or not supplied.isascii()
            or not hmac.compare_digest(
                signature(secret, timestamp, identifier, body), supplied
            )
        ):
            return False
        with self.lock:
            self.seen = {k: t for k, t in self.seen.items() if t + 300 >= now}
            if identifier in self.seen:
                return False
            self.seen[identifier] = int(timestamp)
            return True


def guard(request):
    if (
        request.url.userinfo
        or request.url.host not in config.LOCAL
        or request.url.scheme
        not in {
            "http",
            "https",
        }
    ):
        raise HTTPException(400, "Choose a loopback webhook receiver.")
    if config.WEBHOOK_SECRET:
        timestamp = request.headers["X-Resolve-Timestamp"]
        identifier = request.headers["X-Resolve-Id"]
        request.headers["X-Resolve-Signature-V2"] = signature(
            config.WEBHOOK_SECRET, timestamp, identifier, request.content
        )
        digest = hmac.digest(config.WEBHOOK_SECRET.encode(), request.content, "sha256")
        request.headers["X-Resolve-Signature"] = "sha256=" + digest.hex()


def send(report):
    if not config.WEBHOOK_URL:
        raise HTTPException(400, "Set WEBHOOK_URL to a local receiver.")
    with httpx.Client(
        headers={
            "X-Resolve-Timestamp": str(int(time.time())),
            "X-Resolve-Id": secrets.token_hex(16),
        },
        timeout=5,
        trust_env=False,
        follow_redirects=False,
        event_hooks={"request": [guard]},
    ) as client:
        for attempt in range(1, 4):
            try:
                response = client.post(config.WEBHOOK_URL, json=report)
                status = response.status_code
            except (httpx.HTTPError, httpx.InvalidURL):
                status = 0
            with lock:
                recent.appendleft(
                    dict(
                        time=datetime.now(timezone.utc).isoformat(),
                        status=status,
                        attempt=attempt,
                    )
                )
            logging.getLogger("uvicorn.error").info(
                '{"event":"local_webhook","status":%d,"attempt":%d}', status, attempt
            )
            if 200 <= status < 300:
                return {"sent": True}
            if status and status < 500 and status != 429:
                break
            if attempt < 3:
                time.sleep(0.25 * 2 ** (attempt - 1))
    raise HTTPException(502, "Delivery failed. Check the local receiver.")

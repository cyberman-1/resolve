"""Last-mile policy runs on HTTPX's normalized URL, before transport."""

import hmac
import logging
import time
from collections import deque
from datetime import datetime, timezone
from threading import Lock

import httpx
from fastapi import HTTPException

from backend import config

recent = deque(maxlen=20)
lock = Lock()


def guard(request):
    if request.url.host not in config.LOCAL or request.url.scheme not in {
        "http",
        "https",
    }:
        raise HTTPException(400, "Choose a loopback webhook receiver.")
    if config.WEBHOOK_SECRET:
        digest = hmac.digest(config.WEBHOOK_SECRET.encode(), request.content, "sha256")
        request.headers["X-Resolve-Signature"] = "sha256=" + digest.hex()


def send(report):
    if not config.WEBHOOK_URL:
        raise HTTPException(400, "Set WEBHOOK_URL to a local receiver.")
    with httpx.Client(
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

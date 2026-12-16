"""Run with PYTHONPATH=. python scripts/scale_server.py. Always use a fresh archive."""
import os
import tempfile
from pathlib import Path

temp = tempfile.TemporaryDirectory()
os.environ["RESOLVE_DB"] = str(Path(temp.name) / "scale.db")
from backend.main import app
from backend.services.ai_service import AgenticAIService
import uvicorn

counts = {}


def model(self, prompt, system_message):
    stage = system_message.split()[3]
    counts[stage] = counts.get(stage, 0) + 1
    if "Reader" in system_message:
        return '{"participants":["Kim"],"context":"Planning"}'
    if "Analyst" in system_message:
        return '{"summary":"Project plan","key_decisions":["Approve plan"]}'
    return '{"action_items":[{"title":"Send minutes","assignee":"Kim","due_date":"tomorrow"}]}'


AgenticAIService._call_ollama = model
uvicorn.run(app, host="127.0.0.1", port=8889, access_log=False)
print(counts)

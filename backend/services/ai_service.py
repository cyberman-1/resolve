"""
Multi-Agent AI Service using Ollama.

Three specialized agents work in sequence:
  1. Reader Agent   - Identifies participants and meeting context
  2. Analyst Agent  - Extracts summary and key decisions
  3. Tracker Agent  - Extracts action items with assignees and deadlines

No Whisper. No speech recognition. Text transcripts only.
"""

import json

import httpx

from backend import config
from backend.config import OLLAMA_BASE_URL, OLLAMA_MODEL
from backend.services.evidence import normalize_due, supported_owner


class AgenticAIService:
    """Orchestrates three AI agents to analyze meeting transcripts."""

    def __init__(self):
        self.base_url = OLLAMA_BASE_URL
        self.model = OLLAMA_MODEL

    def _call_ollama(self, prompt: str, system_message: str = "") -> str:
        if not self.trusted() or "cloud" in self.model.casefold():
            raise ValueError("Local models only")
        url = f"{self.base_url}/api/generate"
        full_prompt = f"{system_message}\n\n{prompt}" if system_message else prompt
        payload = {
            "model": self.model,
            "prompt": full_prompt,
            "format": "json",
            "stream": False,
            "options": {"temperature": 0.2, "num_predict": 1536},
        }
        if self.model.startswith("qwen3"):
            payload["think"] = False
        try:
            with httpx.Client(trust_env=False, timeout=180.0) as client:
                info = client.post(
                    self.base_url + "/api/show", json={"model": self.model}
                )
                info.raise_for_status()
                details = info.json()
                if (
                    details.get("remote_host")
                    or details.get("remote_model")
                    or not details.get("model_info")
                ):
                    raise ValueError("Install a local model first")
                response = client.post(url, json=payload)
                response.raise_for_status()
                return response.json().get("response", "").strip()
        except httpx.ConnectError:
            raise ConnectionError(
                f"Cannot connect to Ollama at {self.base_url}. "
                "Install from https://ollama.com and run: ollama pull mistral"
            )
        except httpx.HTTPStatusError as e:
            raise RuntimeError(f"Ollama API error: {e.response.text}")

    def trusted(self):
        url = httpx.URL(self.base_url)
        return (
            url.host in config.PROVIDERS
            and url.scheme in {"http", "https"}
            and not config.REMOTE
        )

    def check_ollama_status(self) -> dict:
        try:
            if not self.trusted():
                raise ValueError("Remote server disabled")
            with httpx.Client(trust_env=False, timeout=5.0) as client:
                response = client.get(f"{self.base_url}/api/tags")
                response.raise_for_status()
                models = response.json().get("models", [])
                names = [
                    m.get("name", "")
                    for m in models
                    if not m.get("remote_host")
                    and "cloud" not in m.get("name", "").casefold()
                ]
                return {
                    "status": "online",
                    "model": self.model,
                    "model_available": self.model in names
                    or self.model + ":latest" in names,
                    "available_models": names,
                }
        except Exception:
            return {
                "status": "offline",
                "model": self.model,
                "model_available": False,
                "available_models": [],
            }

    def count_words(self, text: str) -> int:
        return len(text.split())

    # ------------------------------------------------------------------ #
    #  AGENT 1: Reader — identify participants and context
    # ------------------------------------------------------------------ #
    def _agent_reader(self, title: str, transcript: str) -> dict:
        system = (
            "You are the Reader Agent. Identify meeting participants and context. "
            'Return ONLY JSON: {"participants": ["name1", "name2"], "context": "one sentence about meeting type"}'
        )
        prompt = f"Meeting: {title}\n\nTranscript:\n{transcript}\n\nReturn JSON:"
        raw = self._call_ollama(prompt, system)
        return self._parse_json(raw, {"participants": [], "context": ""})

    # ------------------------------------------------------------------ #
    #  AGENT 2: Analyst — summary + key decisions
    # ------------------------------------------------------------------ #
    def _agent_analyst(self, title: str, transcript: str, context: str) -> dict:
        system = (
            "You are the Analyst Agent. Extract a meeting summary and key decisions. "
            "Record agreed choices separately from individual tasks. "
            'Return ONLY JSON: {"summary": "3-5 sentence summary", "key_decisions": ["decision1", "decision2"], "questions":["unresolved question"], "risks":["risk or blocker"]}'
        )
        prompt = f"Meeting: {title}\nContext: {context}\n\nTranscript:\n{transcript}\n\nReturn JSON:"
        raw = self._call_ollama(prompt, system)
        return self._parse_json(raw, {"summary": "", "key_decisions": []})

    # ------------------------------------------------------------------ #
    #  AGENT 3: Tracker — action items with assignees and deadlines
    # ------------------------------------------------------------------ #
    def _agent_tracker(
        self, title: str, transcript: str, participants: list[str]
    ) -> dict:
        system = (
            "You are the Tracker Agent. Extract action items from the meeting. "
            "Include unassigned work. Set assignee to null unless someone explicitly "
            "accepts or is given the task. A question or comment is not acceptance. "
            "Do not turn a policy decision into a task for its speaker. "
            "Preserve relative dates exactly as spoken. "
            'Return ONLY JSON: {"action_items": [{"title": "task", "assignee": "name", "due_date": "YYYY-MM-DD, original relative date or null"}]}'
        )
        names = ", ".join(participants) if participants else "unknown"
        prompt = (
            f"Meeting: {title}\nParticipants: {names}\n\nTranscript:\n{transcript}\n\n"
            "Extract all tasks, assignments, and deadlines. Return JSON:"
        )
        raw = self._call_ollama(prompt, system)
        return self._parse_json(raw, {"action_items": []})

    # ------------------------------------------------------------------ #
    def _parse_json(self, text, expected):
        obj = json.loads(text)
        if not isinstance(obj, dict) or any(
            not isinstance(obj.get(k), type(v)) for k, v in expected.items()
        ):
            raise ValueError("Incomplete model response")
        return obj

    def analyze_transcript(self, title, transcript, progress=None, meeting_date=None):
        parts = list(chunks(transcript))
        if not parts:
            raise ValueError("Empty transcript")

        def run(stage, fn):
            results = []
            for index, part in enumerate(parts):
                if progress:
                    progress(stage, f"{index + 1} of {len(parts)}")
                results.append(fn(index, part))
            return results

        readers = run("Reader", lambda i, p: self._agent_reader(title, p))
        analysts = run(
            "Analyst",
            lambda i, p: self._agent_analyst(title, p, readers[i]["context"][:500]),
        )
        trackers = run(
            "Tracker",
            lambda i, p: self._agent_tracker(title, p, readers[i]["participants"][:30]),
        )
        names = unique(n for r in readers for n in r["participants"])
        decisions = unique(d for a in analysts for d in a["key_decisions"])
        summaries = unique(a["summary"] for a in analysts)
        if not summaries:
            raise ValueError("Missing summary")
        actions = {}
        for part, tracker in zip(parts, trackers):
            for task in tracker["action_items"]:
                title = str(task.get("title") or "").strip()[:300]
                owner = str(task.get("assignee") or "").strip()[:100]
                if not title:
                    continue
                owner = supported_owner(owner, title, part)
                key = identity(title, owner)
                due = normalize_due(task.get("due_date"), meeting_date)
                if key not in actions or not actions[key]["due_date"]:
                    actions[key] = dict(title=title, assignee=owner, due_date=due)
        return dict(
            participants=", ".join(names),
            summary="\n\n".join(summaries),
            key_decisions=decisions,
            questions=unique(
                q
                for a in analysts
                for q in (a.get("questions") or [])
                if isinstance(q, str)
            ),
            risks=unique(
                q
                for a in analysts
                for q in (a.get("risks") or [])
                if isinstance(q, str)
            ),
            action_items=list(actions.values()),
            agent_steps=[
                dict(
                    agent=name, role=role, status="done", output=f"{len(items)} {role}"
                )
                for name, role, items in [
                    ("Reader", "participants", names),
                    ("Analyst", "decisions", decisions),
                    ("Tracker", "actions", actions),
                ]
            ],
        )


def chunks(text, limit=3000):
    """Prefer complete lines, then words. Hard split unbroken input without loss."""
    if limit < 1:
        raise ValueError("Invalid chunk size")
    start = 0
    while start < len(text):
        end = start + limit
        if end < len(text):
            for separator in ("\n", " "):
                boundary = text.rfind(separator, start + limit // 2, end)
                if boundary >= 0:
                    end = boundary + 1
                    break
        yield text[start:end]
        start = end


def identity(*values):
    return tuple(" ".join(v.casefold().split()).rstrip(".!?") for v in values)


def unique(values):
    result = {}
    for value in values:
        if value.strip():
            result.setdefault(identity(value), value.strip())
    return list(result.values())


ai_service = AgenticAIService()

"""
Multi-Agent AI Service using Ollama.

Three specialized agents work in sequence:
  1. Reader Agent   - Identifies participants and meeting context
  2. Analyst Agent  - Extracts summary and key decisions
  3. Tracker Agent  - Extracts action items with assignees and deadlines

No Whisper. No speech recognition. Text transcripts only.
"""

import json
import re
from datetime import date
from typing import Dict, List, Optional

import httpx

from backend.config import OLLAMA_BASE_URL, OLLAMA_MODEL


class AgenticAIService:
    """Orchestrates three AI agents to analyze meeting transcripts."""

    def __init__(self):
        self.base_url = OLLAMA_BASE_URL
        self.model = OLLAMA_MODEL

    def _call_ollama(self, prompt: str, system_message: str = "") -> str:
        url = f"{self.base_url}/api/generate"
        full_prompt = f"{system_message}\n\n{prompt}" if system_message else prompt
        payload = {
            "model": self.model,
            "prompt": full_prompt,
            "stream": False,
            "options": {"temperature": 0.2, "num_predict": 1536},
        }
        try:
            with httpx.Client(timeout=180.0) as client:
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

    def check_ollama_status(self) -> Dict:
        try:
            with httpx.Client(timeout=5.0) as client:
                response = client.get(f"{self.base_url}/api/tags")
                response.raise_for_status()
                models = response.json().get("models", [])
                names = [m.get("name", "").split(":")[0] for m in models]
                return {
                    "status": "online",
                    "model": self.model,
                    "model_available": any(self.model in n for n in names),
                    "available_models": names,
                }
        except Exception:
            return {"status": "offline", "model": self.model, "model_available": False, "available_models": []}

    def count_words(self, text: str) -> int:
        return len(text.split())

  # ------------------------------------------------------------------ #
    #  AGENT 1: Reader — identify participants and context
    # ------------------------------------------------------------------ #
    def _agent_reader(self, title: str, transcript: str) -> Dict:
        system = (
            "You are the Reader Agent. Identify meeting participants and context. "
            "Return ONLY JSON: {\"participants\": [\"name1\", \"name2\"], \"context\": \"one sentence about meeting type\"}"
        )
        prompt = f"Meeting: {title}\n\nTranscript:\n{transcript[:3000]}\n\nReturn JSON:"
        raw = self._call_ollama(prompt, system)
        return self._parse_json(raw, {"participants": [], "context": ""})

    # ------------------------------------------------------------------ #
    #  AGENT 2: Analyst — summary + key decisions
    # ------------------------------------------------------------------ #
    def _agent_analyst(self, title: str, transcript: str, context: str) -> Dict:
        system = (
            "You are the Analyst Agent. Extract a meeting summary and key decisions. "
            "Return ONLY JSON: {\"summary\": \"3-5 sentence summary\", \"key_decisions\": [\"decision1\", \"decision2\"]}"
        )
        prompt = (
            f"Meeting: {title}\nContext: {context}\n\nTranscript:\n{transcript}\n\nReturn JSON:"
        )
        raw = self._call_ollama(prompt, system)
        return self._parse_json(raw, {"summary": "", "key_decisions": []})

    # ------------------------------------------------------------------ #
    #  AGENT 3: Tracker — action items with assignees and deadlines
    # ------------------------------------------------------------------ #
    def _agent_tracker(self, title: str, transcript: str, participants: List[str]) -> Dict:
        system = (
            "You are the Tracker Agent. Extract action items from the meeting. "
            "Return ONLY JSON: {\"action_items\": [{\"title\": \"task\", \"assignee\": \"name\", \"due_date\": \"YYYY-MM-DD or null\"}]}"
        )
        names = ", ".join(participants) if participants else "unknown"
        prompt = (
            f"Meeting: {title}\nParticipants: {names}\n\nTranscript:\n{transcript}\n\n"
            "Extract all tasks, assignments, and deadlines. Return JSON:"
        )
        raw = self._call_ollama(prompt, system)
        return self._parse_json(raw, {"action_items": []})

    # ------------------------------------------------------------------ #
    #  Orchestrator — runs all three agents in sequence
    # ------------------------------------------------------------------ #
    def analyze_transcript(self, title: str, transcript: str) -> Dict:
        """
        Run the 3-agent pipeline and return combined results + step log.
        """
        if not transcript.strip():
            raise ValueError("Transcript is empty.")

        steps = []

        # Agent 1: Reader
        reader = self._agent_reader(title, transcript)
        participants = reader.get("participants", [])
        if isinstance(participants, str):
            participants = [p.strip() for p in participants.split(",") if p.strip()]
        steps.append({
            "agent": "Reader Agent",
            "role": "Identify participants and meeting context",
            "status": "done",
            "output": f"Found {len(participants)} participant(s): {', '.join(participants) or 'none identified'}",
        })

        # Agent 2: Analyst
        analyst = self._agent_analyst(title, transcript, reader.get("context", ""))
        steps.append({
            "agent": "Analyst Agent",
            "role": "Extract summary and key decisions",
            "status": "done",
            "output": f"Summary generated. {len(analyst.get('key_decisions', []))} decision(s) found.",
        })

        # Agent 3: Tracker
        tracker = self._agent_tracker(title, transcript, participants)
        raw_actions = tracker.get("action_items", [])
        action_items = []
        for item in raw_actions:
            if isinstance(item, dict) and item.get("title"):
                action_items.append({
                    "title": str(item["title"])[:300],
                    "assignee": str(item.get("assignee", "")),
                    "due_date": self._parse_date(item.get("due_date")),
                })
        steps.append({
            "agent": "Tracker Agent",
            "role": "Extract action items, assignees, and deadlines",
            "status": "done",
            "output": f"Found {len(action_items)} action item(s).",
        })

        return {
            "participants": ", ".join(participants),
            "summary": str(analyst.get("summary", "")).strip(),
            "key_decisions": [
                str(d).strip() for d in analyst.get("key_decisions", [])
                if str(d).strip()
            ],
            "action_items": action_items,
            "agent_steps": steps,
        }

    def _parse_json(self, text: str, fallback: dict) -> dict:
        text = re.sub(r"```json\s*", "", text)
        text = re.sub(r"```\s*", "", text).strip()
        match = re.search(r"[\[{].*[\]}]", text, re.DOTALL)
        if match:
            text = match.group()
        try:
            return json.loads(text)
        except json.JSONDecodeError:
            return fallback

    def _parse_date(self, value) -> Optional[str]:
        if not value or str(value).lower() == "null":
            return None
        try:
            return date.fromisoformat(str(value).strip()[:10]).isoformat()
        except (ValueError, TypeError):
            return None

    def format_download_report(
        self, title, meeting_date, participants, summary,
        key_decisions, action_items,
    ) -> str:
        lines = [
            "=" * 64,
            "  MEETING INTELLIGENCE REPORT",
            "  Generated by Agentic AI Meeting Management System",
            "=" * 64, "",
            f"  Title:        {title}",
            f"  Date:         {meeting_date}",
            f"  Participants: {participants or 'Not identified'}", "",
            "-" * 64, "  MEETING SUMMARY", "-" * 64,
            f"  {summary or 'No summary generated.'}", "",
            "-" * 64, "  KEY DECISIONS", "-" * 64,
        ]
        if key_decisions:
            for i, d in enumerate(key_decisions, 1):
                lines.append(f"  {i}. {d}")
        else:
            lines.append("  None recorded.")
        lines += ["", "-" * 64, "  ACTION ITEMS", "-" * 64]
        if action_items:
            for i, item in enumerate(action_items, 1):
                status = item.get("status", "pending").upper()
                lines += [
                    f"  {i}. [{status}] {item.get('title', '')}",
                    f"     Assignee:  {item.get('assignee') or 'Unassigned'}",
                    f"     Deadline:  {item.get('due_date') or 'No deadline'}", "",
                ]
        else:
            lines.append("  None recorded.")
        lines += ["=" * 64]
        return "\n".join(lines)


ai_service = AgenticAIService()

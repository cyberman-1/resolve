import html
import re
from pathlib import Path

STAMP = r"(?:\d{2,}:)?[0-5]\d:[0-5]\d[,.]\d{3}"
TIMING = re.compile(rf"^({STAMP})\s*-->\s*({STAMP})(?:\s+.*)?$")


def parse_file(filename, data):
    ext = Path(filename).suffix.lower()
    if ext not in {".txt", ".srt", ".vtt"}:
        raise ValueError("Choose a TXT, VTT or SRT transcript.")
    if len(data) > 2_000_000 or b"\0" in data:
        raise ValueError("Choose a text file under 2 MB.")
    text = data.decode("utf-8-sig").replace("\r\n", "\n").replace("\r", "\n").strip()
    cues = []
    if ext != ".txt":
        for block in re.split(r"\n[ \t]*\n", text):
            lines = block.strip().splitlines()
            if not lines or lines[0].startswith(("NOTE", "STYLE", "REGION")):
                continue
            for i, line in enumerate(lines[:2]):
                match = TIMING.fullmatch(line.strip())
                if match:
                    speech = " ".join(lines[i + 1 :])
                    speech = re.sub(r"<v(?:\.[^ >]+)? ([^>]+)>", r"\1: ", speech)
                    speech = html.unescape(re.sub(r"<[^>]+>", "", speech)).strip()
                    if speech:
                        cues.append(dict(start=match[1], end=match[2], text=speech))
                    break
            else:
                if not lines[0].startswith("WEBVTT"):
                    raise ValueError(
                        "Invalid subtitle timing. Check the file or paste the text."
                    )
        text = "\n".join(c["text"] for c in cues)
    if len(text) < 10:
        raise ValueError("Add at least 10 characters of speech.")
    return text, cues

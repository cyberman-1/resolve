import html
import re
from pathlib import Path

STAMP = r"(?:\d{2,}:)?[0-5]\d:[0-5]\d[,.]\d{3}"
TIMING = re.compile(rf"^({STAMP})\s*-->\s*({STAMP})(?:\s+.*)?$")


def parse_file(filename, data):
    ext = Path(filename).suffix.lower()
    if ext == ".docx" and len(data) <= 2_000_000:
        data = docx_text(data).encode()
        ext = ".txt"
    if ext not in {".txt", ".md", ".srt", ".vtt"}:
        raise ValueError("Choose a TXT, MD, DOCX, VTT or SRT transcript.")
    if len(data) > 2_000_000 or b"\0" in data:
        raise ValueError("Choose a text file under 2 MB.")
    text = data.decode("utf-8-sig").replace("\r\n", "\n").replace("\r", "\n").strip()
    cues = []
    if ext in {".vtt", ".srt"}:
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


def docx_text(data):
    """Read only paragraph text in the main document. Never unpack files."""
    from io import BytesIO
    from xml.etree import ElementTree as ET
    from zipfile import ZipFile, BadZipFile, ZIP_STORED, ZIP_DEFLATED
    from zlib import error as CompressionError

    try:
        with ZipFile(BytesIO(data)) as archive:
            part = archive.getinfo("word/document.xml")
            if part.file_size > 8_000_000 or part.compress_type not in (
                ZIP_STORED,
                ZIP_DEFLATED,
            ):
                raise ValueError("DOCX document is too large or unsupported.")
            xml = archive.read(part).decode("utf-8-sig")
        if "<!DOCTYPE" in xml or "<!ENTITY" in xml or "\0" in xml:
            raise ValueError("Unsupported DOCX XML.")
        root = ET.fromstring(xml)
        ns = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
        lines = [
            "".join(t.text or "" for t in p.iter(ns + "t")).strip()
            for p in root.iter(ns + "p")
        ]
        return "\n".join(filter(None, lines))
    except (
        BadZipFile,
        KeyError,
        RuntimeError,
        ET.ParseError,
        CompressionError,
        EOFError,
        UnicodeError,
    ) as exc:
        raise ValueError("Invalid DOCX. Export plain text and try again.") from exc

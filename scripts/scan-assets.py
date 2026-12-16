"""Print every network-like literal, including strings in font binaries."""

import re
from collections import Counter
from pathlib import Path

counts = Counter()
pattern = rb"(?i)(?:(?:https?:|wss?:)?//[a-z0-9][-a-z0-9.]+(?:/[-a-z0-9./]+)?|@import|analytics|googletagmanager|sendBeacon|sentry\\.io|fonts\\.googleapis)"
for path in sorted(Path("frontend").rglob("*")):
    if path.is_file():
        counts[path.suffix] += 1
        for hit in re.findall(pattern, path.read_bytes()):
            print(path, hit)
print(counts, "maps", counts[".map"])

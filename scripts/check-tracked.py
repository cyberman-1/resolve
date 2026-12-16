"""Heuristic current-index scan. Print file and rule only, never the match."""

from pathlib import Path
import re
import subprocess

rules = {
    "credential file": r"(^|/)(\.env|\.netrc|credentials|id_rsa|id_ed25519)$|\.(pem|key|p12)$",
    "data or capture": r"\.(db|sqlite3?|db-wal|wav|mp[34]|mov|webm|zip|jpe?g|png|webp|gif)$",
}
patterns = {
    "private key": r"-----BEGIN (?:[A-Z0-9]+ )?PRIVATE KEY-----",
    "provider token": r"(?:AKIA|ASIA)[A-Z0-9]{16}|(?:gh[pousr]_|github_pat_|sk-|xox[baprs]-)[\w-]{20,}",
    "credential URL": r"https?://[^/\s:@]+:[^/\s@]+@",
    "literal credential": r"""(?i)\b(?:password|token|webhook_secret|api_key|secret)\b["']?\s*[:=]\s*["'][^"'\s]{8,}["']""",
}
files = (
    subprocess.check_output(["git", "ls-files", "-z"]).decode().strip("\0").split("\0")
)
for name in files:
    for label, pattern in rules.items():
        if re.search(pattern, name, re.I):
            print(name, label)
    raw = Path(name).read_bytes()
    if b"\0" in raw:
        continue
    for label, pattern in patterns.items():
        if re.search(pattern, raw.decode(errors="replace")):
            print(name, label)
print("files", len(files))

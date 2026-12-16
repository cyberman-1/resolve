#!/usr/bin/env bash
# Run from the branch root. Only the generated clone receives data.
set -euo pipefail
tmp=$(mktemp -d)
echo "Test root $tmp"
git clone --no-local -b v3-art-direction . "$tmp"
cd "$tmp"
unset RESOLVE_DB WEBHOOK_URL WEBHOOK_SECRET OLLAMA_BASE_URL
export OLLAMA_MODEL="${1:-qwen2.5-coder:7b}"
[[ $OLLAMA_MODEL =~ ^[a-zA-Z0-9_./:-]+$ ]] || exit 2
check_model() {
  curl -fsS "http://127.0.0.1:$1/api/ai/status" | python -c '
import json, os, sys
s = json.load(sys.stdin)
print("Selected", s["model"], "available", s["model_available"])
if s["model"] != os.environ["OLLAMA_MODEL"] or not s["model_available"]:
    sys.exit("Select an installed local model and check Ollama connectivity")
'
}
export UVICORN_PORT=8874 RESOLVE_PORT=8875 COMPOSE_PROJECT_NAME="proof$$"
python3 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
python seed_data.py
uvicorn backend.main:app --no-access-log &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT
for i in {1..100}; do
  kill -0 "$pid"
  if curl -fsS 127.0.0.1:8874/health; then break; fi
  sleep .2
done
curl -fsS 127.0.0.1:8874/health
check_model 8874
curl -fsS 127.0.0.1:8874/openapi.json >/dev/null
kill "$pid"
wait "$pid" || true
trap - EXIT
ollama list
cp -n .env.example .env
python - <<'PYMODEL'
import os
from pathlib import Path
p = Path(".env")
p.write_text(p.read_text().replace("OLLAMA_MODEL=mistral", "OLLAMA_MODEL=" + os.environ["OLLAMA_MODEL"]))
PYMODEL
trap 'docker compose down' EXIT
docker compose build --no-cache
time docker compose up -d --build
docker compose up -d --wait
curl -fsS 127.0.0.1:8875/health
check_model 8875
docker compose exec -T resolve id
docker compose down
trap - EXIT
python -m pip install pytest
python -m pytest -q

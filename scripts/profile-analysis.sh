#!/bin/sh
# Use an image built from the intended revision. No bind mount for the database.
set -eu
cd "$(dirname "$0")/.."
docker run --rm --read-only --tmpfs /tmp --memory=512m --cpus=2 \
  --add-host host.docker.internal:host-gateway \
  -e RESOLVE_DB=/tmp/phase4b-profile.db -e RESOLVE_DOCKER=1 \
  -e OLLAMA_BASE_URL=http://host.docker.internal:11434 \
  -e OLLAMA_MODEL=qwen2.5-coder:7b -e PYTHONPATH=/app \
  -v "$PWD/scripts/profile_analysis.py:/profile.py:ro" \
  "$1" python -u /profile.py

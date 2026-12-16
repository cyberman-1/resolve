#!/bin/sh
# Host needs Python 3, Docker and a running Ollama with this model installed.
set -eu
cd "$(dirname "$0")/.."
mkdir -p review/logs
docker build -t resolve-proof-local . >review/logs/proof-build 2>&1
python3 scripts/prove_local.py "${1:-qwen2.5-coder:7b}"

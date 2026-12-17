#!/bin/sh
set -eu
test "$(git branch --show-current)" = v3-art-direction
export COMPOSE_PROJECT_NAME=resolve-film5 COMPOSE_FILE=docker-compose.yml:film/compose.yaml
export RESOLVE_DB=/tmp/resolve-v3.db RESOLVE_PORT=8765 OLLAMA_BASE_URL=http://host.docker.internal:11434
export FILM_KEY="$(openssl rand -hex 32)"
mkdir -p review/logs/film
case "${1:-up}" in
  down)
    id=$(docker compose ps -aq resolve)
    test -n "$id" && test "$(docker inspect --format '{{index .Config.Labels "resolve.film"}}' "$id")" = line03 || exit 1
    docker compose down
    exit 0;;
  up) test -z "$(docker compose ps -aq)" || { echo "Film project exists"; exit 1; };;
  *) exit 2;;
esac
docker compose config --format json | .venv/bin/python -c 'import json,sys
s=json.load(sys.stdin)["services"]["resolve"]
assert not s.get("volumes") and s["environment"]["RESOLVE_DB"]=="/tmp/resolve-v3.db"
assert s["ports"][0]["host_ip"]=="127.0.0.1"'
docker compose up -d --build
docker compose exec -T resolve python - < seed_data.py
docker compose exec -T resolve sh -c 'cat > /tmp/receive.py' < film/receiver.py
docker compose exec -d resolve python -c 'exec(open("/tmp/receive.py").read())'
docker compose up --no-recreate --wait --wait-timeout 65
docker compose ps --format '{{.Health}}' | tee review/logs/film/health.txt
grep -qx healthy review/logs/film/health.txt

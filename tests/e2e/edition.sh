#!/bin/sh
# Run from the repo root against the development instance. No inference or delivery.
set -eu
case "$1" in ''|*[!0-9]*) exit 2;; esac
dir=review/edition-$1
mkdir -p "$dir"
export RESOLVE_DB=/tmp/resolve-v3.db
base=http://127.0.0.1:8712
failed=0
check() {
  name=$1
  shift
  if "$@" >"$dir/$name.log" 2>&1; then
    echo "$name passed"
  else
    failed=1
    echo "$name failed"
    tail -15 "$dir/$name.log"
  fi
}
check static node tests/e2e/edition.cjs "$1"
check motion node tests/e2e/motion.cjs "$1"
check states node tests/e2e/states.cjs
check landing node tests/e2e/landing.cjs "$base"
check review node tests/e2e/review.cjs "$base"
# Workspace intercepts all API calls, so it can't change the axe seed.
node tests/e2e/workspace.cjs "$base" >"$dir/workspace.log" 2>&1 &
fixtures=$!
check axe node tests/e2e/audit.cjs "edition-$1"
if ! wait "$fixtures"; then tail -15 "$dir/workspace.log"; failed=1; fi
check lighthouse sh tests/e2e/lh.sh "edition-$1"
check pytest .venv/bin/python -m pytest -q
exit "$failed"

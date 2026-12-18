#!/usr/bin/env sh
set -eu
BASE_URL="${1:-http://localhost:30080}"
for i in $(seq 1 "${2:-100}"); do
  curl -fsS "$BASE_URL/api/books" >/dev/null
  curl -fsS -X POST "$BASE_URL/api/orders" \
    -H 'Content-Type: application/json' \
    -d '{"bookIds":[1]}' >/dev/null
  if [ $((i % 4)) -eq 0 ]; then
    curl -sS "$BASE_URL/api/test-error?code=500" >/dev/null
  fi
  sleep 1
done

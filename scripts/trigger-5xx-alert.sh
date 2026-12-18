#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${1:-http://127.0.0.1:8080}"
echo "Triggering controlled 5xx error rate (>5%) for 160 seconds on $BASE_URL..."

for round in $(seq 1 16); do
  for i in $(seq 1 5); do
    curl -s -X POST -H "Content-Type: application/json" -d '{"title":"ErrTest","author":"Test","price":"bad"}' "$BASE_URL/api/books" >/dev/null
  done
  echo "Round $round/16: sent 5x HTTP 500"
  sleep 10
done

echo "Controlled 5xx alert trigger window completed."

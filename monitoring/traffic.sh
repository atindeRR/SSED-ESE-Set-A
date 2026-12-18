#!/usr/bin/env bash
# Generates steady bookstore traffic so Prometheus/Grafana have data.
#   ./monitoring/traffic.sh [BASE_URL] [DURATION_SECONDS] [ERROR_EVERY]
#   ./monitoring/traffic.sh http://localhost:30080 300 0    # normal traffic, 5 min
#   ./monitoring/traffic.sh http://localhost:30080 420 4    # every 4th iteration hits /api/test-error
set -u

BASE_URL="${1:-http://localhost:30080}"
DURATION="${2:-300}"
ERROR_EVERY="${3:-0}"

END=$((SECONDS + DURATION))
iteration=0
errors=0

while [ "$SECONDS" -lt "$END" ]; do
  iteration=$((iteration + 1))

  curl -s -o /dev/null "$BASE_URL/api/books" || true
  curl -s -o /dev/null -X POST "$BASE_URL/api/orders" \
    -H "Content-Type: application/json" -d '{"bookIds":[1]}' || true

  if [ "$ERROR_EVERY" -gt 0 ] && [ $((iteration % ERROR_EVERY)) -eq 0 ]; then
    code=$(curl -s -o /dev/null -w '%{http_code}' "$BASE_URL/api/test-error" || true)
    [ "$code" = "500" ] && errors=$((errors + 1))
  fi

  if [ $((iteration % 10)) -eq 0 ]; then
    echo "[$(date +%H:%M:%S)] iterations=$iteration simulated_5xx=$errors"
  fi

  sleep 0.5
done

echo "Done: iterations=$iteration simulated_5xx=$errors"

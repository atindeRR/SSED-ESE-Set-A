#!/usr/bin/env bash
# Controlled test condition for the Grafana 5xx alert.
# Sends normal requests and requests to /api/simulate-error (HTTP 500) through the frontend.
# Usage: ./scripts/simulate-5xx-traffic.sh [seconds] [base-url]
DURATION=${1:-300}
BASE=${2:-http://localhost:8080}
end=$((SECONDS + DURATION))
while [ $SECONDS -lt $end ]; do
  curl -s -o /dev/null "$BASE/api/books"
  curl -s -o /dev/null "$BASE/api/simulate-error"
  curl -s -o /dev/null -X POST -H 'Content-Type: application/json' -d '{"bookIds":[2]}' "$BASE/api/orders"
  sleep 0.5
done

#!/usr/bin/env bash
# Generates bookstore traffic. Usage:
#   scripts/generate-traffic.sh [BASE_URL] [SECONDS] [ERROR_PERCENT]
#   scripts/generate-traffic.sh http://localhost:8080 300 0    # healthy traffic only
#   scripts/generate-traffic.sh http://localhost:8080 300 20   # ~20% HTTP 500s -> fires the 5xx alert
set -uo pipefail
BASE=${1:-http://localhost:8080}; DURATION=${2:-300}; ERR=${3:-0}
end=$((SECONDS + DURATION)); n=0
while [ $SECONDS -lt $end ]; do
  curl -s -o /dev/null "$BASE/api/books"
  curl -s -o /dev/null -X POST -H 'Content-Type: application/json' -d '{"bookIds":[1]}' "$BASE/api/orders"
  if [ $((RANDOM % 100)) -lt "$ERR" ]; then curl -s -o /dev/null "$BASE/api/simulate-error"; fi
  n=$((n + 1)); [ $((n % 50)) -eq 0 ] && echo "sent $((n * 2)) requests"
  sleep 0.2
done

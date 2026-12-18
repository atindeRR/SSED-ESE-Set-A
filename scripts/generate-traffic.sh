#!/usr/bin/env bash
# Generate normal shopper traffic through the frontend (nginx -> backend Service).
# Usage: ./scripts/generate-traffic.sh [seconds] [base_url]
DURATION=${1:-300}; BASE=${2:-http://localhost:30080}
end=$((SECONDS + DURATION)); n=0
while [ $SECONDS -lt $end ]; do
  curl -s -o /dev/null "$BASE/api/books"
  curl -s -o /dev/null -X POST -H 'Content-Type: application/json' -d '{"bookIds":[1]}' "$BASE/api/orders"
  curl -s -o /dev/null "$BASE/api/does-not-exist"        # a few 404s for the status-code panel
  n=$((n+3)); sleep 0.5
done
echo "sent $n requests to $BASE"

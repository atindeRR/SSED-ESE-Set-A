#!/usr/bin/env bash
# Generates traffic for the dashboard and the alert demo.
# Usage: ./monitoring/load-test.sh http://localhost:8080 [normal|errors] [seconds]
URL=${1:-http://localhost:8080}; MODE=${2:-normal}; SECS=${3:-300}
end=$((SECONDS+SECS))
echo "Sending $MODE traffic to $URL for $SECS s (Ctrl+C to stop)"
while [ $SECONDS -lt $end ]; do
  curl -s -o /dev/null "$URL/api/books"
  curl -s -o /dev/null -X POST -H 'Content-Type: application/json' -d '{"bookIds":[1]}' "$URL/api/orders"
  if [ "$MODE" = "errors" ]; then
    curl -s -o /dev/null "$URL/api/simulate-error"   # HTTP 500
    curl -s -o /dev/null "$URL/api/simulate-error"
  fi
  sleep 0.2
done
echo done

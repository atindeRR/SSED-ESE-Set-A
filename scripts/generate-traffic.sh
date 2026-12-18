#!/usr/bin/env bash
# Reproducible baseline traffic generator for Q2 PromQL & Grafana Dashboard
BASE_URL="${1:-http://localhost:8080}"
DURATION_SEC="${2:-120}"
END_TIME=$((SECONDS + DURATION_SEC))

echo "Generating baseline traffic to $BASE_URL for ${DURATION_SEC}s..."
while [ $SECONDS -lt $END_TIME ]; do
  curl -s -o /dev/null "$BASE_URL/api/books"
  curl -s -o /dev/null "$BASE_URL/api/books/1"
  curl -s -o /dev/null "$BASE_URL/health"
  curl -s -o /dev/null "$BASE_URL/api/books/99999" # intentional 404 for status code breakdown
  sleep 0.5
done
echo "Baseline traffic generation complete."

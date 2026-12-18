#!/usr/bin/env bash
# Controlled 5xx traffic generator for Q2 Part C Grafana Alert demonstration
# Requires ENABLE_ALERT_TEST="true" in bookstore-config ConfigMap
BASE_URL="${1:-http://localhost:8080}"
DURATION_SEC="${2:-180}"
END_TIME=$((SECONDS + DURATION_SEC))

echo "Injecting controlled mixed traffic (~25% HTTP 500) to $BASE_URL for ${DURATION_SEC}s..."
while [ $SECONDS -lt $END_TIME ]; do
  curl -s -o /dev/null "$BASE_URL/api/books"
  curl -s -o /dev/null "$BASE_URL/api/books"
  curl -s -o /dev/null "$BASE_URL/api/books"
  curl -s -o /dev/null "$BASE_URL/api/debug/simulate-error" # returns HTTP 500
  sleep 0.4
done
echo "Controlled 5xx traffic injection complete."

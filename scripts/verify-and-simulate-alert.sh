#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${1:-http://localhost:30080}"
SIMULATE_ALERT="${2:-}"

echo "Testing Online Bookstore at ${BASE_URL}..."

echo "1. Health check:"
curl -fsS "${BASE_URL}/health"
echo ""

echo "2. Listing books:"
curl -fsS "${BASE_URL}/api/books"
echo ""

echo "3. Book details (id=1):"
curl -fsS "${BASE_URL}/api/books/1"
echo ""

echo "4. Submitting demo order:"
curl -fsS -X POST "${BASE_URL}/api/orders" \
  -H "Content-Type: application/json" \
  -d '{"bookIds":[1]}'
echo ""

echo "5. Checking Prometheus /metrics endpoint:"
curl -fsS "${BASE_URL}/metrics" | grep -E "http_requests_total|process_cpu_seconds_total" | head -n 15

if [ "${SIMULATE_ALERT}" = "--simulate-5xx" ]; then
  echo ""
  echo "6. Simulating >5% HTTP 5xx error rate for 150 seconds to trigger Grafana alert..."
  END_TIME=$((SECONDS + 150))
  while [ "${SECONDS}" -lt "${END_TIME}" ]; do
    curl -s -o /dev/null "${BASE_URL}/api/books"
    curl -s -o /dev/null "${BASE_URL}/api/books"
    curl -s -o /dev/null "${BASE_URL}/api/simulate-error"
    sleep 1
  done
  echo "Controlled 5xx simulation completed. Check Grafana -> Alerting -> Alert rules."
fi

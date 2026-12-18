#!/usr/bin/env bash
set -euo pipefail

# Traffic generator for the Online Bookstore monitoring & alerting demo.
# Usage:
#   ./scripts/generate-traffic.sh [BASE_URL] [ITERATIONS] [MODE]
#     BASE_URL   : Target URL (default: http://127.0.0.1:18080)
#     ITERATIONS : Number of loop iterations (default: 30)
#     MODE       : "mixed" (200/201/404/500) or "error-burst" (sustained 500s for alert demo)

BASE_URL="${1:-http://127.0.0.1:18080}"
ITERATIONS="${2:-30}"
MODE="${3:-mixed}"

echo "Generating '${MODE}' traffic against ${BASE_URL} for ${ITERATIONS} iterations..."

for i in $(seq 1 "${ITERATIONS}"); do
  if [ "${MODE}" = "error-burst" ]; then
    # Send controlled 500s + occasional 200 so total req/s > 0.05 and 5xx ratio >> 5%
    code_err=$(curl -s -o /dev/null -w "%{http_code}" "${BASE_URL}/api/debug/error" || true)
    code_ok=$(curl -s -o /dev/null -w "%{http_code}" "${BASE_URL}/health" || true)
    echo "[${i}/${ITERATIONS}] /api/debug/error -> ${code_err}, /health -> ${code_ok}"
    sleep 1
  else
    c1=$(curl -s -o /dev/null -w "%{http_code}" "${BASE_URL}/api/books" || true)
    c2=$(curl -s -o /dev/null -w "%{http_code}" -X POST -H "Content-Type: application/json" -d '{"bookIds":[1]}' "${BASE_URL}/api/orders" || true)
    c3=$(curl -s -o /dev/null -w "%{http_code}" "${BASE_URL}/health" || true)
    c4=$(curl -s -o /dev/null -w "%{http_code}" "${BASE_URL}/api/does-not-exist" || true)
    if (( i % 5 == 0 )); then
      c5=$(curl -s -o /dev/null -w "%{http_code}" "${BASE_URL}/api/debug/error" || true)
      echo "[${i}/${ITERATIONS}] books=${c1} orders=${c2} health=${c3} 404=${c4} debug500=${c5}"
    else
      echo "[${i}/${ITERATIONS}] books=${c1} orders=${c2} health=${c3} 404=${c4}"
    fi
    sleep 0.5
  fi
done

echo "Traffic generation complete."

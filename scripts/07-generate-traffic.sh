#!/usr/bin/env bash
# Step 7: normal traffic so the dashboard has data (200, 201 and 404 status codes).
# Usage: DURATION=300 ./scripts/07-generate-traffic.sh
URL="${URL:-http://$(minikube ip)}"
DURATION="${DURATION:-300}"
end=$((SECONDS + DURATION))
echo "Sending traffic to ${URL} for ${DURATION}s ..."
while [ "$SECONDS" -lt "$end" ]; do
  curl -s -o /dev/null "${URL}/api/books"
  curl -s -o /dev/null -X POST "${URL}/api/orders" -H 'Content-Type: application/json' -d '{"bookIds":[1]}'
  curl -s -o /dev/null "${URL}/api/unknown-route"   # 404
  sleep 0.5
done
echo "Done."

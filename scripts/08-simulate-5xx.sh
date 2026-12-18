#!/usr/bin/env bash
# Step 8: controlled test for the Grafana alert.
# Calls /api/simulate-error (always HTTP 500) mixed with normal requests
# -> 5xx error rate ~50% (> 5%) for several minutes -> alert goes Pending, then Firing.
URL="${URL:-http://$(minikube ip)}"
DURATION="${DURATION:-420}"
end=$((SECONDS + DURATION))
echo "Generating 5xx errors against ${URL} for ${DURATION}s ..."
while [ "$SECONDS" -lt "$end" ]; do
  curl -s -o /dev/null "${URL}/api/simulate-error"
  curl -s -o /dev/null "${URL}/api/books"
  sleep 0.3
done
echo "Done. The error rate drops back below 5% within ~5 minutes and the alert returns to Normal."

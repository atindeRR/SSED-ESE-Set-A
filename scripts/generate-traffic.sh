#!/usr/bin/env sh
# Sends demo traffic to the Online Bookstore so the dashboard has data and the 5xx alert can be tested.
#   Normal traffic:      ./scripts/generate-traffic.sh
#   Trigger the alert:   ERROR_PERCENT=30 DURATION=300 ./scripts/generate-traffic.sh
BASE_URL="${BASE_URL:-http://localhost:30080}"
SECONDS_TO_RUN="${DURATION:-180}"
ERROR_PERCENT="${ERROR_PERCENT:-0}"

end=$(( $(date +%s) + SECONDS_TO_RUN ))
echo "Sending traffic to $BASE_URL for ${SECONDS_TO_RUN}s (${ERROR_PERCENT}% simulated 5xx)..."
while [ "$(date +%s)" -lt "$end" ]; do
  r=$(( $(od -An -N2 -tu2 /dev/urandom | tr -d " ") % 100 ))
  if [ "$r" -lt "$ERROR_PERCENT" ]; then
    curl -s -o /dev/null "$BASE_URL/api/simulate-error"
  elif [ $((r % 4)) -eq 0 ]; then
    curl -s -o /dev/null -X POST -H 'Content-Type: application/json' -d '{"bookIds":[1]}' "$BASE_URL/api/orders"
  else
    curl -s -o /dev/null "$BASE_URL/api/books"
  fi
  sleep 0.2
done
echo "Done."

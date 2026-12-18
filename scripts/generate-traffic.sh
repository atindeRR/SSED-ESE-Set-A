#!/usr/bin/env bash
set -euo pipefail

APP_URL="${APP_URL:-http://127.0.0.1:8081}"
DURATION_SECONDS="${DURATION_SECONDS:-300}"
ERROR_EVERY="${ERROR_EVERY:-2}"
counter=0

if [[ ! "$DURATION_SECONDS" =~ ^[1-9][0-9]*$ || ! "$ERROR_EVERY" =~ ^[1-9][0-9]*$ ]]; then
  printf 'DURATION_SECONDS and ERROR_EVERY must be positive integers.\n' >&2
  exit 2
fi

restore_demo_endpoint() {
  kubectl set env deployment/backend DEMO_ERRORS_ENABLED=false --namespace bookstore
  kubectl rollout status deployment/backend --namespace bookstore --timeout=180s
}
trap restore_demo_endpoint EXIT INT TERM

kubectl set env deployment/backend DEMO_ERRORS_ENABLED=true --namespace bookstore
kubectl rollout status deployment/backend --namespace bookstore --timeout=180s
printf 'Sending test traffic for %s seconds; one controlled 500 per %s iterations.\n' \
  "$DURATION_SECONDS" "$ERROR_EVERY"

end_time=$((SECONDS + DURATION_SECONDS))
while (( SECONDS < end_time )); do
  curl -fsS "${APP_URL}/api/books" >/dev/null
  counter=$((counter + 1))
  if (( counter % ERROR_EVERY == 0 )); then
    status="$(curl -sS -o /dev/null -w '%{http_code}' "${APP_URL}/api/demo-error" || true)"
    printf 'controlled response: %s\n' "$status"
  fi
  sleep 1
done

printf 'Traffic generation complete; the demo endpoint will now be disabled.\n'

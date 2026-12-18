#!/usr/bin/env bash
# Controlled test for the "HTTP 5xx error rate above 5%" alert.
# Takes PostgreSQL offline (scale to 0) so GET /api/books fails with HTTP 500, while traffic
# keeps flowing above the alert's minimum-traffic threshold, then restores PostgreSQL.
# Data survives because it lives on the postgres-pvc PersistentVolumeClaim.
# Usage: ./scripts/simulate-5xx.sh [outage_seconds] [base_url]
OUTAGE=${1:-300}; BASE=${2:-http://localhost:30080}
set -e
echo "[$(date +%T)] scaling postgres to 0 (simulated database outage)"
kubectl -n bookstore scale deploy/postgres --replicas=0
kubectl -n bookstore wait --for=delete pod -l app=postgres --timeout=60s || true
end=$((SECONDS + OUTAGE)); ok=0; err=0
while [ $SECONDS -lt $end ]; do
  code=$(curl -s -o /dev/null -w '%{http_code}' "$BASE/api/books")
  [[ $code == 5* ]] && err=$((err+1)) || ok=$((ok+1))
  curl -s -o /dev/null -X POST -H 'Content-Type: application/json' -d '{"bookIds":[1]}' "$BASE/api/orders"
  sleep 0.5
done
echo "[$(date +%T)] /api/books during outage: $err x 5xx, $ok x non-5xx"
echo "[$(date +%T)] restoring postgres"
kubectl -n bookstore scale deploy/postgres --replicas=1
kubectl -n bookstore rollout status deploy/postgres --timeout=120s

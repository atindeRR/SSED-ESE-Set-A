#!/usr/bin/env bash
# Controlled test for the "HTTP 5xx error rate > 5%" alert.
# Scales PostgreSQL to 0 so /api/books* return HTTP 500 (orders and /health still work),
# keeps traffic flowing, then restores the database.
# usage: scripts/simulate-5xx.sh [outage-seconds]
set -u
OUTAGE=${1:-240}; BASE=${BASE:-http://bookstore.localhost:8088}
echo "[$(date +%T)] scaling postgres to 0 replicas"
kubectl -n bookstore scale deploy/postgres --replicas=0
kubectl -n bookstore wait --for=delete pod -l app=postgres --timeout=60s
end=$((SECONDS + OUTAGE))
while [ $SECONDS -lt $end ]; do
  curl -s -o /dev/null -w "%{http_code} " "$BASE/api/books"
  curl -s -o /dev/null -X POST "$BASE/api/orders" -H 'Content-Type: application/json' -d '{"bookIds":[1]}'
  sleep 0.5
done; echo
echo "[$(date +%T)] restoring postgres"
kubectl -n bookstore scale deploy/postgres --replicas=1
kubectl -n bookstore rollout status deploy/postgres --timeout=120s

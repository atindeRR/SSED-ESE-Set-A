#!/usr/bin/env bash
set -euo pipefail

APP_URL="${APP_URL:-http://127.0.0.1:8081}"
PROMETHEUS_URL="${PROMETHEUS_URL:-http://127.0.0.1:19090}"
mkdir -p evidence

kubectl get nodes -o wide | tee evidence/kubernetes-nodes.txt
kubectl get all -n bookstore -o wide | tee evidence/bookstore-resources.txt
kubectl get pvc -n bookstore | tee evidence/bookstore-pvc.txt
kubectl get events -n bookstore --sort-by=.lastTimestamp | tee evidence/bookstore-events.txt

curl -fsS "${APP_URL}/health" | tee evidence/backend-health.json
printf '\n'
curl -fsS "${APP_URL}/api/books" | tee evidence/book-catalogue.json
printf '\n'
curl -fsS -X POST "${APP_URL}/api/orders" \
  -H 'Content-Type: application/json' \
  -d '{"bookIds":[1]}' | tee evidence/demo-order.json
printf '\n'
curl -fsS "${APP_URL}/metrics" | grep -E '^(# HELP http_requests_total|http_requests_total|nodejs_)' \
  | tee evidence/backend-metrics.txt

queries=(
  'sum(rate(http_requests_total[5m]))'
  'sum by (status_code) (http_requests_total)'
  'sum(rate(container_cpu_usage_seconds_total{namespace="bookstore",container!="",container!="POD"}[5m]))'
)
for index in "${!queries[@]}"; do
  query_number=$((index + 1))
  curl -fsS --get "${PROMETHEUS_URL}/api/v1/query" \
    --data-urlencode "query=${queries[$index]}" \
    | tee "evidence/promql-${query_number}.json"
  printf '\n'
done

printf 'Verification outputs saved under evidence/.\n'

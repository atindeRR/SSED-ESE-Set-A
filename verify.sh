#!/usr/bin/env bash
set -euo pipefail

FRONTEND_URL="${FRONTEND_URL:-http://localhost:30080}"
PROMETHEUS_URL="${PROMETHEUS_URL:-http://localhost:30090}"
GRAFANA_URL="${GRAFANA_URL:-http://localhost:30300}"

echo "=== [1/5] Kubernetes Bookstore Resources ==="
kubectl get pods,svc,pvc,ingress,hpa -n bookstore

echo ""
echo "=== [2/5] Kubernetes Monitoring Resources ==="
kubectl get pods,svc -n monitoring

echo ""
echo "=== [3/5] Bookstore Application Verification ==="
echo "-> GET ${FRONTEND_URL}/api/books"
curl -fsS "${FRONTEND_URL}/api/books"
echo ""
echo "-> POST ${FRONTEND_URL}/api/orders"
curl -fsS -X POST "${FRONTEND_URL}/api/orders" \
  -H "Content-Type: application/json" \
  -d '{"bookIds":[1]}'
echo ""
echo "-> GET ${FRONTEND_URL}/metrics (first 20 lines)"
curl -fsS "${FRONTEND_URL}/metrics" | head -n 20

echo ""
echo "=== [4/5] Prometheus Target & PromQL Verification ==="
curl -fsS "${PROMETHEUS_URL}/api/v1/targets" | grep -o '"health":"up"' | head -n 5 || true
echo "-> Query 1: sum(rate(http_requests_total[5m]))"
curl -fsSG --data-urlencode 'query=sum(rate(http_requests_total[5m]))' "${PROMETHEUS_URL}/api/v1/query"
echo ""
echo "-> Query 2: sum by (status_code) (http_requests_total)"
curl -fsSG --data-urlencode 'query=sum by (status_code) (http_requests_total)' "${PROMETHEUS_URL}/api/v1/query"
echo ""
echo "-> Query 3: sum(rate(container_cpu_usage_seconds_total{namespace=\"bookstore\", container!=\"\", container!=\"POD\"}[5m]))"
curl -fsSG --data-urlencode 'query=sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))' "${PROMETHEUS_URL}/api/v1/query"
echo ""

echo "=== [5/5] Grafana Health Verification ==="
curl -fsS "${GRAFANA_URL}/api/health"
echo ""
echo "All verification checks completed!"

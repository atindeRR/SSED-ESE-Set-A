#!/usr/bin/env bash
set -uo pipefail

PASS=0
FAIL=0
SKIP=0

check_pass() { echo "[PASS] $1"; ((PASS++)); }
check_fail() { echo "[FAIL] $1"; ((FAIL++)); }
check_skip() { echo "[SKIP] $1"; ((SKIP++)); }

FRONTEND_URL="${FRONTEND_URL:-http://127.0.0.1:30080}"
PROMETHEUS_URL="${PROMETHEUS_URL:-http://127.0.0.1:30090}"
GRAFANA_URL="${GRAFANA_URL:-http://127.0.0.1:30300}"

echo "=== Q1: Docker & Kubernetes Verification ==="

if docker images --format '{{.Repository}}:{{.Tag}}' | grep -q '^online-bookstore-backend:1\.0\.0$'; then
  check_pass "Backend Docker image online-bookstore-backend:1.0.0 exists"
else
  check_fail "Backend Docker image online-bookstore-backend:1.0.0 missing"
fi

if docker images --format '{{.Repository}}:{{.Tag}}' | grep -q '^online-bookstore-frontend:1\.0\.0$'; then
  check_pass "Frontend Docker image online-bookstore-frontend:1.0.0 exists"
else
  check_fail "Frontend Docker image online-bookstore-frontend:1.0.0 missing"
fi

if kubectl get namespace bookstore >/dev/null 2>&1; then
  check_pass "Namespace 'bookstore' exists"
else
  check_fail "Namespace 'bookstore' missing"
fi

for dep in postgres backend frontend; do
  if kubectl get deployment "$dep" -n bookstore >/dev/null 2>&1; then
    ready=$(kubectl get deployment "$dep" -n bookstore -o jsonpath='{.status.readyReplicas}')
    if [[ "${ready:-0}" -ge 1 ]]; then
      check_pass "Deployment '$dep' in 'bookstore' is Ready ($ready)"
    else
      check_fail "Deployment '$dep' in 'bookstore' is not Ready"
    fi
  else
    check_fail "Deployment '$dep' missing in 'bookstore'"
  fi
done

for svc in postgres backend frontend; do
  if kubectl get svc "$svc" -n bookstore >/dev/null 2>&1; then
    check_pass "Service '$svc' exists in 'bookstore'"
  else
    check_fail "Service '$svc' missing in 'bookstore'"
  fi
done

pvc_status=$(kubectl get pvc postgres-pvc -n bookstore -o jsonpath='{.status.phase}' 2>/dev/null || true)
if [[ "$pvc_status" == "Bound" ]]; then
  check_pass "PVC 'postgres-pvc' is Bound"
else
  check_fail "PVC 'postgres-pvc' status is '$pvc_status' (expected Bound)"
fi

if kubectl get configmap bookstore-config -n bookstore >/dev/null 2>&1; then
  check_pass "ConfigMap 'bookstore-config' exists"
else
  check_fail "ConfigMap 'bookstore-config' missing"
fi

if kubectl get secret bookstore-secret -n bookstore >/dev/null 2>&1; then
  check_pass "Secret 'bookstore-secret' exists"
else
  check_fail "Secret 'bookstore-secret' missing"
fi

echo "=== Q1: Application Functional Verification ==="

if curl -sf "$FRONTEND_URL/" | grep -q '<div id="root">'; then
  check_pass "Frontend is accessible at $FRONTEND_URL"
else
  check_fail "Frontend not accessible at $FRONTEND_URL"
fi

if curl -sf "$FRONTEND_URL/api/books" | grep -q "The Kubernetes Book"; then
  check_pass "Book catalogue API (/api/books) returned seeded books"
else
  check_fail "Book catalogue API (/api/books) failed"
fi

order_resp=$(curl -sf -X POST "$FRONTEND_URL/api/orders" -H "Content-Type: application/json" -d '{"bookIds":[1]}' || true)
if echo "$order_resp" | grep -q "Demo order accepted"; then
  check_pass "Demo order API (/api/orders) succeeded"
else
  check_fail "Demo order API (/api/orders) failed"
fi

health_resp=$(kubectl exec -n bookstore deployment/backend -- node -e "fetch('http://localhost:3000/health').then(r=>r.text()).then(console.log)" 2>/dev/null || true)
if echo "$health_resp" | grep -q '"status":"ok"'; then
  check_pass "Backend /health endpoint returned ok"
else
  check_fail "Backend /health endpoint check failed"
fi

echo "=== Q2: Metrics, Prometheus, Grafana & Alerting Verification ==="

if curl -sf "$FRONTEND_URL/metrics" | grep -q "http_requests_total"; then
  check_pass "Backend /metrics exposes http_requests_total"
else
  check_fail "Backend /metrics missing http_requests_total"
fi

if curl -sf "$PROMETHEUS_URL/api/v1/targets" | grep -q '"job":"online-bookstore-backend"' && \
   curl -sf "$PROMETHEUS_URL/api/v1/targets" | grep -q '"health":"up"'; then
  check_pass "Prometheus target 'online-bookstore-backend' is UP"
else
  check_fail "Prometheus target 'online-bookstore-backend' is not UP"
fi

q1=$(curl -sfG "$PROMETHEUS_URL/api/v1/query" --data-urlencode 'query=sum(rate(http_requests_total[5m]))' || true)
if echo "$q1" | grep -q '"status":"success"' && echo "$q1" | grep -q '"value":\['; then
  check_pass "PromQL Q1 (HTTP request rate) returned data"
else
  check_fail "PromQL Q1 returned no data"
fi

q2=$(curl -sfG "$PROMETHEUS_URL/api/v1/query" --data-urlencode 'query=sum by (status_code) (http_requests_total)' || true)
if echo "$q2" | grep -q '"status":"success"' && echo "$q2" | grep -q '"status_code"'; then
  check_pass "PromQL Q2 (HTTP requests by status_code) returned data"
else
  check_fail "PromQL Q2 returned no data"
fi

q3=$(curl -sfG "$PROMETHEUS_URL/api/v1/query" --data-urlencode 'query=sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="POD"}[5m]))' || true)
if echo "$q3" | grep -q '"status":"success"' && echo "$q3" | grep -q '"value":\['; then
  check_pass "PromQL Q3 (bookstore container CPU usage) returned data"
else
  check_fail "PromQL Q3 returned no data"
fi

if curl -sf "$GRAFANA_URL/api/health" | grep -q '"database":[[:space:]]*"ok"'; then
  check_pass "Grafana is healthy at $GRAFANA_URL"
else
  check_fail "Grafana is not reachable at $GRAFANA_URL"
fi

GF_USER=$(kubectl get secret grafana-admin-secret -n monitoring -o jsonpath='{.data.GF_SECURITY_ADMIN_USER}' 2>/dev/null | base64 -d || true)
GF_PASS=$(kubectl get secret grafana-admin-secret -n monitoring -o jsonpath='{.data.GF_SECURITY_ADMIN_PASSWORD}' 2>/dev/null | base64 -d || true)
if [[ -n "$GF_USER" && -n "$GF_PASS" ]]; then
  if curl -sf -u "$GF_USER:$GF_PASS" "$GRAFANA_URL/api/dashboards/uid/online-bookstore-monitoring" | grep -q "Online Bookstore Monitoring"; then
    check_pass "Grafana dashboard 'Online Bookstore Monitoring' is provisioned"
  else
    check_fail "Grafana dashboard 'Online Bookstore Monitoring' not found"
  fi
  if curl -sf -u "$GF_USER:$GF_PASS" "$GRAFANA_URL/api/prometheus/grafana/api/v1/rules" | grep -q "High HTTP 5xx Error Rate"; then
    check_pass "Grafana alert rule 'High HTTP 5xx Error Rate' is configured"
  else
    check_fail "Grafana alert rule 'High HTTP 5xx Error Rate' not found"
  fi
else
  check_skip "Grafana dashboard/alert API checks (credentials not found)"
fi

echo "=== Summary ==="
echo "PASS: $PASS | FAIL: $FAIL | SKIP: $SKIP"
[[ $FAIL -eq 0 ]]

#!/usr/bin/env bash
set -euo pipefail

LAB="${1:-all}"
STRICT="${2:-}"

PASS=0
FAIL=0
SKIP=0

pass() { echo "[PASS] $1"; PASS=$((PASS + 1)); }
fail() { echo "[FAIL] $1"; FAIL=$((FAIL + 1)); }
skip() { echo "[SKIP] $1"; SKIP=$((SKIP + 1)); }

check_cmd() {
  local desc="$1"
  shift
  if "$@" >/dev/null 2>&1; then
    pass "$desc"
  else
    fail "$desc"
  fi
}

if [[ "$LAB" == "1" || "$LAB" == "all" ]]; then
  echo "=== LAB 1 (Q1) VERIFICATION ==="
  check_cmd "backend/Dockerfile exists and non-empty" test -s backend/Dockerfile
  check_cmd "frontend/Dockerfile exists and non-empty" test -s frontend/Dockerfile
  check_cmd "frontend/Dockerfile uses multi-stage build" grep -qi "AS builder" frontend/Dockerfile

  for f in 00-namespace.yaml 01-configmap.yaml 02-secret.yaml 03-database-pvc.yaml 04-database.yaml 05-backend.yaml 06-frontend.yaml 07-ingress.yaml; do
    check_cmd "k8s/$f exists and non-empty" test -s "k8s/$f"
  done

  check_cmd "Namespace bookstore exists" kubectl get ns bookstore
  check_cmd "ConfigMap bookstore-config exists" kubectl get configmap bookstore-config -n bookstore
  check_cmd "Secret bookstore-secret exists" kubectl get secret bookstore-secret -n bookstore
  check_cmd "PVC postgres-pvc is Bound" bash -c 'test "$(kubectl get pvc postgres-pvc -n bookstore -o jsonpath="{.status.phase}")" = "Bound"'

  for dep in postgres backend frontend; do
    check_cmd "Deployment $dep is Available" kubectl wait --for=condition=Available "deployment/$dep" -n bookstore --timeout=60s
  done

  check_cmd "Service postgres (ClusterIP) exists" kubectl get svc postgres -n bookstore
  check_cmd "Service backend (ClusterIP) exists" kubectl get svc backend -n bookstore
  check_cmd "Service frontend exists" kubectl get svc frontend -n bookstore

  echo "--- Pods ---"
  kubectl get pods -n bookstore -o wide
  echo "--- Services ---"
  kubectl get svc -n bookstore -o wide
  echo "--- PVC ---"
  kubectl get pvc -n bookstore

  # Functional checks via temporary port-forward on free local port 18080
  kubectl port-forward -n bookstore svc/frontend 18080:80 >/tmp/pf-lab1.log 2>&1 &
  PF_PID=$!
  trap 'kill $PF_PID >/dev/null 2>&1 || true' EXIT
  sleep 3

  if curl -fsS http://127.0.0.1:18080/ | grep -qi "Campus Bookstore\|root"; then
    pass "Frontend HTML reachable via port-forward"
  else
    fail "Frontend HTML reachable via port-forward"
  fi

  BOOKS_JSON=$(curl -fsS http://127.0.0.1:18080/api/books || true)
  if echo "$BOOKS_JSON" | jq -e 'length >= 2' >/dev/null 2>&1; then
    pass "GET /api/books returns seeded catalogue"
    echo "Books sample: $BOOKS_JSON"
  else
    fail "GET /api/books returns seeded catalogue"
  fi

  ORDER_JSON=$(curl -fsS -X POST -H "Content-Type: application/json" -d '{"bookIds":[1]}' http://127.0.0.1:18080/api/orders || true)
  if echo "$ORDER_JSON" | jq -e '.orderId != null' >/dev/null 2>&1; then
    pass "POST /api/orders returns valid orderId"
    echo "Order response: $ORDER_JSON"
  else
    fail "POST /api/orders returns valid orderId"
  fi

  # Check backend /health and /metrics directly via pod/svc port-forward
  kubectl port-forward -n bookstore svc/backend 13000:3000 >/tmp/pf-lab1-be.log 2>&1 &
  PF_BE_PID=$!
  sleep 2
  if curl -fsS http://127.0.0.1:13000/health | jq -e '.status == "ok"' >/dev/null 2>&1; then
    pass "GET /health returns status=ok"
  else
    fail "GET /health returns status=ok"
  fi
  if curl -fsS http://127.0.0.1:13000/metrics | grep -q "http_requests_total"; then
    pass "GET /metrics exposes http_requests_total"
  else
    fail "GET /metrics exposes http_requests_total"
  fi
  kill $PF_BE_PID >/dev/null 2>&1 || true
  kill $PF_PID >/dev/null 2>&1 || true
fi

if [[ "$LAB" == "2" || "$LAB" == "all" ]]; then
  echo "=== LAB 2 (Q2) VERIFICATION ==="
  check_cmd "prometheus/prometheus.yml exists and non-empty" test -s prometheus/prometheus.yml
  check_cmd "grafana/online-bookstore-monitoring.json exists and non-empty" test -s grafana/online-bookstore-monitoring.json
  check_cmd "grafana/alert-rules.yaml exists and non-empty" test -s grafana/alert-rules.yaml
  check_cmd "monitoring namespace exists" kubectl get ns monitoring

  for dep in prometheus kube-state-metrics grafana; do
    check_cmd "Monitoring deployment $dep is Available" kubectl wait --for=condition=Available "deployment/$dep" -n monitoring --timeout=60s
  done

  echo "--- Monitoring Pods ---"
  kubectl get pods,svc -n monitoring -o wide

  kubectl port-forward -n monitoring svc/prometheus 19090:9090 >/tmp/pf-prom.log 2>&1 &
  PF_PROM=$!
  kubectl port-forward -n monitoring svc/grafana 13001:3000 >/tmp/pf-graf.log 2>&1 &
  PF_GRAF=$!
  trap 'kill $PF_PROM $PF_GRAF >/dev/null 2>&1 || true' EXIT
  sleep 3

  TARGETS_JSON=$(curl -fsS http://127.0.0.1:19090/api/v1/targets || true)
  for job in bookstore-backend kube-state-metrics kubernetes-cadvisor; do
    if echo "$TARGETS_JSON" | jq -e --arg j "$job" '.data.activeTargets[] | select(.labels.job == $j and .health == "up")' >/dev/null 2>&1; then
      pass "Prometheus target $job is UP"
    else
      fail "Prometheus target $job is UP"
    fi
  done

  Q1_OUT=$(curl -fsSG --data-urlencode 'query=sum(rate(http_requests_total[5m]))' http://127.0.0.1:19090/api/v1/query || true)
  if echo "$Q1_OUT" | jq -e '.status == "success" and (.data.result | length) > 0' >/dev/null 2>&1; then
    pass "PromQL Query 1 (http_requests_total rate) returned data"
    echo "Q1 Result: $(echo "$Q1_OUT" | jq -c '.data.result')"
  else
    fail "PromQL Query 1 (http_requests_total rate) returned data"
  fi

  Q2_OUT=$(curl -fsSG --data-urlencode 'query=sum by (status_code) (http_requests_total)' http://127.0.0.1:19090/api/v1/query || true)
  if echo "$Q2_OUT" | jq -e '.status == "success" and (.data.result | length) > 0' >/dev/null 2>&1; then
    pass "PromQL Query 2 (http_requests_total by status_code) returned data"
    echo "Q2 Result: $(echo "$Q2_OUT" | jq -c '.data.result')"
  else
    fail "PromQL Query 2 (http_requests_total by status_code) returned data"
  fi

  Q3_OUT=$(curl -fsSG --data-urlencode 'query=sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))' http://127.0.0.1:19090/api/v1/query || true)
  if echo "$Q3_OUT" | jq -e '.status == "success" and (.data.result | length) > 0' >/dev/null 2>&1; then
    pass "PromQL Query 3 (bookstore container CPU) returned data"
    echo "Q3 Result: $(echo "$Q3_OUT" | jq -c '.data.result')"
  else
    fail "PromQL Query 3 (bookstore container CPU) returned data"
  fi

  if curl -fsS http://127.0.0.1:13001/api/health | jq -e '.database == "ok"' >/dev/null 2>&1; then
    pass "Grafana /api/health is ok"
  else
    fail "Grafana /api/health is ok"
  fi

  if curl -fsS -u admin:admin http://127.0.0.1:13001/api/datasources | jq -e '.[] | select(.uid == "prometheus")' >/dev/null 2>&1; then
    pass "Grafana Prometheus datasource provisioned"
  else
    fail "Grafana Prometheus datasource provisioned"
  fi

  if curl -fsS -u admin:admin http://127.0.0.1:13001/api/dashboards/uid/online-bookstore-monitoring | jq -e '.dashboard.title == "Online Bookstore Monitoring"' >/dev/null 2>&1; then
    pass "Grafana dashboard 'Online Bookstore Monitoring' provisioned"
  else
    fail "Grafana dashboard 'Online Bookstore Monitoring' provisioned"
  fi

  ALERT_JSON=$(curl -fsS -u admin:admin http://127.0.0.1:13001/api/v1/provisioning/alert-rules || true)
  if echo "$ALERT_JSON" | jq -e '.[] | select(.uid == "bookstore-high-5xx-rate")' >/dev/null 2>&1; then
    pass "Grafana alert rule 'High HTTP 5xx Error Rate (> 5%)' provisioned"
  else
    fail "Grafana alert rule 'High HTTP 5xx Error Rate (> 5%)' provisioned"
  fi

  kill $PF_PROM $PF_GRAF >/dev/null 2>&1 || true
fi

echo ""
echo "=== SUMMARY: Passed=$PASS Failed=$FAIL Skipped=$SKIP ==="
if [[ "$FAIL" -gt 0 ]]; then
  exit 1
fi
if [[ "$STRICT" == "--strict" && "$SKIP" -gt 0 ]]; then
  echo "Strict mode failed due to skipped checks"
  exit 1
fi

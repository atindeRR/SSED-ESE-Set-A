#!/usr/bin/env bash
set -euo pipefail

MODE="${1:-all}"
FAILURES=0

check_url() {
  local label="$1"
  local url="$2"
  local method="${3:-GET}"
  local body="${4:-}"

  if [[ "$method" == "POST" ]]; then
    resp=$(curl -fsS -X POST -H "Content-Type: application/json" -d "$body" "$url" || true)
  else
    resp=$(curl -fsS "$url" || true)
  fi

  if [[ -n "$resp" ]]; then
    echo "[PASS] $label ($url)"
  else
    echo "[FAIL] $label ($url)"
    FAILURES=$((FAILURES + 1))
  fi
}

verify_compose() {
  echo "=== Verifying Docker Compose Stack ==="
  docker compose ps
  local fe_port="${FRONTEND_PORT:-8081}"
  local be_port="${BACKEND_PORT:-3001}"
  check_url "Frontend root" "http://127.0.0.1:${fe_port}/"
  check_url "Backend health (direct)" "http://127.0.0.1:${be_port}/health"
  check_url "Books catalogue (via Nginx proxy)" "http://127.0.0.1:${fe_port}/api/books"
  check_url "Demo order (via Nginx proxy)" "http://127.0.0.1:${fe_port}/api/orders" "POST" '{"bookIds":[1]}'
  check_url "Prometheus metrics (via Nginx proxy)" "http://127.0.0.1:${fe_port}/metrics"
}

verify_k8s() {
  echo "=== Verifying Kubernetes Bookstore & Monitoring ==="
  kubectl get pods,svc,pvc,ingress,hpa -n bookstore
  kubectl get pods,svc -n monitoring

  local fe_url="${K8S_FRONTEND_URL:-http://127.0.0.1:30080}"
  local prom_url="${K8S_PROMETHEUS_URL:-http://127.0.0.1:30090}"
  local graf_url="${K8S_GRAFANA_URL:-http://127.0.0.1:30300}"

  check_url "K8s Frontend root" "${fe_url}/"
  check_url "K8s Books catalogue" "${fe_url}/api/books"
  check_url "K8s Demo order" "${fe_url}/api/orders" "POST" '{"bookIds":[1]}'
  check_url "K8s Backend metrics" "${fe_url}/metrics"
  check_url "K8s Prometheus ready" "${prom_url}/-/ready"
  check_url "K8s Grafana health" "${graf_url}/api/health"
}

case "$MODE" in
  compose) verify_compose ;;
  k8s) verify_k8s ;;
  all)
    verify_compose
    if kubectl cluster-info >/dev/null 2>&1; then
      verify_k8s
    else
      echo "[SKIP] Kubernetes cluster not active"
    fi
    ;;
  *)
    echo "Usage: $0 [compose|k8s|all]"
    exit 2
    ;;
esac

if [[ "$FAILURES" -gt 0 ]]; then
  echo "Verification completed with ${FAILURES} failure(s)."
  exit 1
fi
echo "All checked endpoints passed."

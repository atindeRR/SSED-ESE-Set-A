#!/usr/bin/env bash
set -u

REPORT_DIR="submission/reports"
REPORT_TXT="${REPORT_DIR}/verification-report.txt"
REPORT_JSON="${REPORT_DIR}/verification-report.json"
mkdir -p "${REPORT_DIR}"

FRONTEND_URL="${FRONTEND_URL:-http://localhost:8088}"
PROMETHEUS_URL="${PROMETHEUS_URL:-http://localhost:9091}"
GRAFANA_URL="${GRAFANA_URL:-http://localhost:3001}"
GRAFANA_USER="${GRAFANA_USER:-admin}"
GRAFANA_PASS="${GRAFANA_PASS:-admin}"

PASS_COUNT=0
FAIL_COUNT=0
SKIP_COUNT=0

: > "${REPORT_TXT}"
JSON_ITEMS=""

log_line() {
  echo "$1" | tee -a "${REPORT_TXT}"
}

record_result() {
  local id="$1"
  local name="$2"
  local status="$3"
  local detail="$4"

  case "${status}" in
    PASSED) PASS_COUNT=$((PASS_COUNT + 1)) ;;
    FAILED) FAIL_COUNT=$((FAIL_COUNT + 1)) ;;
    SKIPPED|NOT\ ATTEMPTED) SKIP_COUNT=$((SKIP_COUNT + 1)) ;;
  esac

  log_line "[${status}] ${id} - ${name}: ${detail}"

  local esc_detail
  esc_detail=$(printf '%s' "${detail}" | sed 's/\\/\\\\/g; s/"/\\"/g' | tr '\n' ' ')
  local item="{\"id\":\"${id}\",\"name\":\"${name}\",\"status\":\"${status}\",\"detail\":\"${esc_detail}\"}"
  if [ -z "${JSON_ITEMS}" ]; then
    JSON_ITEMS="${item}"
  else
    JSON_ITEMS="${JSON_ITEMS},${item}"
  fi
}

log_line "======================================================================"
log_line "SSED End-Semester Examination (Set A) - Verification Report"
log_line "Timestamp: $(date -u '+%Y-%m-%dT%H:%M:%SZ')"
log_line "======================================================================"

# 1. Required project files exist
MISSING_FILES=""
for f in \
  backend/Dockerfile backend/package.json backend/src/server.js \
  frontend/Dockerfile frontend/nginx.conf frontend/package.json frontend/src/main.jsx \
  docker-compose.yml prometheus/prometheus.yml \
  k8s/00-namespace.yaml k8s/01-configmap.yaml k8s/02-secret.yaml \
  k8s/03-database-pvc.yaml k8s/04-database.yaml k8s/05-backend.yaml \
  k8s/06-frontend.yaml k8s/07-ingress.yaml k8s/08-hpa.yaml \
  grafana/online-bookstore-dashboard.json \
  grafana/provisioning/datasources/prometheus.yml \
  grafana/provisioning/alerting/high-5xx-alert.yml; do
  if [ ! -s "$f" ]; then
    MISSING_FILES="${MISSING_FILES} $f"
  fi
done
if [ -z "${MISSING_FILES}" ]; then
  record_result "CHK-01" "Required project files exist" "PASSED" "All required files present and non-empty"
else
  record_result "CHK-01" "Required project files exist" "FAILED" "Missing or empty:${MISSING_FILES}"
fi

# 2. Dockerfiles valid
if grep -q "FROM " backend/Dockerfile && grep -q "FROM " frontend/Dockerfile && grep -q "AS runtime" frontend/Dockerfile; then
  record_result "CHK-02" "Dockerfiles valid" "PASSED" "Backend and multi-stage frontend Dockerfiles validated"
else
  record_result "CHK-02" "Dockerfiles valid" "FAILED" "Dockerfile directives missing"
fi

# 3. Docker images exist locally
if command -v docker >/dev/null 2>&1; then
  if docker image inspect nehaydv06/bookstore-backend:1.0.0 >/dev/null 2>&1 && docker image inspect nehaydv06/bookstore-frontend:1.0.0 >/dev/null 2>&1; then
    record_result "CHK-03" "Docker images built" "PASSED" "nehaydv06/bookstore-backend:1.0.0 and nehaydv06/bookstore-frontend:1.0.0 exist"
  else
    record_result "CHK-03" "Docker images built" "FAILED" "Required bookstore images not found locally"
  fi
else
  record_result "CHK-03" "Docker images built" "SKIPPED" "docker CLI unavailable in current shell"
fi

# 4. Kubernetes YAML syntax valid
if command -v kubectl >/dev/null 2>&1; then
  if kubectl apply --dry-run=client -f k8s/ >/dev/null 2>&1; then
    record_result "CHK-04" "Kubernetes YAML syntax" "PASSED" "kubectl dry-run=client succeeded for k8s/"
  else
    record_result "CHK-04" "Kubernetes YAML syntax" "FAILED" "kubectl dry-run=client failed"
  fi
else
  record_result "CHK-04" "Kubernetes YAML syntax" "SKIPPED" "kubectl unavailable"
fi

# 5-8. Cluster state checks
if command -v kubectl >/dev/null 2>&1 && kubectl get ns bookstore >/dev/null 2>&1; then
  record_result "CHK-05" "Bookstore namespace exists" "PASSED" "Namespace bookstore is Active"

  NOT_READY=$(kubectl get pods -n bookstore --no-headers 2>/dev/null | awk '{split($2,a,"/"); if (a[1] != a[2] || $3 != "Running") print $1}')
  POD_COUNT=$(kubectl get pods -n bookstore --no-headers 2>/dev/null | wc -l | tr -d ' ')
  if [ "${POD_COUNT}" -ge 3 ] && [ -z "${NOT_READY}" ]; then
    record_result "CHK-06" "Bookstore Pods Running and Ready" "PASSED" "${POD_COUNT} pods running and ready in bookstore"
  else
    record_result "CHK-06" "Bookstore Pods Running and Ready" "FAILED" "Pods=${POD_COUNT}, NotReady=${NOT_READY}"
  fi

  SVCS=$(kubectl get svc -n bookstore -o jsonpath='{.items[*].metadata.name}' 2>/dev/null)
  if echo "${SVCS}" | grep -q "db" && echo "${SVCS}" | grep -q "backend" && echo "${SVCS}" | grep -q "frontend"; then
    record_result "CHK-07" "Kubernetes Services exist" "PASSED" "Services: ${SVCS}"
  else
    record_result "CHK-07" "Kubernetes Services exist" "FAILED" "Found services: ${SVCS}"
  fi

  PVC_PHASE=$(kubectl get pvc postgres-pvc -n bookstore -o jsonpath='{.status.phase}' 2>/dev/null)
  if [ "${PVC_PHASE}" = "Bound" ]; then
    record_result "CHK-08" "PostgreSQL PVC Bound" "PASSED" "postgres-pvc phase=${PVC_PHASE}"
  else
    record_result "CHK-08" "PostgreSQL PVC Bound" "FAILED" "postgres-pvc phase=${PVC_PHASE}"
  fi
else
  record_result "CHK-05" "Bookstore namespace exists" "FAILED" "Cluster unreachable or namespace bookstore missing"
  record_result "CHK-06" "Bookstore Pods Running and Ready" "NOT ATTEMPTED" "Cluster/namespace unavailable"
  record_result "CHK-07" "Kubernetes Services exist" "NOT ATTEMPTED" "Cluster/namespace unavailable"
  record_result "CHK-08" "PostgreSQL PVC Bound" "NOT ATTEMPTED" "Cluster/namespace unavailable"
fi

# 9-12. Application HTTP checks
HEALTH_RESP=$(curl -sS -w "\n%{http_code}" "${FRONTEND_URL}/health" 2>/dev/null || true)
HEALTH_CODE=$(printf '%s' "${HEALTH_RESP}" | tail -n1)
HEALTH_BODY=$(printf '%s' "${HEALTH_RESP}" | sed '$d')
if [ "${HEALTH_CODE}" = "200" ] && echo "${HEALTH_BODY}" | grep -q '"status":"ok"'; then
  record_result "CHK-09" "Backend /health returns 200" "PASSED" "${HEALTH_BODY}"
else
  record_result "CHK-09" "Backend /health returns 200" "FAILED" "HTTP ${HEALTH_CODE} body=${HEALTH_BODY}"
fi

BOOKS_RESP=$(curl -sS -w "\n%{http_code}" "${FRONTEND_URL}/api/books" 2>/dev/null || true)
BOOKS_CODE=$(printf '%s' "${BOOKS_RESP}" | tail -n1)
BOOKS_BODY=$(printf '%s' "${BOOKS_RESP}" | sed '$d')
if [ "${BOOKS_CODE}" = "200" ] && echo "${BOOKS_BODY}" | jq -e 'length > 0' >/dev/null 2>&1; then
  BOOK_COUNT=$(echo "${BOOKS_BODY}" | jq 'length')
  record_result "CHK-10" "/api/books returns valid JSON" "PASSED" "HTTP 200 with ${BOOK_COUNT} book(s)"
else
  record_result "CHK-10" "/api/books returns valid JSON" "FAILED" "HTTP ${BOOKS_CODE}"
fi

ORDER_RESP=$(curl -sS -w "\n%{http_code}" -X POST -H "Content-Type: application/json" -d '{"bookIds":[1]}' "${FRONTEND_URL}/api/orders" 2>/dev/null || true)
ORDER_CODE=$(printf '%s' "${ORDER_RESP}" | tail -n1)
ORDER_BODY=$(printf '%s' "${ORDER_RESP}" | sed '$d')
if [ "${ORDER_CODE}" = "201" ] && echo "${ORDER_BODY}" | jq -e '.orderId != null' >/dev/null 2>&1; then
  ORDER_ID=$(echo "${ORDER_BODY}" | jq -r '.orderId')
  record_result "CHK-11" "/api/orders returns HTTP 201" "PASSED" "HTTP 201 orderId=${ORDER_ID}"
else
  record_result "CHK-11" "/api/orders returns HTTP 201" "FAILED" "HTTP ${ORDER_CODE} body=${ORDER_BODY}"
fi

METRICS_BODY=$(curl -sS "${FRONTEND_URL}/metrics" 2>/dev/null || true)
if echo "${METRICS_BODY}" | grep -q "http_requests_total" && echo "${METRICS_BODY}" | grep -q "process_cpu_"; then
  record_result "CHK-12" "/metrics returns Prometheus metrics" "PASSED" "Contains http_requests_total and process_cpu_* metrics"
else
  record_result "CHK-12" "/metrics returns Prometheus metrics" "FAILED" "Expected metrics missing from /metrics"
fi

# 13-14. Prometheus checks
TARGETS_JSON=$(curl -sS "${PROMETHEUS_URL}/api/v1/targets" 2>/dev/null || true)
UP_TARGETS=$(echo "${TARGETS_JSON}" | jq -r '[.data.activeTargets[] | select(.labels.job=="bookstore-backend" and .health=="up")] | length' 2>/dev/null || echo 0)
if [ "${UP_TARGETS}" -ge 1 ]; then
  record_result "CHK-13" "Prometheus bookstore-backend target UP" "PASSED" "${UP_TARGETS} active UP target(s)"
else
  record_result "CHK-13" "Prometheus bookstore-backend target UP" "FAILED" "UP targets=${UP_TARGETS}"
fi

Q1=$(curl -sS --get --data-urlencode 'query=sum(rate(http_requests_total[5m]))' "${PROMETHEUS_URL}/api/v1/query" 2>/dev/null | jq -r '.status' 2>/dev/null || echo "error")
Q2=$(curl -sS --get --data-urlencode 'query=sum by (status_code) (http_requests_total)' "${PROMETHEUS_URL}/api/v1/query" 2>/dev/null | jq -r '.status' 2>/dev/null || echo "error")
Q3=$(curl -sS --get --data-urlencode 'query=sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))' "${PROMETHEUS_URL}/api/v1/query" 2>/dev/null | jq -r '.data.result | length' 2>/dev/null || echo "0")
if [ "${Q1}" = "success" ] && [ "${Q2}" = "success" ] && [ "${Q3}" -ge 1 ]; then
  record_result "CHK-14" "PromQL queries return valid responses" "PASSED" "Query1=${Q1}, Query2=${Q2}, Query3_series=${Q3}"
else
  record_result "CHK-14" "PromQL queries return valid responses" "FAILED" "Query1=${Q1}, Query2=${Q2}, Query3_series=${Q3}"
fi

# 15-16. Grafana dashboard & alerting checks
if jq -e '.title == "Online Bookstore Monitoring" and (.panels | length >= 4)' grafana/online-bookstore-dashboard.json >/dev/null 2>&1; then
  record_result "CHK-15" "Grafana dashboard JSON valid" "PASSED" "Title='Online Bookstore Monitoring', >=4 panels"
else
  record_result "CHK-15" "Grafana dashboard JSON valid" "FAILED" "Dashboard JSON invalid or missing panels"
fi

ALERT_RULES_JSON=$(curl -sS -u "${GRAFANA_USER}:${GRAFANA_PASS}" "${GRAFANA_URL}/api/v1/provisioning/alert-rules" 2>/dev/null || true)
if echo "${ALERT_RULES_JSON}" | jq -e 'map(select(.title == "OnlineBookstoreHighHTTP5xxRate")) | length >= 1' >/dev/null 2>&1; then
  record_result "CHK-16" "Grafana alert configuration active" "PASSED" "OnlineBookstoreHighHTTP5xxRate provisioned in Grafana"
else
  record_result "CHK-16" "Grafana alert configuration active" "FAILED" "Alert rule not found via Grafana API"
fi

log_line "======================================================================"
log_line "Summary: PASSED=${PASS_COUNT} FAILED=${FAIL_COUNT} SKIPPED=${SKIP_COUNT}"
log_line "======================================================================"

printf '{"timestamp":"%s","summary":{"passed":%d,"failed":%d,"skipped":%d},"checks":[%s]}\n' \
  "$(date -u '+%Y-%m-%dT%H:%M:%SZ')" "${PASS_COUNT}" "${FAIL_COUNT}" "${SKIP_COUNT}" "${JSON_ITEMS}" \
  | jq '.' > "${REPORT_JSON}" 2>/dev/null || true

[ "${FAIL_COUNT}" -eq 0 ]

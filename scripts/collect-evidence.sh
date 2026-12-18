#!/usr/bin/env bash
# Writes command-line evidence for Q1 and Q2 into docs/evidence/ and exports the
# Grafana dashboard and alert rule. Run from the repository root with the stack up.
set -uo pipefail
cd "$(dirname "$0")/.."
APP=${APP_URL:-http://localhost:30080}
PROM=${PROM_URL:-http://localhost:30090}
GRAFANA=${GRAFANA_URL:-http://localhost:30300}
E=docs/evidence
mkdir -p "$E"

{
  echo "\$ kubectl get pods -n bookstore -o wide"; kubectl get pods -n bookstore -o wide
  echo; echo "\$ kubectl get svc -n bookstore"; kubectl get svc -n bookstore
  echo; echo "\$ kubectl get pvc -n bookstore"; kubectl get pvc -n bookstore
  echo; echo "\$ kubectl get deploy,configmap,secret,ingress,hpa -n bookstore"
  kubectl get deploy,configmap,secret,ingress,hpa -n bookstore
  echo; echo "\$ kubectl top pods -n bookstore"; kubectl top pods -n bookstore
} > "$E/q1-kubectl.txt" 2>&1

{
  echo "\$ curl $APP/health"; curl -s "$APP/health"; echo
  echo; echo "\$ curl $APP/api/books"; curl -s "$APP/api/books" | jq .
  echo; echo "\$ curl -X POST $APP/api/orders -d '{\"bookIds\":[1]}'"
  curl -s -X POST -H 'Content-Type: application/json' -d '{"bookIds":[1]}' -w '\nHTTP %{http_code}\n' "$APP/api/orders"
  echo; echo "# backend reaches PostgreSQL through Service DNS:"
  kubectl -n bookstore get configmap bookstore-config -o jsonpath='{.data.DB_HOST}'; echo
  kubectl -n bookstore exec deploy/backend -- getent hosts postgres.bookstore.svc.cluster.local
} > "$E/q1-app-tests.txt" 2>&1

{
  echo "\$ curl $APP/metrics (excerpt)"
  curl -s "$APP/metrics" | grep -E '^# (HELP|TYPE) http_requests_total|^http_requests_total|^process_cpu_seconds_total|^process_resident_memory_bytes|^nodejs_heap_size_used_bytes'
  echo; echo "# Prometheus targets"
  curl -s "$PROM/api/v1/targets" | jq -r '.data.activeTargets[] | "\(.labels.job)\t\(.labels.pod // .labels.node // .labels.instance)\t\(.health)\t\(.scrapeUrl)"'
  for q in 'sum(rate(http_requests_total[5m]))' \
           'sum by (status_code) (http_requests_total)' \
           'sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))'; do
    echo; echo "# PromQL: $q"
    curl -s --get "$PROM/api/v1/query" --data-urlencode "query=$q" | jq -c '.data.result[] | {metric, value: .value[1]}'
  done
} > "$E/q2-prometheus.txt" 2>&1

# Grafana exports (deliverables)
curl -s -u admin:admin "$GRAFANA/api/dashboards/uid/online-bookstore" | jq '.dashboard | del(.id)' \
  > monitoring/grafana/exports/online-bookstore-monitoring.dashboard-export.json
curl -s -u admin:admin "$GRAFANA/api/v1/provisioning/alert-rules/export?format=yaml" \
  > monitoring/grafana/exports/alert-rules-export.yaml
curl -s -u admin:admin "$GRAFANA/api/prometheus/grafana/api/v1/rules" \
  | jq -r '.data.groups[].rules[] | "\(.name): state=\(.state) health=\(.health) lastEvaluation=\(.lastEvaluation)"' \
  > "$E/q2-alert-status.txt"

ls -l "$E" monitoring/grafana/exports

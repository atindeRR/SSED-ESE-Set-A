#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

context=${KUBE_CONTEXT:-minikube}
app=${APP_URL:-http://127.0.0.1:8080}
prom=${PROM_URL:-http://127.0.0.1:9090}
grafana=${GRAFANA_URL:-http://127.0.0.1:3001}
k() { kubectl --context "$context" "$@"; }

printf 'Set A verification at %s UTC\n' "$(date -u +'%Y-%m-%d %H:%M:%S')"
k -n bookstore get pods,deployments,services,pvc
k -n bookstore get ingress
k -n bookstore get configmap bookstore-config -o yaml
k -n bookstore describe secret bookstore-db
for deployment in postgres backend frontend; do
  k -n bookstore rollout status "deployment/$deployment" --timeout=30s
done
[[ $(k -n bookstore get pvc postgres-data -o jsonpath='{.status.phase}') == Bound ]]
k -n bookstore get service backend postgres frontend -o json | jq -e '
  [.items[] | {name:.metadata.name, type:.spec.type}]
  | select(sort_by(.name) == [{name:"backend",type:"ClusterIP"},
    {name:"frontend",type:"NodePort"},{name:"postgres",type:"ClusterIP"}])'
k -n bookstore get deployment backend frontend -o json | jq -e '
  [.items[] | .metadata.name as $name | .spec.template.spec.containers[0]
    | {name:$name, resources, readiness:.readinessProbe.httpGet.path,
       liveness:.livenessProbe.httpGet.path}]
  | select(all(.[]; .resources.requests.cpu and .resources.requests.memory
    and .resources.limits.cpu and .resources.limits.memory))
  | select(any(.[]; .name == "backend" and .readiness == "/health" and .liveness == "/health"))'
k -n bookstore-monitoring get pods,deployments,services

printf '\nCatalogue and order through %s\n' "$app"
page=$(curl -fsS --max-time 10 "$app/")
[[ $page == *'<div id="root">'* ]]
catalogue=$(curl -fsS --max-time 10 "$app/api/books")
jq -e . <<<"$catalogue"
book_id=$(jq -er '.[0].id | numbers' <<<"$catalogue")
order=$(curl -fsS --max-time 10 -w '\n%{http_code}' -H 'Content-Type: application/json' \
  -d "$(jq -nc --argjson id "$book_id" '{bookIds:[$id]}')" "$app/api/orders")
printf 'HTTP %s\n' "${order##*$'\n'}"
[[ ${order##*$'\n'} == 201 ]]
jq -e --argjson id "$book_id" 'select(.bookIds == [$id] and (.orderId | startswith("ORD-")))' <<<"${order%$'\n'*}"

printf '\nBackend health and metrics from the backend Pod\n'
k -n bookstore exec deployment/backend -c backend -- node --input-type=module -e '
const health = await fetch("http://127.0.0.1:3000/health");
const metrics = await fetch("http://127.0.0.1:3000/metrics");
if (!health.ok || !metrics.ok) process.exit(1);
console.log(await health.text());
const samples = (await metrics.text()).split("\n").filter(line => /^(http_requests_total|process_cpu_seconds_total|process_resident_memory_bytes)/.test(line));
if (!samples.some(line => /^http_requests_total\{/.test(line))) process.exit(1);
console.log(samples.join("\n"));'

printf '\nPrometheus targets\n'
curl -fsS --max-time 10 "$prom/api/v1/targets" | jq -e '
  [.data.activeTargets[] | {job:.labels.job, url:.scrapeUrl, health, lastError}]
  | select(length >= 3 and all(.[]; .health == "up"))'

query() {
  printf '\n%s\n' "$1"
  curl -fsS --max-time 10 --get --data-urlencode "query=$1" "$prom/api/v1/query" \
    | jq -e 'select(.status == "success" and (.data.result | length) > 0).data.result'
}
query 'sum(rate(http_requests_total[5m]))'
query 'sum by (status_code) (http_requests_total)'
query 'sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))'
query 'sum(rate(container_cpu_usage_seconds_total{namespace="bookstore",container="backend"}[5m]))'
query 'sum(kube_pod_status_ready{namespace="bookstore",condition="true"} and on (namespace,pod) kube_pod_labels{namespace="bookstore",label_app="backend"})'

printf '\nGrafana data source, dashboard and alert\n'
curl -fsS --max-time 10 "$grafana/api/health" | jq -e 'select(.database == "ok")'
bash scripts/grafana-api.sh /api/datasources/uid/bookstore-prometheus/health |
  jq -e 'select(.status == "OK")'
bash scripts/grafana-api.sh /api/dashboards/uid/bookstore-monitoring | jq -e '
  .dashboard | select(.title == "Online Bookstore Monitoring" and (.panels | length) == 4)
  | {title,uid,panels:[.panels[].title]}'
bash scripts/grafana-api.sh /api/v1/provisioning/alert-rules/bookstore-http-5xx | jq -e '
  select(.title == "Bookstore High HTTP 5xx Error Rate" and (.for == "2m" or .for == "2m0s")
    and .data[1].model.conditions[0].evaluator == {params:[5],type:"gt"})
  | {title,uid,ruleGroup,condition,for,noDataState,data}'
bash scripts/grafana-api.sh /api/prometheus/grafana/api/v1/rules | jq -e '
  .data.groups[] | select(.name == "Bookstore HTTP" and .interval == 30)
  | {name,interval,rules:[.rules[] | {name,state,health,lastEvaluation,alerts}]}'
printf '\nAll deployment and monitoring checks passed.\n'

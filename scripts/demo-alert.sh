#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
context=${KUBE_CONTEXT:-minikube}
k() { kubectl --context "$context" -n bookstore "$@"; }
worker=

cleanup() {
  local status=$?
  trap - EXIT
  if [[ -n $worker ]]; then kill "$worker" 2>/dev/null || true; fi
  k set env deployment/backend -c backend ENABLE_ALERT_DEMO- || status=1
  k rollout status deployment/backend --timeout=180s || status=1
  exit "$status"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

k set env deployment/backend -c backend ENABLE_ALERT_DEMO=true
k rollout status deployment/backend --timeout=180s
k exec deployment/backend -c backend -- node --input-type=module -e '
const end = Date.now() + 300_000;
while (Date.now() < end) {
  const response = await fetch("http://127.0.0.1:3000/_alert-demo");
  if (response.status !== 503) throw new Error(`Expected 503, got ${response.status}`);
  await response.arrayBuffer();
  await new Promise(resolve => setTimeout(resolve, 500));
}' &
worker=$!

for ((attempt=1; attempt<=20; attempt++)); do
  kill -0 "$worker"
  result=$(bash scripts/grafana-api.sh /api/prometheus/grafana/api/v1/rules | jq -ce '
    .data.groups[].rules[] | select(.name == "Bookstore High HTTP 5xx Error Rate")
    | {name,state,health,lastEvaluation,alerts}')
  printf '%s %s\n' "$(date -u +'%Y-%m-%dT%H:%M:%SZ')" "$result"
  if jq -e '.state == "firing" and .health == "ok"' <<<"$result" >/dev/null; then
    # A short, optional hold leaves the firing state visible for a screenshot.
    sleep "${ALERT_SCREENSHOT_HOLD:-15}"
    exit 0
  fi
  sleep 15
done
printf 'Grafana did not report firing during the demonstration.\n' >&2
exit 1

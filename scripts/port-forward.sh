#!/usr/bin/env bash
set -euo pipefail
context=${KUBE_CONTEXT:-minikube}
pids=()
trap 'if ((${#pids[@]})); then kill "${pids[@]}" 2>/dev/null || true; fi' EXIT
trap 'exit 0' INT TERM

forward() {
  kubectl --context "$context" -n "$1" port-forward --address 127.0.0.1 "service/$2" "$3" &
  pids+=("$!")
}

forward bookstore frontend "${APP_PORT:-8080}:80"
forward bookstore-monitoring prometheus "${PROM_PORT:-9090}:9090"
forward bookstore-monitoring grafana "${GRAFANA_PORT:-3001}:3000"
wait -n "${pids[@]}"

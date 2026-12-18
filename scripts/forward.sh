#!/usr/bin/env bash
set -euo pipefail
pids=()
trap 'kill "${pids[@]}" 2>/dev/null || true' EXIT
for pair in frontend:18080:80 prometheus:19090:9090 grafana:13000:3000; do
  kubectl --context minikube -n bookstore port-forward "svc/${pair%%:*}" "${pair#*:}" &
  pids+=($!)
done
wait -n

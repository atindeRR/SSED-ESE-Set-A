#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
k() { kubectl -n bookstore-monitoring "$@"; }
k get svc prometheus >/dev/null
if [[ -z $(k get secret grafana-admin --ignore-not-found -o name) ]]; then
  openssl rand -hex 32 | tr -d '\n' | k create secret generic grafana-admin --from-file=password=/dev/stdin
fi
k create configmap bookstore-grafana --from-file=dashboard.json --from-file=datasource.yaml --from-file=provider.yaml --dry-run=client -o yaml | kubectl apply -f -
kubectl apply -f resources.yaml
k rollout restart deployment/grafana
k rollout status deployment/grafana --timeout=120s

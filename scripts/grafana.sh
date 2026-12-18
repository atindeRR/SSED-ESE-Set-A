#!/usr/bin/env bash
set -euo pipefail
k() { kubectl --context minikube -n bookstore "$@"; }
if [[ -z $(k get secret grafana-admin --ignore-not-found -o name) ]]; then
  openssl rand -hex 24 | tr -d '\n' | k create secret generic grafana-admin --from-file=password=/dev/stdin
fi
k create configmap grafana-config --from-file=grafana/source.yaml --from-file=grafana/provider.yaml --from-file=grafana/alert.json --from-file=grafana/plugins.yaml --dry-run=client -o yaml | k apply -f -
k create configmap dashboard --from-file=grafana/dashboard.json --dry-run=client -o yaml | k apply -f -
k apply -f grafana/deployment.yaml
k rollout restart deploy/grafana
k rollout status deploy/grafana --timeout=150s

#!/usr/bin/env bash
set -euo pipefail
k() { kubectl --context minikube -n bookstore "$@"; }
k create configmap prometheus-config --from-file=prometheus/prometheus.yml --dry-run=client -o yaml | k apply -f -
k apply -f prometheus/deployment.yaml
k rollout status deploy/prometheus --timeout=180s
k exec deploy/prometheus -- promtool check config /etc/prometheus/prometheus.yml
k exec deploy/prometheus -- kill -HUP 1

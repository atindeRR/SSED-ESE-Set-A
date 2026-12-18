#!/usr/bin/env sh
set -eu
ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
cd "$ROOT"
kubectl apply -f k8s/
kubectl -n monitoring create configmap grafana-bookstore-dashboard \
  --from-file=grafana/online-bookstore-dashboard.json \
  --dry-run=client -o yaml | kubectl apply -f -
kubectl -n monitoring create configmap grafana-alerting \
  --from-file=grafana/provisioning/alerting/bookstore-alert.yaml \
  --dry-run=client -o yaml | kubectl apply -f -
kubectl rollout status deployment/postgres -n bookstore
kubectl rollout status deployment/backend -n bookstore
kubectl rollout status deployment/frontend -n bookstore
kubectl rollout status deployment/prometheus -n monitoring
kubectl rollout status deployment/grafana -n monitoring

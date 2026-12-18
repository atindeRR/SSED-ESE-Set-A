#!/usr/bin/env bash
# Deploys Prometheus, kube-state-metrics and Grafana into namespace "monitoring".
# Run from the repository root:  bash monitoring/deploy-monitoring.sh
set -euo pipefail

kubectl apply -f monitoring/00-namespace-rbac.yaml

# Config files live in the repo; ConfigMaps are generated from them (single source of truth)
kubectl -n monitoring create configmap prometheus-config \
  --from-file=prometheus.yml=prometheus/prometheus.yml \
  --dry-run=client -o yaml | kubectl apply -f -
kubectl -n monitoring create configmap grafana-provisioning \
  --from-file=datasource.yaml=monitoring/grafana/datasource.yaml \
  --from-file=dashboards.yaml=monitoring/grafana/dashboards.yaml \
  --dry-run=client -o yaml | kubectl apply -f -
kubectl -n monitoring create configmap grafana-dashboards \
  --from-file=online-bookstore-dashboard.json=monitoring/grafana/online-bookstore-dashboard.json \
  --dry-run=client -o yaml | kubectl apply -f -
kubectl -n monitoring create configmap grafana-alerting \
  --from-file=alert-rules.yaml=monitoring/grafana/alert-rules.yaml \
  --dry-run=client -o yaml | kubectl apply -f -

kubectl apply -f monitoring/01-prometheus.yaml -f monitoring/02-kube-state-metrics.yaml -f monitoring/03-grafana.yaml

# Pick up config changes on re-runs
kubectl -n monitoring rollout restart deploy/prometheus deploy/grafana
kubectl -n monitoring rollout status deploy/prometheus --timeout=180s
kubectl -n monitoring rollout status deploy/kube-state-metrics --timeout=180s
kubectl -n monitoring rollout status deploy/grafana --timeout=180s
kubectl -n monitoring get pods,svc

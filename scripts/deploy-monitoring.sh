#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

kubectl apply -f "${ROOT_DIR}/k8s/monitoring/00-namespace.yaml"
kubectl apply -f "${ROOT_DIR}/k8s/monitoring/01-prometheus-rbac.yaml"

kubectl create configmap prometheus-config \
  --from-file=prometheus.yml="${ROOT_DIR}/prometheus/prometheus.yml" \
  -n monitoring --dry-run=client -o yaml | kubectl apply -f -

kubectl create configmap grafana-datasources \
  --from-file=prometheus.yaml="${ROOT_DIR}/grafana/provisioning/datasources/prometheus.yaml" \
  -n monitoring --dry-run=client -o yaml | kubectl apply -f -

kubectl create configmap grafana-dashboards-provider \
  --from-file=dashboards.yaml="${ROOT_DIR}/grafana/provisioning/dashboards/dashboards.yaml" \
  -n monitoring --dry-run=client -o yaml | kubectl apply -f -

kubectl create configmap grafana-alerting \
  --from-file=bookstore-alerts.yaml="${ROOT_DIR}/grafana/provisioning/alerting/bookstore-alerts.yaml" \
  -n monitoring --dry-run=client -o yaml | kubectl apply -f -

kubectl create configmap grafana-dashboards-json \
  --from-file=online-bookstore-monitoring.json="${ROOT_DIR}/grafana/dashboards/online-bookstore-monitoring.json" \
  -n monitoring --dry-run=client -o yaml | kubectl apply -f -

kubectl apply -f "${ROOT_DIR}/k8s/monitoring/02-prometheus.yaml"
kubectl apply -f "${ROOT_DIR}/k8s/monitoring/03-kube-state-metrics.yaml"
kubectl apply -f "${ROOT_DIR}/k8s/monitoring/04-grafana.yaml"

kubectl rollout status deployment/prometheus -n monitoring --timeout=180s
kubectl rollout status deployment/kube-state-metrics -n monitoring --timeout=180s
kubectl rollout status deployment/grafana -n monitoring --timeout=180s

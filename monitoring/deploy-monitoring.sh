#!/usr/bin/env bash
# Deploy Prometheus, kube-state-metrics and Grafana for the bookstore.
# Run from anywhere: bash monitoring/deploy-monitoring.sh
set -euo pipefail

cd "$(dirname "$0")/.."

kubectl apply -f monitoring/00-namespace.yaml

# Prometheus scrape configuration (single source: prometheus/prometheus.yml)
kubectl create configmap prometheus-config -n monitoring \
  --from-file=prometheus.yml=prometheus/prometheus.yml \
  --dry-run=client -o yaml | kubectl apply -f -

# Grafana provisioning files and dashboard
kubectl create configmap grafana-datasources -n monitoring \
  --from-file=datasources.yaml=monitoring/grafana/provisioning/datasources.yaml \
  --dry-run=client -o yaml | kubectl apply -f -

kubectl create configmap grafana-dashboard-provider -n monitoring \
  --from-file=dashboards.yaml=monitoring/grafana/provisioning/dashboards.yaml \
  --dry-run=client -o yaml | kubectl apply -f -

kubectl create configmap grafana-dashboard-bookstore -n monitoring \
  --from-file=bookstore-dashboard.json=monitoring/grafana/bookstore-dashboard.json \
  --dry-run=client -o yaml | kubectl apply -f -

kubectl create configmap grafana-alerting -n monitoring \
  --from-file=contact-points.yaml=monitoring/grafana/provisioning/alerting/contact-points.yaml \
  --from-file=rules.yaml=monitoring/grafana/provisioning/alerting/rules.yaml \
  --dry-run=client -o yaml | kubectl apply -f -

kubectl apply -f monitoring/01-prometheus.yaml
kubectl apply -f monitoring/02-kube-state-metrics.yaml
kubectl apply -f monitoring/03-grafana.yaml

echo "Monitoring manifests applied. Check: kubectl get pods -n monitoring"

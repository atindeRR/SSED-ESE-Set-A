#!/usr/bin/env bash
set -euo pipefail

apply_config() {
  kubectl -n bookstore create configmap "$1" "--from-file=$2" --dry-run=client -o yaml |
    kubectl apply -f -
}

apply_config bookstore-prometheus prometheus/prometheus.yml
apply_config bookstore-grafana-datasource monitoring/datasource.yaml
apply_config bookstore-grafana-dashboards monitoring/dashboard-provider.yaml
apply_config bookstore-grafana-alerts monitoring/alerts.yaml
apply_config bookstore-grafana-dashboard monitoring/bookstore-dashboard.json
kubectl apply -f monitoring/resources.yaml

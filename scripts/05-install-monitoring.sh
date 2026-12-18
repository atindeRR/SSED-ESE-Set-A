#!/usr/bin/env bash
# Step 5: install Prometheus + Grafana + kube-state-metrics and load the bookstore dashboard.
set -euo pipefail
cd "$(dirname "$0")/.."

helm repo add prometheus-community https://prometheus-community.github.io/helm-charts >/dev/null 2>&1 || true
helm repo update

helm upgrade --install monitoring prometheus-community/kube-prometheus-stack \
  --namespace monitoring --create-namespace \
  -f monitoring/kube-prometheus-stack-values.yaml \
  --wait --timeout 15m

# Dashboard is provisioned from a ConfigMap (Grafana sidecar picks up label grafana_dashboard=1)
kubectl create configmap bookstore-dashboard -n monitoring \
  --from-file=online-bookstore-dashboard.json=grafana/online-bookstore-dashboard.json \
  --dry-run=client -o yaml | kubectl apply -f -
kubectl label configmap bookstore-dashboard -n monitoring grafana_dashboard=1 --overwrite

kubectl get pods -n monitoring
kubectl get svc -n monitoring

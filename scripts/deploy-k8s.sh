#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

echo "Applying Online Bookstore Kubernetes manifests..."
kubectl apply -f "${ROOT_DIR}/k8s/00-namespace.yaml"
kubectl apply -f "${ROOT_DIR}/k8s/01-configmap.yaml"
kubectl apply -f "${ROOT_DIR}/k8s/02-secret.yaml"
kubectl apply -f "${ROOT_DIR}/k8s/03-database-pvc.yaml"
kubectl apply -f "${ROOT_DIR}/k8s/04-database.yaml"
kubectl apply -f "${ROOT_DIR}/k8s/05-backend.yaml"
kubectl apply -f "${ROOT_DIR}/k8s/06-frontend.yaml"
kubectl apply -f "${ROOT_DIR}/k8s/07-ingress.yaml"
kubectl apply -f "${ROOT_DIR}/k8s/08-hpa.yaml"

echo "Deploying Prometheus, kube-state-metrics, and Grafana..."
kubectl apply -f "${ROOT_DIR}/k8s/monitoring/00-namespace.yaml"
kubectl apply -f "${ROOT_DIR}/k8s/monitoring/01-prometheus.yaml"
kubectl apply -f "${ROOT_DIR}/k8s/monitoring/02-kube-state-metrics.yaml"

kubectl -n monitoring create configmap grafana-datasources \
  --from-file="${ROOT_DIR}/grafana/provisioning/datasources/prometheus.yaml" \
  --dry-run=client -o yaml | kubectl apply -f -

kubectl -n monitoring create configmap grafana-dashboard-providers \
  --from-file="${ROOT_DIR}/grafana/provisioning/dashboards/dashboards.yaml" \
  --dry-run=client -o yaml | kubectl apply -f -

kubectl -n monitoring create configmap grafana-alerting \
  --from-file="${ROOT_DIR}/grafana/provisioning/alerting/high-5xx-alert.yaml" \
  --dry-run=client -o yaml | kubectl apply -f -

kubectl -n monitoring create configmap grafana-dashboards \
  --from-file="${ROOT_DIR}/grafana/dashboards/online-bookstore-monitoring.json" \
  --dry-run=client -o yaml | kubectl apply -f -

kubectl apply -f "${ROOT_DIR}/k8s/monitoring/03-grafana.yaml"

echo "Waiting for deployments in bookstore and monitoring namespaces..."
kubectl -n bookstore rollout status deployment/postgres --timeout=180s
kubectl -n bookstore rollout status deployment/backend --timeout=180s
kubectl -n bookstore rollout status deployment/frontend --timeout=180s
kubectl -n monitoring rollout status deployment/prometheus --timeout=180s
kubectl -n monitoring rollout status deployment/kube-state-metrics --timeout=180s
kubectl -n monitoring rollout status deployment/grafana --timeout=180s

echo "Deployment complete!"
kubectl get all,pvc,ingress -n bookstore
kubectl get all -n monitoring

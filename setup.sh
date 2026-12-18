#!/usr/bin/env bash
set -euo pipefail

echo "=== [1/4] Applying Bookstore Kubernetes Manifests ==="
kubectl apply -f k8s/00-namespace.yaml
kubectl apply -f k8s/01-configmap.yaml
kubectl apply -f k8s/02-secret.yaml
kubectl apply -f k8s/03-database-pvc.yaml
kubectl apply -f k8s/04-database.yaml
kubectl apply -f k8s/05-backend.yaml
kubectl apply -f k8s/06-frontend.yaml
kubectl apply -f k8s/07-ingress.yaml
kubectl apply -f k8s/08-hpa.yaml

echo "=== [2/4] Waiting for Bookstore Deployments ==="
kubectl rollout status deployment/postgres -n bookstore --timeout=180s
kubectl rollout status deployment/backend -n bookstore --timeout=180s
kubectl rollout status deployment/frontend -n bookstore --timeout=180s

if command -v helm >/dev/null 2>&1; then
  echo "=== [3/4] Installing/Upgrading Prometheus & Grafana (kube-prometheus-stack) ==="
  helm repo add prometheus-community https://prometheus-community.github.io/helm-charts >/dev/null 2>&1 || true
  helm repo update
  kubectl create namespace monitoring --dry-run=client -o yaml | kubectl apply -f -
  helm upgrade --install monitoring prometheus-community/kube-prometheus-stack \
    --namespace monitoring \
    -f monitoring/helm-values.yaml \
    --wait --timeout 5m

  echo "=== [4/4] Applying Backend ServiceMonitor ==="
  kubectl apply -f monitoring/servicemonitor.yaml
else
  echo "Helm not found; skipping Prometheus/Grafana Helm setup."
fi

echo ""
echo "Deployment complete!"
echo "  Frontend URL   : http://localhost:30080"
echo "  Prometheus URL : http://localhost:30090"
echo "  Grafana URL    : http://localhost:30300 (admin / admin)"

param(
  [string]$Profile = "bookstore-ese"
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot

kubectl config use-context $Profile

Write-Host "Deploying Online Bookstore manifests (Q1)..."
kubectl apply -f "$Root/k8s/00-namespace.yaml"
kubectl apply -f "$Root/k8s/01-configmap.yaml"
kubectl apply -f "$Root/k8s/02-secret.yaml"
kubectl apply -f "$Root/k8s/03-postgres-pvc.yaml"
kubectl apply -f "$Root/k8s/04-postgres-deployment.yaml"
kubectl apply -f "$Root/k8s/05-postgres-service.yaml"
kubectl apply -f "$Root/k8s/06-backend-deployment.yaml"
kubectl apply -f "$Root/k8s/07-backend-service.yaml"
kubectl apply -f "$Root/k8s/08-frontend-deployment.yaml"
kubectl apply -f "$Root/k8s/09-frontend-service.yaml"
kubectl apply -f "$Root/k8s/10-ingress.yaml"

Write-Host "Deploying Monitoring stack (Q2)..."
kubectl apply -f "$Root/monitoring/prometheus-k8s/00-namespace.yaml"
kubectl apply -f "$Root/monitoring/prometheus-k8s/01-prometheus-rbac.yaml"
kubectl apply -f "$Root/monitoring/prometheus-k8s/02-prometheus-config.yaml"
kubectl create configmap grafana-dashboard-bookstore `
  --from-file=online-bookstore-monitoring.json="$Root/monitoring/grafana-dashboard.json" `
  -n monitoring --dry-run=client -o yaml | kubectl apply -f -
kubectl create configmap grafana-alerting-bookstore `
  --from-file=bookstore-alert.yaml="$Root/monitoring/grafana-alert-rule.yaml" `
  -n monitoring --dry-run=client -o yaml | kubectl apply -f -
kubectl apply -f "$Root/monitoring/prometheus-k8s/03-prometheus-deployment.yaml"
kubectl apply -f "$Root/monitoring/prometheus-k8s/04-kube-state-metrics.yaml"
kubectl apply -f "$Root/monitoring/prometheus-k8s/05-grafana.yaml"

Write-Host "Waiting for deployments to become ready..."
kubectl rollout status deployment/postgres -n bookstore --timeout=120s
kubectl rollout status deployment/backend -n bookstore --timeout=120s
kubectl rollout status deployment/frontend -n bookstore --timeout=120s
kubectl rollout status deployment/prometheus -n monitoring --timeout=120s
kubectl rollout status deployment/kube-state-metrics -n monitoring --timeout=120s
kubectl rollout status deployment/grafana -n monitoring --timeout=120s

$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent $PSScriptRoot

Write-Host "=== Deploying Online Bookstore (Q1) ==="
kubectl apply -f "$RepoRoot/k8s/00-namespace.yaml"
kubectl apply -f "$RepoRoot/k8s/01-configmap.yaml"
kubectl apply -f "$RepoRoot/k8s/02-secret.yaml"
kubectl apply -f "$RepoRoot/k8s/03-database-pvc.yaml"
kubectl apply -f "$RepoRoot/k8s/04-database.yaml"
kubectl apply -f "$RepoRoot/k8s/05-backend.yaml"
kubectl apply -f "$RepoRoot/k8s/06-frontend.yaml"
kubectl apply -f "$RepoRoot/k8s/07-ingress.yaml"
kubectl apply -f "$RepoRoot/k8s/08-hpa.yaml"

Write-Host "=== Deploying Monitoring Stack (Q2) ==="
kubectl apply -f "$RepoRoot/k8s/monitoring/00-monitoring-namespace.yaml"

kubectl create configmap prometheus-config `
  --from-file=prometheus.yml="$RepoRoot/prometheus/prometheus.yml" `
  -n monitoring --dry-run=client -o yaml | kubectl apply -f -

kubectl create configmap grafana-datasources `
  --from-file=prometheus.yaml="$RepoRoot/grafana/provisioning/datasources/prometheus.yaml" `
  -n monitoring --dry-run=client -o yaml | kubectl apply -f -

kubectl create configmap grafana-dashboard-providers `
  --from-file=dashboards.yaml="$RepoRoot/grafana/provisioning/dashboards/dashboards.yaml" `
  -n monitoring --dry-run=client -o yaml | kubectl apply -f -

kubectl create configmap grafana-dashboards `
  --from-file=online-bookstore-monitoring.json="$RepoRoot/grafana/dashboards/online-bookstore-monitoring.json" `
  -n monitoring --dry-run=client -o yaml | kubectl apply -f -

kubectl create configmap grafana-alerting `
  --from-file=bookstore-alerts.yaml="$RepoRoot/grafana/provisioning/alerting/bookstore-alerts.yaml" `
  -n monitoring --dry-run=client -o yaml | kubectl apply -f -

kubectl apply -f "$RepoRoot/k8s/monitoring/01-prometheus.yaml"
kubectl apply -f "$RepoRoot/k8s/monitoring/02-kube-state-metrics.yaml"
kubectl apply -f "$RepoRoot/k8s/monitoring/03-grafana.yaml"

Write-Host "=== Waiting for Pods ==="
kubectl rollout status deployment/postgres -n bookstore --timeout=180s
kubectl rollout status deployment/backend -n bookstore --timeout=180s
kubectl rollout status deployment/frontend -n bookstore --timeout=180s
kubectl rollout status deployment/prometheus -n monitoring --timeout=180s
kubectl rollout status deployment/kube-state-metrics -n monitoring --timeout=180s
kubectl rollout status deployment/grafana -n monitoring --timeout=180s

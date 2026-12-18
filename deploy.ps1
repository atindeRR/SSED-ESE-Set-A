$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
kubectl apply -f k8s/00-namespace.yaml
kubectl apply -f k8s/01-configmap.yaml -f k8s/02-secret.yaml -f k8s/03-database-pvc.yaml -f k8s/04-database.yaml -f k8s/05-backend.yaml -f k8s/06-frontend.yaml
kubectl -n bookstore create configmap prometheus-config --from-file=prometheus/prometheus.yml --dry-run=client -o yaml | kubectl apply -f -
kubectl -n bookstore create configmap grafana-datasource --from-file=grafana/datasource.yaml --dry-run=client -o yaml | kubectl apply -f -
kubectl -n bookstore create configmap grafana-provider --from-file=grafana/provider.yaml --dry-run=client -o yaml | kubectl apply -f -
kubectl -n bookstore create configmap grafana-dashboard --from-file=grafana/dashboard.json --dry-run=client -o yaml | kubectl apply -f -
kubectl -n bookstore create configmap grafana-alert --from-file=grafana/alert.yaml --dry-run=client -o yaml | kubectl apply -f -
kubectl apply -f k8s/09-monitoring.yaml


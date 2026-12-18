# Monitoring & Alerting Guide — Online Bookstore

## 1. Deploy Monitoring Stack (`monitoring` namespace)

Create namespace and ConfigMaps directly from the repository configuration files:

```bash
kubectl apply -f k8s/monitoring/00-monitoring-ns.yaml

kubectl create configmap prometheus-config \
  --from-file=prometheus.yml=prometheus/prometheus.yml \
  -n monitoring --dry-run=client -o yaml | kubectl apply -f -

kubectl create configmap grafana-datasources \
  --from-file=prometheus.yml=grafana/provisioning/datasources/prometheus.yml \
  -n monitoring --dry-run=client -o yaml | kubectl apply -f -

kubectl create configmap grafana-dashboards-provider \
  --from-file=dashboards.yml=grafana/provisioning/dashboards/dashboards.yml \
  -n monitoring --dry-run=client -o yaml | kubectl apply -f -

kubectl create configmap grafana-alerting \
  --from-file=high-5xx-alert.yml=grafana/provisioning/alerting/high-5xx-alert.yml \
  -n monitoring --dry-run=client -o yaml | kubectl apply -f -

kubectl create configmap grafana-dashboards \
  --from-file=online-bookstore-dashboard.json=grafana/online-bookstore-dashboard.json \
  -n monitoring --dry-run=client -o yaml | kubectl apply -f -

kubectl apply -f k8s/monitoring/01-prometheus.yaml
kubectl apply -f k8s/monitoring/02-kube-state-metrics.yaml
kubectl apply -f k8s/monitoring/03-grafana.yaml
```

## 2. Access Prometheus and Grafana

```bash
kubectl port-forward -n monitoring svc/prometheus 9091:9090
kubectl port-forward -n monitoring svc/grafana 3001:3000
```

- Prometheus UI: `http://localhost:9091`
- Grafana UI: `http://localhost:3001` (default dev login: `admin` / `admin`)

## 3. Alerting Configuration (`OnlineBookstoreHighHTTP5xxRate`)

Provisioned in `grafana/provisioning/alerting/high-5xx-alert.yml`:
- **Condition:** `(sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.001) * 100 > 5` AND `sum(rate(http_requests_total[5m])) > 0.01`
- **Evaluation interval:** `30s`
- **Pending period (`for`):** `2m`
- **Severity label:** `critical`

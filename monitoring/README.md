# Monitoring, Dashboarding & Alerting Setup (Q2)

## Components Deployed (Namespace: `monitoring`)
- **Prometheus (`prom/prometheus:v2.55.1`):** Scrapes `backend.bookstore.svc.cluster.local:3000/metrics`, `kube-state-metrics`, and Kubernetes node cAdvisor (`/api/v1/nodes/<node>/proxy/metrics/cadvisor`).
- **kube-state-metrics (`v2.13.0`):** Exposes Kubernetes object readiness/availability metrics (`kube_pod_status_ready`).
- **Grafana (`grafana/grafana:11.4.0`):** Pre-provisioned with Prometheus datasource, **Online Bookstore Monitoring** dashboard (`monitoring/online-bookstore-dashboard.json`), and **High HTTP 5xx Error Rate** alert rule.

## Reproducing the Monitoring Stack
```bash
kubectl create namespace monitoring --dry-run=client -o yaml | kubectl apply -f -
kubectl create configmap grafana-dashboard-json -n monitoring \
  --from-file=online-bookstore-dashboard.json=monitoring/online-bookstore-dashboard.json \
  --dry-run=client -o yaml | kubectl apply -f -
kubectl apply -f monitoring/k8s-monitoring.yaml
```

## Accessing UIs Locally
```bash
kubectl port-forward -n bookstore svc/frontend 8080:80
kubectl port-forward -n monitoring svc/prometheus 9090:9090
kubectl port-forward -n monitoring svc/grafana 3000:3000
```
- **Bookstore App:** http://localhost:8080
- **Prometheus UI:** http://localhost:9090 (`/targets` to verify all 4 targets UP)
- **Grafana UI:** http://localhost:3000 (`admin` / `admin`)

## PromQL Queries
1. **HTTP request rate:** `sum(rate(http_requests_total[5m]))`
2. **HTTP requests grouped by status code:** `sum by (status_code) (http_requests_total)`
3. **Container CPU usage in `bookstore` namespace:** `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))`
4. **Backend Pod readiness:** `sum(kube_pod_status_ready{namespace="bookstore", pod=~"backend.*", condition="true"})`

## Alert Rule & Controlled 5xx Simulation
- **Rule:** `High HTTP 5xx Error Rate` (evaluates every `10s`, fires after `for: 2m`).
- **False-Alert Prevention:** Expression `C` checks `($A > 5) && ($B > 0.05)` where `$A` is the 5xx error percentage and `$B` is total request rate (`sum(rate(http_requests_total[5m]))`). When traffic is idle (`<= 0.05 req/s`), the alert will not false-trigger.
- **Simulate 5xx Errors (spans multiple 10s Prometheus scrapes so `rate()` increases):**
  ```bash
  for i in $(seq 1 25); do
    curl -s -o /dev/null http://localhost:8080/api/simulate-error
    curl -s -o /dev/null http://localhost:8080/api/books
    sleep 1
  done
  ```
  Wait ~2 minutes (`for: 2m`) and inspect **Grafana → Alerting → Alert rules** to observe `Pending` → `Firing`.

# Online Bookstore Monitoring, Dashboarding & Alerting (Q2)

This guide documents how to deploy and verify Prometheus, `kube-state-metrics`, and Grafana for the **Online Bookstore** Kubernetes deployment (`bookstore` namespace).

## 1. Architecture & Components

- **Application Metrics (`/metrics`):** The Node.js/Express backend uses `prom-client` (`backend/src/server.js`) to expose:
  - `http_requests_total` (`method`, `route`, `status_code` labels)
  - `http_request_duration_seconds` (`method`, `route`, `status_code` labels)
  - Node.js process and runtime metrics (`process_cpu_seconds_total`, `process_resident_memory_bytes`, `nodejs_eventloop_lag_seconds`, etc.)
- **Prometheus (`monitoring` namespace):**
  - Configuration: [`prometheus/prometheus.yml`](prometheus/prometheus.yml) and [`k8s/monitoring/02-prometheus-configmap.yaml`](k8s/monitoring/02-prometheus-configmap.yaml)
  - Scrapes:
    1. `bookstore-backend` — Kubernetes `endpoints` service discovery in the `bookstore` namespace (each backend Pod scraped individually on port `3000` `/metrics`)
    2. `kubernetes-cadvisor` — Kubelet cAdvisor `/metrics/cadvisor` for container CPU/memory metrics (`container_cpu_usage_seconds_total`)
    3. `kube-state-metrics` — Kubernetes Pod & Deployment readiness metrics
    4. `prometheus` — Self-monitoring on `localhost:9090`
- **Grafana (`monitoring` namespace):**
  - Provisioned Prometheus datasource (`uid: prometheus` -> `http://prometheus.monitoring.svc.cluster.local:9090`)
  - Dashboard JSON export: [`grafana/dashboards/online-bookstore-monitoring.json`](grafana/dashboards/online-bookstore-monitoring.json)
  - Alert rule provisioning: [`grafana/provisioning/alerting/bookstore-alerts.yaml`](grafana/provisioning/alerting/bookstore-alerts.yaml)

## 2. Backend `/metrics` Endpoint Evidence

Live output from `curl -s http://localhost:30080/metrics`:

```text
# TYPE process_cpu_seconds_total counter
process_cpu_seconds_total 12.590831999999997
# TYPE http_requests_total counter
http_requests_total{method="GET",route="/api/simulate-error",status_code="500"} 0
http_requests_total{method="GET",route="/health",status_code="200"} 482
http_requests_total{method="GET",route="/metrics",status_code="200"} 120
http_requests_total{method="GET",route="/api/books",status_code="200"} 1
http_requests_total{method="GET",route="/api/orders",status_code="200"} 2
http_requests_total{method="GET",route="/api/books",status_code="304"} 1
```

## 3. Deploy Monitoring Stack on Kubernetes

```bash
kubectl apply -f k8s/monitoring/
kubectl rollout status deployment/prometheus deployment/kube-state-metrics deployment/grafana -n monitoring
```

Access URLs (via `kind` NodePort mappings or `kubectl port-forward`):
- **Prometheus UI:** `http://localhost:30090` (`kubectl port-forward -n monitoring svc/prometheus 9090:9090`)
- **Grafana UI:** `http://localhost:30300` (`kubectl port-forward -n monitoring svc/grafana 3030:3000`) — credentials: `admin` / `admin123`

## 4. PromQL Queries & Interpretation

### Query 1 — HTTP Request Rate
```promql
sum(rate(http_requests_total[5m]))
```
- **Interpretation:** Computes the total HTTP requests per second across all backend Pods averaged over a 5-minute sliding window. Observed live value during load testing: `~0.75–0.91 req/s`.

### Query 2 — HTTP Requests Grouped by Status Code
```promql
sum by (status_code) (http_requests_total)
```
- **Interpretation:** Aggregates cumulative HTTP request counts grouped by HTTP response status code (`200`, `201`, `500`, etc.) across all backend Pods, enabling immediate visibility into healthy vs error responses. Observed live counts: `200`: `167`, `201`: `2`, `500`: `70`.

### Query 3 — Container CPU Usage in `bookstore` Namespace
```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```
- **Interpretation:** Aggregates per-second CPU core consumption across all application containers (`frontend`, `backend`, `postgres`) in the `bookstore` namespace while filtering out empty cgroup entries and `POD` pause sandboxes. Observed live value: `~0.017–0.025 CPU cores`.

## 5. Grafana Dashboard (`Online Bookstore Monitoring`)

Dashboard export: [`grafana/dashboards/online-bookstore-monitoring.json`](grafana/dashboards/online-bookstore-monitoring.json)

Panels included:
1. **HTTP Request Rate Over Time** — Time series (`sum(rate(http_requests_total[5m]))`)
2. **HTTP Requests Grouped by Status Code** — Time series (`sum by (status_code) (http_requests_total)`)
3. **Backend CPU Usage** — Time series (`sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))` and per-pod `container="backend"`)
4. **Backend Pod Availability & Readiness** — Stat panel (`sum(kube_pod_status_ready{namespace="bookstore", pod=~"backend-.*", condition="true"})` and `kube_deployment_spec_replicas{namespace="bookstore", deployment="backend"}`)
5. **HTTP 5xx Error Rate (%) — Alert Threshold 5%** — Time series with 5% threshold line

## 6. Alert Rule Configuration & False-Alert Prevention

Rule Name: **`Bookstore High HTTP 5xx Error Rate`** (`grafana/provisioning/alerting/bookstore-alerts.yaml`)
- **Evaluation Interval:** `30s`
- **Pending Period (`for`):** `2m` (alert fires only when condition remains true for 2 consecutive minutes)
- **Queries & Condition:**
  - Query `A`: `((sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100`
  - Query `B`: `sum(rate(http_requests_total[5m])) or vector(0)`
  - Reduce `A` -> `C` (`Last`), Reduce `B` -> `D` (`Last`)
  - Math Condition `E`: `$C > 5 && $D > 0.05`
- **How False Alerts Are Avoided at Low/Zero Traffic:**
  1. `clamp_min(..., 0.001)` prevents division by zero when zero traffic is present.
  2. `or vector(0)` prevents `NoData` when no 5xx errors have occurred yet (`noDataState: OK`).
  3. The minimum-traffic guard `$D > 0.05` ensures the alert only triggers when total request rate exceeds `0.05 req/s` (~3 requests/min), preventing a single stray error during near-idle periods from triggering a false page.

### Alert Verification (Controlled Test)

Triggering controlled HTTP 500 responses alongside normal HTTP 200 traffic:
```bash
for i in $(seq 1 20); do curl -s http://localhost:30080/api/books >/dev/null; done
for i in $(seq 1 30); do curl -s http://localhost:30080/api/simulate-error >/dev/null; done
```
Observed Grafana alert state transitions:
- `Pending`: `A=8.66%`, `B=0.529 req/s`, `E=1`
- `Alerting` (Firing after 2 minutes): `A=26.00%`, `B=0.994 req/s`, `E=1`
- `Normal` (Recovered once `[5m]` rate window returned to 0% 5xx): `A=0.00%`, `B=0.670 req/s`, `E=0`

## 7. Evidence Screenshots

- [`screenshots/01-bookstore-ui.png`](screenshots/01-bookstore-ui.png)
- [`screenshots/02-prometheus-targets.png`](screenshots/02-prometheus-targets.png)
- [`screenshots/03-promql-queries.png`](screenshots/03-promql-queries.png)
- [`screenshots/04-grafana-dashboard.png`](screenshots/04-grafana-dashboard.png)
- [`screenshots/05-grafana-alert-details.png`](screenshots/05-grafana-alert-details.png)
- [`screenshots/06-grafana-alert-history.png`](screenshots/06-grafana-alert-history.png)

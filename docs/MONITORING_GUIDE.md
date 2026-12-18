# Monitoring, Dashboarding & Alerting Guide (Q2)

This guide covers Prometheus instrumentation, scraping, PromQL verification, Grafana dashboard provisioning, and HTTP 5xx alerting for the Online Bookstore deployed in the `bookstore` namespace.

---

## 1. Backend Instrumentation

Implemented in [`backend/src/server.js`](../backend/src/server.js) using `prom-client`:

- **Default Process Metrics**: `client.collectDefaultMetrics()` exposes CPU (`process_cpu_seconds_total`), memory (`process_resident_memory_bytes`), heap, and Node.js event-loop metrics.
- **HTTP Request Counter**: `http_requests_total` with bounded labels:
  - `method` (`GET`, `POST`, etc.)
  - `route` (`req.route?.path`, `/health`, `/metrics`, or `'unmatched'` to prevent high-cardinality label explosion)
  - `status_code` (`200`, `201`, `400`, `500`, etc.)
- **Lightweight `/health`**: Returns `{"status":"ok"}` without executing database queries on every probe.

---

## 2. Deploy Monitoring Stack

The monitoring stack runs in the `monitoring` namespace and consists of:
- **kube-state-metrics** (`registry.k8s.io/kube-state-metrics/kube-state-metrics:v2.13.0`): [`monitoring/kube-state-metrics/manifest.yaml`](../monitoring/kube-state-metrics/manifest.yaml)
- **Prometheus** (`prom/prometheus:v2.54.1`): [`monitoring/prometheus/manifest.yaml`](../monitoring/prometheus/manifest.yaml) and [`monitoring/prometheus/prometheus.yml`](../monitoring/prometheus/prometheus.yml)
- **Grafana** (`grafana/grafana:11.2.2`): [`monitoring/grafana/kustomization.yaml`](../monitoring/grafana/kustomization.yaml) and [`monitoring/grafana/manifest.yaml`](../monitoring/grafana/manifest.yaml)

```powershell
kubectl apply -f monitoring/00-namespace.yaml
kubectl apply -f monitoring/kube-state-metrics/manifest.yaml
kubectl apply -f monitoring/prometheus/manifest.yaml
kubectl apply -k monitoring/grafana

kubectl rollout status deployment/kube-state-metrics -n monitoring --timeout=180s
kubectl rollout status deployment/prometheus -n monitoring --timeout=180s
kubectl rollout status deployment/grafana -n monitoring --timeout=180s
```

### Access Prometheus and Grafana

```powershell
kubectl port-forward -n monitoring svc/prometheus 9090:9090
kubectl port-forward -n monitoring svc/grafana 3001:3000
```

- **Prometheus UI**: `http://localhost:9090`
- **Grafana UI**: `http://localhost:3001` (default local credentials: `admin` / `admin`)

---

## 3. Prometheus Scrape Targets

[`monitoring/prometheus/prometheus.yml`](../monitoring/prometheus/prometheus.yml) configures 4 jobs (`scrape_interval: 15s`):
1. `bookstore-backend` → `http://backend.bookstore.svc.cluster.local:3000/metrics`
2. `kube-state-metrics` → `http://kube-state-metrics.monitoring.svc.cluster.local:8080/metrics`
3. `kubernetes-cadvisor` → kubelet cAdvisor metrics via Kubernetes API proxy (`/api/v1/nodes/<node>/proxy/metrics/cadvisor`)
4. `prometheus` → `http://localhost:9090/metrics`

---

## 4. Required PromQL Queries

1. **HTTP Request Rate**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   Computes total per-second HTTP request rate across all routes and status codes over a 5-minute window.

2. **HTTP Requests Grouped by Status Code**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   Aggregates total request counts grouped by HTTP response status code (`200`, `201`, `500`, etc.).

3. **CPU Usage for Containers in `bookstore` Namespace**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   Computes total CPU cores consumed by all application containers in `bookstore` (excluding pause/POD cgroups) from cAdvisor metrics.

---

## 5. Grafana Dashboard (`Online Bookstore Monitoring`)

Provisioned automatically from [`monitoring/grafana/dashboards/online-bookstore-monitoring.json`](../monitoring/grafana/dashboards/online-bookstore-monitoring.json):

| Panel | Type | PromQL Query | Unit |
|---|---|---|---|
| HTTP Request Rate | Time series | `sum(rate(http_requests_total[5m]))` | `reqps` |
| HTTP Requests by Status Code | Time series (bars) | `sum by (status_code) (http_requests_total)` | `short` |
| Backend CPU Usage | Time series | `sum by (pod) (rate(container_cpu_usage_seconds_total{namespace="bookstore", container="backend"}[5m]))` | `cores` |
| Backend Pod Availability | Stat | `sum(kube_pod_status_ready{namespace="bookstore", pod=~"backend.*", condition="true"})` | `short` |

---

## 6. Grafana Alert Rule (`BookstoreHighHTTP5xxRate`)

Provisioned from [`monitoring/grafana/alerts/bookstore-alerts.yaml`](../monitoring/grafana/alerts/bookstore-alerts.yaml):

- **Rule Name**: `BookstoreHighHTTP5xxRate`
- **Folder / Group**: `Online Bookstore` / `bookstore-alerts`
- **Evaluation Interval**: `30s`
- **Pending Duration (`for`)**: `2m` (2 consecutive minutes)
- **PromQL Expression A (5xx %)**:
  ```promql
  ((sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100
  ```
- **PromQL Expression B (Traffic Rate)**:
  ```promql
  sum(rate(http_requests_total[5m])) or vector(0)
  ```
- **Alert Condition C (Math)**:
  ```text
  $A > 5 && $B >= 0.02
  ```
- **False-Alert / Zero-Traffic Protection**:
  - `or vector(0)` ensures zero 5xx errors evaluate cleanly to `0` rather than `NoData`.
  - `clamp_min(..., 0.001)` prevents division by zero.
  - `$B >= 0.02` enforces a minimum-traffic threshold (~6 requests per 5-minute window) so idle periods or isolated single requests do not trigger false alarms.

### Testing Procedure

1. Generate controlled HTTP 500 responses without mutating database state (sending a non-numeric `price` to `POST /api/books` triggers PostgreSQL cast error → HTTP `500`):
   ```powershell
   1..40 | ForEach-Object {
     try { Invoke-RestMethod -Method Post -Uri http://localhost:8080/api/books -ContentType "application/json" -Body '{"title":"ErrTest","author":"Test","price":"invalid"}' } catch {}
   }
   ```
2. Observe `BookstoreHighHTTP5xxRate` transition `Normal` → `Pending` within 30s and `Pending` → `Firing` after 2 consecutive minutes.
3. Restore normal application state by stopping invalid requests and sending healthy `GET /api/books` requests until the 5xx ratio drops below 5% and the rule returns to `Normal`.

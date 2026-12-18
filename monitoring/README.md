# Monitoring Setup Guide — Online Bookstore (Q2)

This guide explains how to reproduce the Prometheus, `kube-state-metrics`, and Grafana monitoring stack for the Online Bookstore deployed in the `bookstore` Kubernetes namespace.

## 1. Architecture & Components

- **Backend Instrumentation** ([`../backend/src/server.js`](../backend/src/server.js)):
  - Uses `prom-client` (`client.collectDefaultMetrics()`) and a custom counter `http_requests_total{method, route, status_code}`.
  - Exposes Prometheus metrics on `GET /metrics` (port `3000`) and controlled 5xx alert verification on `GET /api/error-test`.
- **Prometheus** ([`01-prometheus.yaml`](01-prometheus.yaml), [`../prometheus/prometheus.yml`](../prometheus/prometheus.yml)):
  - Deployed in the `monitoring` namespace (`prom/prometheus` / `quay.io/prometheus/prometheus:v2.55.1`).
  - Scrapes:
    - `bookstore-backend` (`backend.bookstore.svc.cluster.local:3000/metrics`)
    - `kube-state-metrics` (`kube-state-metrics.monitoring.svc.cluster.local:8080/metrics`)
    - `kubernetes-cadvisor` (`/api/v1/nodes/<node>/proxy/metrics/cadvisor` via Kubernetes ServiceAccount RBAC)
- **kube-state-metrics** ([`02-kube-state-metrics.yaml`](02-kube-state-metrics.yaml)):
  - Exposes Pod and Deployment readiness metrics (`kube_pod_status_ready`, `kube_deployment_status_replicas_available`).
- **Grafana** ([`03-grafana.yaml`](03-grafana.yaml)):
  - Pre-provisioned Prometheus datasource (`uid: prometheus`, `http://prometheus.monitoring.svc.cluster.local:9090`).
  - Dashboard export: [`online-bookstore-dashboard.json`](online-bookstore-dashboard.json) (**Online Bookstore Monitoring**).
  - Alert rule export: [`grafana-alert-rule.json`](grafana-alert-rule.json) (**High HTTP 5xx Error Rate (> 5%)**).

## 2. Deployment Steps

```bash
# Deploy monitoring namespace, Prometheus, kube-state-metrics, and Grafana
kubectl apply -f monitoring/

# Wait for pods to become Ready
kubectl rollout status deployment/prometheus -n monitoring
kubectl rollout status deployment/kube-state-metrics -n monitoring
kubectl rollout status deployment/grafana -n monitoring
```

## 3. Accessing Prometheus & Grafana

```bash
# Port-forward Prometheus (http://localhost:9090)
kubectl port-forward -n monitoring svc/prometheus 9090:9090

# Port-forward Grafana (http://localhost:3001, login: admin / admin)
kubectl port-forward -n monitoring svc/grafana 3001:3000
```

## 4. Import Dashboard & Alert Rule

1. Open Grafana (`http://localhost:3001`, `admin`/`admin`).
2. Go to **Dashboards → Import** and upload [`online-bookstore-dashboard.json`](online-bookstore-dashboard.json).
3. Verify the four panels:
   - **HTTP Request Rate**: `sum(rate(http_requests_total[5m]))`
   - **HTTP Requests Grouped by Status Code**: `sum by (status_code) (http_requests_total)`
   - **Backend CPU Usage**: `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container="backend"}[5m]))`
   - **Backend Pod Availability / Readiness**: `sum(kube_pod_status_ready{namespace="bookstore", pod=~"backend.*", condition="true"})`

## 5. PromQL Queries & Explanations

1. **HTTP Request Rate**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   Computes the per-second rate of HTTP requests averaged over a 5-minute window across all methods, routes, and status codes, summed across all backend pods.

2. **HTTP Requests Grouped by Status Code**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   Aggregates total cumulative HTTP requests grouped by `status_code` (`200`, `201`, `400`, `500`, etc.) to reveal success vs. client/server error distribution.

3. **CPU Usage for Containers in `bookstore` Namespace**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   Calculates total CPU cores consumed per second across all application containers (`backend`, `frontend`, `postgres`) in the `bookstore` namespace, excluding cgroup parent/pause (`""` and `"POD"`) containers.

## 6. Alert Rule & Controlled 5xx Test

- **Rule Name**: `High HTTP 5xx Error Rate (> 5%)`
- **Evaluation Interval**: `10s`, **Pending (`for`)**: `2m`
- **Expressions**:
  - `A` (5xx Error Rate %): `((sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100`
  - `B` (Total Request Rate): `sum(rate(http_requests_total[5m])) or vector(0)`
  - `C` (Condition): `$A > 5 && $B > 0.05`
- **Avoiding False Alerts**:
  1. `clamp_min(..., 0.001)` prevents division-by-zero during zero-traffic periods.
  2. `or vector(0)` ensures `0%` instead of `NoData` when no 5xx errors exist.
  3. The minimum-traffic gate (`$B > 0.05` req/s, i.e., >3 req/min) prevents a single stray error during low/idle traffic from triggering a false alert.
- **Controlled Trigger**:
  ```bash
  # Generate controlled HTTP 500 responses through the frontend proxy -> backend
  for i in $(seq 1 50); do curl -s -o /dev/null http://localhost:8088/api/error-test; done
  ```

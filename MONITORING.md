# Online Bookstore Monitoring Setup (Q2)

This guide explains how to reproduce the Prometheus, `kube-state-metrics`, and Grafana monitoring setup for the Online Bookstore deployed in the `bookstore` Kubernetes namespace.

## Components Deployed (`monitoring` Namespace)

- **Prometheus (`prom/prometheus:v3.2.1`)**: Configured via [`prometheus/prometheus.yml`](prometheus/prometheus.yml) and [`monitoring/01-prometheus.yaml`](monitoring/01-prometheus.yaml) with RBAC (`ClusterRole`/`ClusterRoleBinding`) to scrape:
  - `bookstore-backend`: `backend.bookstore.svc.cluster.local:3000/metrics`
  - `kube-state-metrics`: `kube-state-metrics.monitoring.svc.cluster.local:8080/metrics`
  - `kubernetes-cadvisor`: Kubelet cAdvisor metrics via Kubernetes API server (`/api/v1/nodes/<node>/proxy/metrics/cadvisor`)
- **kube-state-metrics (`registry.k8s.io/kube-state-metrics/kube-state-metrics:v2.13.0`)**: Deployed via [`monitoring/02-kube-state-metrics.yaml`](monitoring/02-kube-state-metrics.yaml) to expose Pod readiness and Kubernetes object state metrics.
- **Grafana (`grafana/grafana:11.3.1`)**: Deployed via [`monitoring/03-grafana.yaml`](monitoring/03-grafana.yaml) with provisioned Prometheus datasource, the **Online Bookstore Monitoring** dashboard ([`grafana/online-bookstore-monitoring-dashboard.json`](grafana/online-bookstore-monitoring-dashboard.json)), and Unified Alerting rule ([`grafana/alert-rules.yaml`](grafana/alert-rules.yaml)).

## Reproduce Monitoring Deployment

```bash
kubectl apply -f monitoring/
kubectl wait --for=condition=Ready pod --all -n monitoring --timeout=90s
```

Port-forward Prometheus and Grafana locally:

```bash
kubectl port-forward -n monitoring svc/prometheus 19090:9090
kubectl port-forward -n monitoring svc/grafana 13000:3000
```

- Prometheus UI: `http://127.0.0.1:19090` (Targets: `/targets`)
- Grafana UI: `http://127.0.0.1:13000` (credentials: `admin` / `admin`, or NodePort `30082`)

## PromQL Queries and Interpretation

1. **HTTP request rate**:
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   Calculates the total per-second HTTP request rate across all routes, methods, and status codes averaged over a 5-minute window.

2. **HTTP requests grouped by status code**:
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   Aggregates cumulative HTTP request counts partitioned by `status_code` (`200`, `201`, `500`, etc.) to inspect traffic health and error totals.

3. **CPU usage for containers in the `bookstore` namespace**:
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   Computes total CPU core utilization across all application containers (`backend`, `frontend`, `postgres`) in the `bookstore` namespace, excluding pause (`POD`) containers.

## Grafana Alert Rule (`Bookstore High HTTP 5xx Error Rate`)

- **Rule Name**: `Bookstore High HTTP 5xx Error Rate`
- **Evaluation Interval**: `10s`, **Pending Period (`for`)**: `2m`
- **Error Rate Expression (`A`)**:
  ```promql
  (
    sum(rate(http_requests_total{status_code=~"5.."}[5m]))
    /
    clamp_min(sum(rate(http_requests_total[5m])), 0.001)
  ) * 100
  ```
- **Minimum Traffic Guard (`B` & `C`)**:
  - `B`: `sum(rate(http_requests_total[5m]))`
  - `C`: `$A > 5 && $B > 0.05`
  - Requiring `$B > 0.05` req/s (plus `noDataState: OK`) prevents false-positive alerts when traffic is idle or zero.
- **Controlled 5xx Test**:
  Send requests to `POST /api/books` with invalid numeric price (e.g. `{"title":"Fault Test","author":"Sim","price":"invalid-numeric"}`) alongside `GET /api/books` requests so HTTP 500 responses exceed 5% while total traffic exceeds `0.05` req/s for 2 consecutive minutes.

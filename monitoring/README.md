# Online Bookstore Monitoring & Alerting Guide

This directory contains the Grafana dashboard export, Grafana alert rule definition, and Kubernetes monitoring manifests for **Q2 — Monitoring, Dashboarding and Alerting**.

## Files

- `../prometheus/prometheus.yml` — Prometheus scrape configuration (`bookstore-backend`, `kube-state-metrics`, `kubernetes-cadvisor`, `prometheus`).
- `grafana-dashboard.json` — Exported Grafana dashboard JSON (**Online Bookstore Monitoring**).
- `grafana-alert-rule.yaml` — Grafana Unified Alerting rule (**High HTTP 5xx Error Rate (>5%)**).
- `../k8s/monitoring/` — Kubernetes manifests deploying Prometheus, `kube-state-metrics`, and Grafana in the `monitoring` namespace.

## Reproducing the Monitoring Setup

1. Ensure the `bookstore` application is deployed in the `bookstore` namespace (`kubectl apply -f k8s/`).
2. Deploy RBAC, Prometheus, `kube-state-metrics`, and Grafana:

```bash
kubectl apply -f k8s/monitoring/00-monitoring-namespace-rbac.yaml
kubectl create configmap prometheus-config -n monitoring --from-file=prometheus.yml=prometheus/prometheus.yml --dry-run=client -o yaml | kubectl apply -f -
kubectl create configmap grafana-dashboard -n monitoring --from-file=bookstore.json=monitoring/grafana-dashboard.json --dry-run=client -o yaml | kubectl apply -f -
kubectl create configmap grafana-alerting -n monitoring --from-file=alert-rules.yaml=monitoring/grafana-alert-rule.yaml --dry-run=client -o yaml | kubectl apply -f -
kubectl apply -f k8s/monitoring/
```

3. Access Prometheus and Grafana via `kubectl port-forward`:

```bash
kubectl port-forward -n monitoring svc/prometheus 9090:9090
kubectl port-forward -n monitoring svc/grafana 3000:3000
```

- **Prometheus UI:** `http://localhost:9090` (Targets: `http://localhost:9090/targets`)
- **Grafana UI:** `http://localhost:3000` (Default credentials: `admin` / `admin`)

## PromQL Queries & Explanations

1. **HTTP Request Rate:**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   Computes the per-second rate of all HTTP requests handled by the Bookstore backend over a 5-minute sliding window.

2. **HTTP Requests Grouped by Status Code:**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   Aggregates cumulative HTTP requests across all routes/methods grouped by `status_code` (`200`, `201`, `400`, `500`, etc.) to quickly spot client/server error spikes.

3. **CPU Usage for Containers in the `bookstore` Namespace:**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   Measures total CPU cores consumed by application containers in the `bookstore` namespace (excluding cAdvisor pause/`POD` pseudo-containers).

4. **Backend Pod Availability / Readiness:**
   ```promql
   sum(kube_pod_status_ready{namespace="bookstore", pod=~"backend-.*", condition="true"})
   ```
   Tracks the number of ready backend Pods reported by `kube-state-metrics`.

## Alerting Rule (`High HTTP 5xx Error Rate (>5%)`)

- **Error Rate Expression (Query A):**
  ```promql
  ((sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100
  ```
- **Minimum Traffic Guard (Query B):**
  ```promql
  sum(rate(http_requests_total[5m])) > 0.01
  ```
  Pairing `clamp_min(..., 0.001)` with a minimum traffic threshold (`> 0.01 req/s`) and `noDataState: OK` prevents division-by-zero errors and false alerts when the bookstore receives zero or near-zero traffic.
- **Evaluation Interval & Pending Duration:** Evaluated every `30s`; transitions to `Firing` when both conditions hold for `2m` consecutive minutes.
- **Controlled Alert Test:** Sending requests to `/api/simulate-error` triggers controlled HTTP 500 responses so the rule transitions `Normal` -> `Pending` -> `Firing` without disrupting PostgreSQL.

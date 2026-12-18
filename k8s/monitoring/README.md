# Monitoring, Dashboarding, and Alerting Setup Guide

This guide explains how to reproduce the Prometheus, `kube-state-metrics`, and Grafana monitoring stack for the Online Bookstore running in the `bookstore` Kubernetes namespace.

## Components Deployed in `monitoring` Namespace

| Component | Manifest | Purpose | Access |
|---|---|---|---|
| RBAC & Namespace | `k8s/monitoring/00-namespace-rbac.yaml` | Creates `monitoring` namespace plus ServiceAccounts and ClusterRoles for Prometheus (`nodes/proxy`, `services`, `endpoints`, `pods`) and `kube-state-metrics` | Cluster internal |
| `kube-state-metrics` (`v2.13.0`) | `k8s/monitoring/01-kube-state-metrics.yaml` | Exposes Kubernetes object state (`kube_deployment_status_replicas_ready`, `kube_deployment_status_replicas_available`, `kube_pod_status_ready`) | `kube-state-metrics.monitoring.svc.cluster.local:8080` |
| Prometheus (`v2.55.1`) | `k8s/monitoring/02-prometheus.yaml` & `prometheus/prometheus.yml` | Scrapes `backend.bookstore.svc.cluster.local:3000/metrics`, `kube-state-metrics`, kubelet cAdvisor (`/metrics/cadvisor`), and itself every `15s` | `http://localhost:30090` (NodePort `30090`) |
| Grafana (`11.3.0`) | `k8s/monitoring/03-grafana.yaml` | Provisions Prometheus datasource (`uid: prometheus`), hosts **Online Bookstore Monitoring** dashboard and Unified Alerting | `http://localhost:30030` (NodePort `30030`, `admin`/`admin`) |

## Step-by-Step Reproduction

1. **Apply Monitoring Manifests** (after `bookstore` namespace and workloads are running):
   ```bash
   kubectl apply -f k8s/monitoring/
   kubectl rollout status deployment/kube-state-metrics -n monitoring
   kubectl rollout status deployment/prometheus -n monitoring
   kubectl rollout status deployment/grafana -n monitoring
   ```

2. **Verify Prometheus Scrape Targets**:
   Open `http://localhost:30090/targets` (or query the API):
   ```bash
   curl -s http://localhost:30090/api/v1/targets
   ```
   Confirm all four jobs report state `UP`:
   - `bookstore-backend` -> `http://backend.bookstore.svc.cluster.local:3000/metrics`
   - `kube-state-metrics` -> `http://kube-state-metrics.monitoring.svc.cluster.local:8080/metrics`
   - `kubernetes-cadvisor` -> `https://kubernetes.default.svc:443/api/v1/nodes/bookstore-cluster-control-plane/proxy/metrics/cadvisor`
   - `prometheus` -> `http://localhost:9090/metrics`

3. **Run PromQL Queries**:
   - **Query 1 — HTTP request rate:**
     ```promql
     sum(rate(http_requests_total[5m]))
     ```
   - **Query 2 — HTTP requests grouped by status code:**
     ```promql
     sum by (status_code) (http_requests_total)
     ```
   - **Query 3 — CPU usage for containers in `bookstore` namespace:**
     ```promql
     sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
     ```

4. **Import the Grafana Dashboard**:
   - Open `http://localhost:30030` (`admin` / `admin`).
   - Confirm the provisioned `Prometheus` datasource points to `http://prometheus.monitoring.svc.cluster.local:9090`.
   - Import `grafana/online-bookstore-monitoring-dashboard.json` via **Dashboards → New → Import**.

5. **Configure & Test the 5xx Alert Rule**:
   - Rule specification is exported in `grafana/alert-rule-5xx.json` (`High HTTP 5xx Error Rate (>5%)`).
   - Evaluation interval: `30s`, Pending duration (`for`): `2m`.
   - **Condition (`C`):** `$A > 5 && $B > 0.05` where:
     - `A` = `((sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100`
     - `B` = `sum(rate(http_requests_total[5m])) or vector(0)`
   - **Minimum-traffic guard (`$B > 0.05`):** Ensures alerts only fire when total request rate exceeds `0.05 req/sec`, avoiding false positives during idle/low-traffic periods when a single isolated error could skew percentages.
   - **Controlled Trigger Demonstration:** Send repeated requests to `GET /api/simulate-error` (which returns HTTP `500`) for ~2.5 minutes:
     ```bash
     for i in $(seq 1 180); do curl -s http://localhost/api/simulate-error >/dev/null; sleep 1; done
     ```
     Monitor `http://localhost:30030/alerting/list` as the rule transitions from `Normal` → `Pending` → `Firing`.

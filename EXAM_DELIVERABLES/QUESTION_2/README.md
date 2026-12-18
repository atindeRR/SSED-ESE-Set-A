# Question 2 — Monitoring, Dashboarding and Alerting for the Online Bookstore (50 Marks)

## 1. Implementation Summary

### Part A — Application Metrics & Prometheus (20 Marks)
- **Backend Instrumentation (`backend/src/server.js`)**:
  - Uses `prom-client` exposing `/metrics` in Prometheus text exposition format.
  - Exposes `http_requests_total{method, route, status_code}` counter, `http_request_duration_seconds` histogram, and default Node.js process metrics (`process_cpu_seconds_total`, `process_resident_memory_bytes`, `nodejs_eventloop_lag_seconds`, etc.).
  - Includes controlled test endpoint `GET /api/simulate-error` returning HTTP `500` for deterministic 5xx alert verification.
- **Prometheus Deployment (`k8s/monitoring/02-prometheus.yaml` & `prometheus/prometheus.yml`)**:
  - Deployed in the `monitoring` namespace with RBAC (`ServiceAccount`, `ClusterRole`, `ClusterRoleBinding`) and exposed at `http://localhost:30090` (NodePort `30090`).
  - Scrapes 4 jobs (5 active targets, all `UP`):
    1. `bookstore-backend` — Kubernetes `endpoints` service discovery targeting Service `backend` in namespace `bookstore` (scrapes both backend Pods directly without kube-proxy counter-reset oscillation).
    2. `kubernetes-cadvisor` — Scrapes kubelet `/metrics/cadvisor` via Kubernetes API server proxy, providing `container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}`.
    3. `kube-state-metrics` (`k8s/monitoring/01-kube-state-metrics.yaml`) — Provides `kube_pod_status_ready` and `kube_deployment_status_replicas_available`.
    4. `prometheus` — Self-scrape.

### Required PromQL Queries & Explanations

1. **Query 1 — HTTP Request Rate (req/s)**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   Calculates the per-second rate of HTTP requests averaged over the last 5 minutes across all backend Pods and labels (`method`, `route`, `status_code`), summed into a single total throughput series.

2. **Query 2 — HTTP Requests Grouped by Status Code**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   Aggregates total cumulative HTTP requests across all Pods and routes grouped strictly by `status_code` (`200`, `201`, `500`, etc.) to track success vs. error volume.

3. **Query 3 — CPU Usage for Containers in the `bookstore` Namespace**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   Computes total CPU cores consumed by all application containers in namespace `bookstore` over a 5-minute window, filtering out parent cgroup summaries (`container=""`) and pause/sandbox containers (`container!="POD"`).

### Part B — Grafana Dashboard (15 Marks)
- **Grafana Deployment (`k8s/monitoring/03-grafana.yaml` & `k8s/monitoring/03a-grafana-dashboard-cm.yaml`)**:
  - Exposed at `http://localhost:30030` (NodePort `30030`, login `admin` / `admin`).
  - Auto-provisioned default Prometheus datasource (`http://prometheus.monitoring.svc.cluster.local:9090`, UID `prometheus`).
  - Auto-provisioned dashboard **`Online Bookstore Monitoring`** (JSON export at `grafana/online-bookstore-dashboard.json` and `EXAM_DELIVERABLES/QUESTION_2/grafana/online-bookstore-dashboard.json`) containing 5 panels:
    1. **HTTP Request Rate Over Time** (`timeseries`) — `sum(rate(http_requests_total[5m]))`
    2. **HTTP Requests Grouped by Status Code** (`bargauge`) — `sum by (status_code) (http_requests_total)`
    3. **Backend CPU Usage** (`timeseries`) — `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))` + backend container breakdown
    4. **Backend Pod Availability and Readiness** (`stat`) — `sum(kube_pod_status_ready{namespace="bookstore", pod=~"backend-.*", condition="true"})` & `kube_deployment_status_replicas_available{namespace="bookstore", deployment="backend"}`
    5. **HTTP 5xx Error Rate (%) — Alert Threshold 5%** (`timeseries`) — `((sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100`

### Part C — Grafana Alerting (10 Marks)
- **Alert Rule Export (`grafana/alert-rules.yaml` & `k8s/monitoring/03-grafana.yaml`)**:
  - **Rule Name:** `Bookstore High HTTP 5xx Error Rate` (Folder: `Bookstore Alerts`, Group: `bookstore-slo-alerts`)
  - **Evaluation Interval:** `30s`
  - **Pending Duration (`for`):** `2m` (2 consecutive minutes)
  - **Condition Expression:**
    ```promql
    ((sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100
      and (sum(rate(http_requests_total[5m])) > 0.01)
    ```
  - **Threshold:** `> 5` (5%)
  - **False-Alert Prevention (Minimum-Traffic Guard):** The `and (sum(rate(http_requests_total[5m])) > 0.01)` filter suppresses evaluation when traffic is zero or near-zero (below 0.01 req/s), and `noDataState: OK` ensures low/no traffic evaluates cleanly as `Normal` instead of falsely alerting.

## 2. Execution Commands

```powershell
# Deploy kube-state-metrics, Prometheus, and Grafana into namespace 'monitoring'
kubectl apply -f ./k8s/monitoring/

# Verify monitoring pods & services
kubectl get pods,svc -n monitoring

# Trigger controlled HTTP 5xx error traffic to demonstrate alert firing (>5% for 2m)
for ($i=1; $i -le 80; $i++) { try { Invoke-WebRequest http://localhost:30080/api/simulate-error -UseBasicParsing | Out-Null } catch {}; Start-Sleep -Seconds 2 }
```

## 3. Monitoring URLs & Evidence
- **Prometheus UI:** `http://localhost:30090` (Targets: `/targets`, Graph: `/graph`)
- **Grafana UI:** `http://localhost:30030` (Credentials: `admin` / `admin`)
  - Dashboard: `http://localhost:30030/d/online-bookstore-monitoring/online-bookstore-monitoring`
  - Alert Rules: `http://localhost:30030/alerting/list`
- **Captured Live Outputs:** See `evidence/q2-live-verification.txt` and `evidence/q2-alert-firing-evidence.txt`.

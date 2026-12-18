# SSED (AI316B) ESE — SET A: Deployment and Monitoring of an Online Bookstore

## Student & Submission Details

| Field | Details |
|---|---|
| **Student Name** | Prince |
| **University Registration No.** | 202401100300182 |
| **University Roll No.** | 2400291520181 |
| **Branch & Section** | CSE(AI) — Section C |
| **KIET Email** | prince.2428cseai2094@kiet.edu |
| **GitHub Email** | prince17sept2004@gmail.com |
| **Course / Exam** | SSED (AI316B) — ESE SET A (100 Marks: Q1 = 50, Q2 = 50) |
| **Forked Repository** | https://github.com/Prince-6706/SSED-ESE-Set-A |
| **Upstream Repository** | https://github.com/atindeRR/SSED-ESE-Set-A |
| **Pull Request URL** | https://github.com/atindeRR/SSED-ESE-Set-A/pull/23 |
| **PDF Evidence Report** | [`SSED_ESE_SetA_Prince_2400291520181_Report.pdf`](./SSED_ESE_SetA_Prince_2400291520181_Report.pdf) |

---

## Container Images (Docker Hub)

- **Backend Image:** `prince32657/online-bookstore-backend:1.0` (`:latest`) — https://hub.docker.com/r/prince32657/online-bookstore-backend
- **Frontend Image:** `prince32657/online-bookstore-frontend:1.0` (`:latest`) — https://hub.docker.com/r/prince32657/online-bookstore-frontend

---

## Architecture & Repository Structure

The Online Bookstore consists of a **React + Vite** frontend served via **Nginx** (reverse-proxying `/api/`, `/health`, and `/metrics` to the backend Service), a **Node.js / Express** REST API instrumented with `prom-client`, and a **PostgreSQL 16** database backed by a PersistentVolumeClaim (`postgres-pvc`). Monitoring is deployed in the `monitoring` namespace using **Prometheus**, **kube-state-metrics**, and **Grafana**.

```text
SSED-ESE-Set-A/
├── backend/
│   ├── Dockerfile              # Optimized node:20-alpine production image (non-root user)
│   ├── .dockerignore
│   ├── package.json
│   └── src/server.js           # Express API, PG pool + retry, /health, /metrics, /api/books, /api/orders
├── frontend/
│   ├── Dockerfile              # Multi-stage node:20-alpine build -> nginx:alpine runtime
│   ├── .dockerignore
│   ├── nginx.conf              # SPA fallback + /api/ proxy to backend-service.bookstore.svc.cluster.local:3000
│   ├── index.html
│   └── src/main.jsx            # Relative /api/... calls, Book Details & Order Confirmation UI
├── k8s/
│   ├── 00-namespace.yaml       # Namespace: bookstore
│   ├── 01-configmap.yaml       # DB_HOST (Service DNS), DB_PORT, DB_NAME, PORT, ENABLE_ALERT_TEST
│   ├── 02-secret.yaml          # Lab-only demo PostgreSQL credentials
│   ├── 03-database-pvc.yaml    # 1Gi ReadWriteOnce PVC (postgres-pvc)
│   ├── 04-database.yaml        # PostgreSQL Deployment (Recreate strategy) + ClusterIP Service
│   ├── 05-backend.yaml         # Backend Deployment (initContainer, probes, limits) + ClusterIP Service
│   ├── 06-frontend.yaml        # Frontend Deployment (probes, limits) + NodePort Service (30080)
│   └── 07-ingress.yaml         # Standard networking.k8s.io/v1 Ingress
├── monitoring/
│   ├── 00-namespace.yaml       # Namespace: monitoring
│   ├── 01-kube-state-metrics.yaml
│   ├── 02-prometheus-rbac.yaml
│   ├── 03-prometheus-config.yaml
│   ├── 04-prometheus.yaml
│   ├── 05-grafana-datasource.yaml
│   ├── 06-grafana.yaml         # Grafana 11.3.0 Deployment + NodePort Service (30300)
│   └── grafana/
│       ├── online-bookstore-monitoring.json
│       └── alert-rule-5xx.json
├── prometheus/
│   └── prometheus.yml          # Reference Prometheus scrape configuration
├── scripts/
│   ├── generate-traffic.sh     # Baseline HTTP traffic generator (200, 404)
│   └── trigger-5xx-alert.sh    # Controlled 5xx alert test script
├── screenshots/                # 17 verification screenshots
├── SSED_ESE_SetA_Prince_2400291520181_Report.pdf
└── README.md
```

---

## Application & Monitoring Access URLs

> **Note:** When running on a local cluster (`kind` / Minikube Docker driver), `kubectl port-forward` provides reliable access from `localhost`. NodePort services (`30080` for frontend, `30300` for Grafana) and `k8s/07-ingress.yaml` are also configured.

| Service | Port-Forward Command | Local URL |
|---|---|---|
| **Online Bookstore UI** | `kubectl port-forward -n bookstore svc/frontend-service 8080:80` | http://localhost:8080 |
| **Backend API & `/metrics`** | `kubectl port-forward -n bookstore svc/backend-service 3000:3000` | http://localhost:3000/metrics |
| **Prometheus UI** | `kubectl port-forward -n monitoring svc/prometheus 9090:9090` | http://localhost:9090 |
| **Grafana UI** | `kubectl port-forward -n monitoring svc/grafana 3001:3000` | http://localhost:3001 |

> **Lab-Only Demo Credentials (Non-Production):**
> - **PostgreSQL (`k8s/02-secret.yaml`):** user `bookstore`, password `bookstore-demo-password`, db `bookstore`.
> - **Grafana (`monitoring/06-grafana.yaml`):** user `admin`, password `admin`.

---

## Q1 — Reproducible Build & Kubernetes Deployment Steps

1. **Build and Push Docker Images:**
   ```bash
   docker build -t prince32657/online-bookstore-backend:1.0 -t prince32657/online-bookstore-backend:latest ./backend
   docker build -t prince32657/online-bookstore-frontend:1.0 -t prince32657/online-bookstore-frontend:latest ./frontend
   docker push prince32657/online-bookstore-backend:1.0
   docker push prince32657/online-bookstore-backend:latest
   docker push prince32657/online-bookstore-frontend:1.0
   docker push prince32657/online-bookstore-frontend:latest
   ```
2. **Deploy to Kubernetes (`bookstore` namespace):**
   ```bash
   kubectl apply -f k8s/00-namespace.yaml
   kubectl apply -f k8s/
   kubectl rollout status deployment/postgres deployment/backend deployment/frontend -n bookstore --timeout=180s
   ```
3. **Verify Resources & Persistence:**
   ```bash
   kubectl get pods,svc,pvc,ingress -n bookstore
   curl -s http://localhost:8080/health
   curl -s http://localhost:8080/api/books
   curl -s -X POST http://localhost:8080/api/orders -H "Content-Type: application/json" -d '{"bookIds":[1]}'
   # Delete Postgres pod and confirm order still exists after rollout
   kubectl delete pod -l app=postgres -n bookstore
   kubectl rollout status deployment/postgres -n bookstore --timeout=120s
   curl -s http://localhost:8080/api/orders
   ```

---

## Q2 — Monitoring, PromQL Queries, Grafana & Alerting

### 1. Deploy Monitoring Stack
```bash
kubectl apply -f monitoring/00-namespace.yaml
kubectl apply -f monitoring/
kubectl rollout status deployment/kube-state-metrics deployment/prometheus deployment/grafana -n monitoring --timeout=240s
```

### 2. Generate Baseline Traffic & Verify PromQL Queries
```bash
bash scripts/generate-traffic.sh http://localhost:8080 120
```

- **Query 1 — HTTP request rate:**
  ```promql
  sum(rate(http_requests_total[5m]))
  ```
  *Explanation:* Computes the per-second rate of all HTTP requests averaged over the last 5 minutes across all routes and status codes.

- **Query 2 — HTTP requests grouped by status code:**
  ```promql
  sum by (status_code) (http_requests_total)
  ```
  *Explanation:* Aggregates total cumulative HTTP requests grouped by HTTP status code (`200`, `201`, `404`, `500`), enabling immediate visibility into error vs. success counts.

- **Query 3 — CPU usage for containers in the `bookstore` namespace:**
  ```promql
  sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
  ```
  *Explanation:* Measures total CPU cores consumed per second by application containers in the `bookstore` namespace (excluding cgroup pause `POD` containers).

### 3. Grafana Dashboard (`Online Bookstore Monitoring`)
Import [`monitoring/grafana/online-bookstore-monitoring.json`](./monitoring/grafana/online-bookstore-monitoring.json) in Grafana (pre-configured with `Prometheus` datasource `prometheus-ds`). Panels included:
1. **HTTP Request Rate Over Time** (`reqps`)
2. **HTTP Requests by Status Code** (`status_code` legend)
3. **Backend CPU Usage** (`cores`)
4. **Backend Pod Availability / Readiness** (`kube_pod_status_ready`)
5. **HTTP 5xx Error Rate (%)** (visualizing the 5% alert threshold)

### 4. Alert Rule (`Online Bookstore High HTTP 5xx Error Rate`)
Exported at [`monitoring/grafana/alert-rule-5xx.json`](./monitoring/grafana/alert-rule-5xx.json):
- **Condition:** HTTP 5xx error rate `> 5%` for `2m` (`evaluation interval: 30s`)
- **PromQL with Minimum-Traffic Guard:**
  ```promql
  (
    (
      (sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0))
      /
      clamp_min(sum(rate(http_requests_total[5m])), 0.001)
    ) * 100
  )
  and
  (sum(rate(http_requests_total[5m])) >= 0.05)
  ```
  *False-Alert Prevention:* `sum(rate(http_requests_total[5m])) >= 0.05` suppresses evaluation when traffic is below 0.05 req/s (~15 requests per 5 minutes), and `clamp_min(..., 0.001)` prevents division-by-zero; `noDataState` is set to `OK`.
- **Controlled 5xx Test (Strictly for Exam Demonstration):**
  `GET /api/debug/simulate-error` returns HTTP `500` **only** when `ENABLE_ALERT_TEST="true"` in `k8s/01-configmap.yaml` (otherwise `404`). Run `bash scripts/trigger-5xx-alert.sh http://localhost:8080 180` to trigger `Normal -> Pending -> Firing`. To disable for production, set `ENABLE_ALERT_TEST: "false"` in `k8s/01-configmap.yaml` and restart `deployment/backend`.

---

## Verification Screenshots

- [`01_github_fork_repo.png`](./screenshots/01_github_fork_repo.png) — Forked GitHub repository & git remotes
- [`02_docker_images_and_push.png`](./screenshots/02_docker_images_and_push.png) — Docker images & Docker Hub manifest verification
- [`03_k8s_pods_svc_pvc.png`](./screenshots/03_k8s_pods_svc_pvc.png) — `bookstore` Pods, Services, PVC (`Bound`), Ingress
- [`04_k8s_probes_limits_cm_secret.png`](./screenshots/04_k8s_probes_limits_cm_secret.png) — ConfigMap, Secret, probes, resource limits & DNS
- [`05_bookstore_frontend_catalogue.png`](./screenshots/05_bookstore_frontend_catalogue.png) — Online Bookstore catalogue UI
- [`06_bookstore_book_details_order.png`](./screenshots/06_bookstore_book_details_order.png) — Book details & demo order confirmation
- [`07_api_tests_and_db_persistence.png`](./screenshots/07_api_tests_and_db_persistence.png) — API checks & PostgreSQL Pod restart persistence
- [`08_backend_metrics_endpoint.png`](./screenshots/08_backend_metrics_endpoint.png) — Backend `/metrics` Prometheus output
- [`09_prometheus_targets_up.png`](./screenshots/09_prometheus_targets_up.png) — Prometheus `/targets` all `UP`
- [`10_promql_query1_request_rate.png`](./screenshots/10_promql_query1_request_rate.png) — PromQL Query 1
- [`11_promql_query2_status_codes.png`](./screenshots/11_promql_query2_status_codes.png) — PromQL Query 2
- [`12_promql_query3_container_cpu.png`](./screenshots/12_promql_query3_container_cpu.png) — PromQL Query 3
- [`13_grafana_datasource.png`](./screenshots/13_grafana_datasource.png) — Grafana Prometheus datasource health check
- [`14_grafana_dashboard_full.png`](./screenshots/14_grafana_dashboard_full.png) — `Online Bookstore Monitoring` dashboard
- [`15_grafana_alert_normal.png`](./screenshots/15_grafana_alert_normal.png) — Grafana alert rule in `Normal` state
- [`16_grafana_alert_firing.png`](./screenshots/16_grafana_alert_firing.png) — Grafana alert rule in `Firing` state
- [`17_github_pr_submission.png`](./screenshots/17_github_pr_submission.png) — GitHub Pull Request submission

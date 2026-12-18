# Online Bookstore — Kubernetes Deployment & Monitoring (SET A — ESE AI316B)

## Student & Submission Details

| Field | Details |
|---|---|
| **Name** | Vansh Karnwal |
| **Branch / Year / Section** | CSE-AI · 3rd Year · Section D |
| **University Roll Number** | `202401100300274` |
| **Forked Repository URL** | https://github.com/Vanshkarnwal28/SSED-ESE-Set-A |
| **Pull Request URL** | https://github.com/atindeRR/SSED-ESE-Set-A/pull/13 |
| **Upstream Repository** | https://github.com/atindeRR/SSED-ESE-Set-A |
| **Docker Hub Backend Image** | `vanshkarnwal28/bookstore-backend:v1` (`:latest`) — https://hub.docker.com/r/vanshkarnwal28/bookstore-backend |
| **Docker Hub Frontend Image** | `vanshkarnwal28/bookstore-frontend:v1` (`:latest`) — https://hub.docker.com/r/vanshkarnwal28/bookstore-frontend |
| **Cluster Used** | Kind (`taskflow`, Kubernetes `v1.37.0`) |

---

## Architecture Overview

- **Frontend (`bookstore` namespace):** React 18 + Vite SPA built with a multi-stage Dockerfile (`node:20-alpine` -> `nginx:1.27-alpine`). Nginx serves static assets and reverse-proxies `/api/`, `/health`, and `/metrics` to `http://backend:3000`.
- **Backend (`bookstore` namespace):** Node.js 20 + Express REST API (`node:20-alpine`, non-root `node` user) exposing `/api/books`, `/api/orders`, `/api/simulate-error`, `/health`, and `/metrics` (`prom-client` default + `http_requests_total` counter).
- **Database (`bookstore` namespace):** PostgreSQL 16 (`postgres:16-alpine`) backed by a `1Gi` `PersistentVolumeClaim` (`postgres-pvc`, `ReadWriteOnce`, `standard` StorageClass), reachable via Kubernetes Service DNS `postgres.bookstore.svc.cluster.local:5432`.
- **Monitoring (`monitoring` namespace):** Prometheus (`prom/prometheus:v2.55.1`), `kube-state-metrics` (`v2.13.0`), kubelet cAdvisor scraping, and Grafana (`grafana/grafana:11.2.2`) with provisioned datasource, **Online Bookstore Monitoring** dashboard, and **High HTTP 5xx Error Rate** alert rule.

---

## Application & Monitoring URLs

| Service | Namespace | Service Type / Port | Port-Forward Command | Local URL |
|---|---|---|---|---|
| **Bookstore Frontend** | `bookstore` | `NodePort` (`80:30081`) | `kubectl port-forward -n bookstore svc/frontend 8080:80` | `http://localhost:8080` |
| **Bookstore Backend API** | `bookstore` | `ClusterIP` (`3000`) | `kubectl port-forward -n bookstore svc/backend 3000:3000` | `http://localhost:3000/health` |
| **Ingress Host** | `bookstore` | `Ingress` (`nginx`) | *(When Ingress controller is present)* | `http://bookstore.local` |
| **Prometheus UI** | `monitoring` | `NodePort` (`9090:30090`) | `kubectl port-forward -n monitoring svc/prometheus 9090:9090` | `http://localhost:9090` |
| **Grafana UI** | `monitoring` | `NodePort` (`3000:30300`) | `kubectl port-forward -n monitoring svc/grafana 3001:3000` | `http://localhost:3001` (`admin` / `admin`) |

---

## Q1 — Containerization & Kubernetes Deployment

### Part A — Docker Containerization

- **Backend ([`backend/Dockerfile`](backend/Dockerfile)):** Uses `node:20-alpine`, installs production dependencies only (`npm install --omit=dev`), runs as non-root `USER node`, and connects to PostgreSQL via `DATABASE_URL` (or `DB_HOST`, `DB_PORT`, `DB_NAME`, `POSTGRES_USER`, `POSTGRES_PASSWORD`).
- **Frontend ([`frontend/Dockerfile`](frontend/Dockerfile)):** Multi-stage build compiling the Vite React bundle in `node:20-alpine` (`builder` stage) and copying `/app/dist` plus [`frontend/nginx.conf`](frontend/nginx.conf) into `nginx:1.27-alpine`.

Multi-arch (`linux/amd64`, `linux/arm64`) build and push commands:

```bash
docker buildx build --platform linux/amd64,linux/arm64 \
  -t vanshkarnwal28/bookstore-backend:v1 \
  -t vanshkarnwal28/bookstore-backend:latest --push ./backend

docker buildx build --platform linux/amd64,linux/arm64 \
  -t vanshkarnwal28/bookstore-frontend:v1 \
  -t vanshkarnwal28/bookstore-frontend:latest --push ./frontend
```

### Part B — Kubernetes Manifests (`k8s/`)

| File | Resource(s) | Key Configuration |
|---|---|---|
| [`k8s/00-namespace.yaml`](k8s/00-namespace.yaml) | `Namespace/bookstore` | Isolates all bookstore workloads |
| [`k8s/01-configmap.yaml`](k8s/01-configmap.yaml) | `ConfigMap/bookstore-config` | `DB_HOST=postgres.bookstore.svc.cluster.local`, `DB_PORT=5432`, `DB_NAME=bookstore`, `PORT=3000` |
| [`k8s/02-secret.yaml`](k8s/02-secret.yaml) | `Secret/bookstore-secret` | `POSTGRES_USER`, `POSTGRES_PASSWORD` |
| [`k8s/03-database-pvc.yaml`](k8s/03-database-pvc.yaml) | `PersistentVolumeClaim/postgres-pvc` | `1Gi` `ReadWriteOnce` |
| [`k8s/04-database.yaml`](k8s/04-database.yaml) | `Deployment/postgres`, `Service/postgres` | `ClusterIP` on `5432`, `pg_isready` probes, PVC mounted at `/var/lib/postgresql/data` |
| [`k8s/05-backend.yaml`](k8s/05-backend.yaml) | `Deployment/backend`, `Service/backend` | `ClusterIP` on `3000`, `DATABASE_URL` built from ConfigMap + Secret, CPU/Memory requests & limits, `/health` liveness & readiness probes |
| [`k8s/06-frontend.yaml`](k8s/06-frontend.yaml) | `Deployment/frontend`, `Service/frontend` | `NodePort` (`80:30081`), CPU/Memory requests & limits, `/nginx-health` probes |
| [`k8s/07-ingress.yaml`](k8s/07-ingress.yaml) | `Ingress/bookstore-ingress` | Routes `/` -> `frontend:80`, `/api` & `/metrics` -> `backend:3000` |
| [`k8s/08-hpa.yaml`](k8s/08-hpa.yaml) | `HorizontalPodAutoscaler/backend-hpa` | Scales `backend` 1–3 replicas at 70% CPU utilization |

Deploy and verify Q1:

```bash
kubectl apply -f k8s/
kubectl rollout status deployment/postgres -n bookstore
kubectl rollout status deployment/backend -n bookstore
kubectl rollout status deployment/frontend -n bookstore
kubectl get pods,svc,pvc,ingress,hpa -n bookstore -o wide
```

Functional API verification (with `kubectl port-forward -n bookstore svc/frontend 8080:80`):

```bash
curl -s http://localhost:8080/health
# {"status":"ok","database":"connected"}

curl -s http://localhost:8080/api/books
# Returns seeded books from PostgreSQL

curl -s -X POST http://localhost:8080/api/orders \
  -H 'Content-Type: application/json' \
  -d '{"bookIds":[1]}'
# {"message":"Demo order accepted","bookIds":[1],"orderId":"ORD-..."}
```

---

## Q2 — Monitoring, Dashboarding & Alerting

### Part A — Prometheus Instrumentation & Scrape Setup

- **Backend instrumentation ([`backend/src/server.js`](backend/src/server.js)):** Uses `prom-client` `collectDefaultMetrics()` (process CPU, memory, heap, event loop) and a custom `Counter` `http_requests_total` with labels `method`, `route`, `status_code` served at `GET /metrics`.
- **Prometheus configuration ([`prometheus/prometheus.yml`](prometheus/prometheus.yml) & [`k8s/monitoring/`](k8s/monitoring/)):**
  - `bookstore-backend` scraping `backend.bookstore.svc.cluster.local:3000/metrics`
  - `kube-state-metrics` scraping `kube-state-metrics.monitoring.svc.cluster.local:8080`
  - `kubernetes-cadvisor` scraping node kubelet cAdvisor via Kubernetes API proxy (`/api/v1/nodes/<node>/proxy/metrics/cadvisor`) using ServiceAccount RBAC
  - `prometheus` self-scrape

Deploy the monitoring stack:

```bash
kubectl apply -f k8s/monitoring/
kubectl rollout status deployment/prometheus -n monitoring
kubectl rollout status deployment/kube-state-metrics -n monitoring
kubectl rollout status deployment/grafana -n monitoring
kubectl get pods,svc -n monitoring -o wide
```

### Required PromQL Queries & Explanations

1. **Query 1 — HTTP request rate:**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   Computes the per-second rate of all HTTP requests averaged over a 5-minute sliding window and sums across all `method`, `route`, and `status_code` label combinations. Observed live value: `~0.99 req/s` during verification traffic.

2. **Query 2 — HTTP requests grouped by status code:**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   Aggregates cumulative HTTP request counts grouped by `status_code` (`200`, `201`, `500`), enabling immediate visibility into successful responses vs. server errors. Observed live values: `status_code="200": 330`, `status_code="201": 17`, `status_code="500": 92`.

3. **Query 3 — CPU usage for containers in the `bookstore` namespace:**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   Calculates total CPU cores consumed by all application containers (`frontend`, `backend`, `postgres`) in the `bookstore` namespace while filtering out cgroup root (`container=""`) and pause (`container="POD"`) containers. Observed live value: `~0.0106 cores`.

---

### Part B — Grafana Dashboard (`Online Bookstore Monitoring`)

Provisioned via [`k8s/monitoring/03-grafana.yaml`](k8s/monitoring/03-grafana.yaml) and [`k8s/monitoring/04-grafana-dashboards-cm.yaml`](k8s/monitoring/04-grafana-dashboards-cm.yaml).
Exported JSON artifacts:
- [`grafana/online-bookstore-monitoring-dashboard.json`](grafana/online-bookstore-monitoring-dashboard.json)
- [`grafana/online-bookstore-monitoring-dashboard-export.json`](grafana/online-bookstore-monitoring-dashboard-export.json)

| Panel | Visualization | Query |
|---|---|---|
| **HTTP Request Rate Over Time** | Time series (`req/s`) | `sum(rate(http_requests_total[5m]))` |
| **HTTP Requests Grouped by Status Code** | Bar Time series | `sum by (status_code) (http_requests_total)` |
| **Backend CPU Usage** | Time series (`cores`) | `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container="backend", container!="POD"}[5m]))` |
| **Backend Pod Availability & Readiness** | Stat | `kube_deployment_status_replicas_available{namespace="bookstore", deployment="backend"}` & `sum(kube_pod_status_ready{namespace="bookstore", pod=~"backend-.*", condition="true"})` |

---

### Part C — Grafana Alerting Rule

- **Rule Name:** `High HTTP 5xx Error Rate` (`uid: bookstore-high-5xx-rate`)
- **Folder / Group:** `Bookstore Alerts` / `bookstore-alerts`
- **Evaluation Interval:** `1m` (`for: 2m` — fires after 2 consecutive minutes)
- **Provisioned Config:** [`grafana/alert-rules.yaml`](grafana/alert-rules.yaml)

**Expressions:**
- **Query A (5xx error percentage):**
  ```promql
  ((sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100
  ```
- **Query C (total traffic rate):**
  ```promql
  sum(rate(http_requests_total[5m]))
  ```
- **Condition E (Math expression):** `$B > 5 && $D > 0.01` (where `$B = last(A)` and `$D = last(C)`).

**False-alert prevention:**
1. `or vector(0)` ensures zero-5xx periods evaluate cleanly to `0%` (`Normal`) instead of `NoData`.
2. `clamp_min(..., 0.001)` prevents division by zero when request rate is `0`.
3. The explicit minimum-traffic guard `$D > 0.01` ensures the alert only fires when active traffic (> 0.01 req/s) is served, preventing false positives during idle periods or single-request noise.

**Controlled Alert Test:**
Repeatedly invoking `GET /api/simulate-error` (HTTP `500`) alongside `GET /api/books` (HTTP `200`) raised the 5xx error ratio above 5% (`~22%–30%` over `[5m]`) with rate `~0.99 req/s`. The alert transitioned `Normal` -> `Pending` (`04:26:20Z`) -> **`Firing` (`Alerting`, `04:28:20Z`)**.

---

## Verification Evidence & Screenshots

All screenshots are stored in [`docs/screenshots/`](docs/screenshots/):

| Evidence | Screenshot |
|---|---|
| Frontend Book Catalogue | [`docs/screenshots/01-frontend-catalogue.png`](docs/screenshots/01-frontend-catalogue.png) |
| Frontend Demo Order Confirmation | [`docs/screenshots/02-frontend-order.png`](docs/screenshots/02-frontend-order.png) |
| Prometheus Targets (`UP`) | [`docs/screenshots/03-prometheus-targets.png`](docs/screenshots/03-prometheus-targets.png) |
| Prometheus Targets (cAdvisor & Prometheus `UP`) | [`docs/screenshots/03b-prometheus-targets-cadvisor.png`](docs/screenshots/03b-prometheus-targets-cadvisor.png) |
| PromQL Query 1 (Request Rate) | [`docs/screenshots/04-promql-query1-request-rate.png`](docs/screenshots/04-promql-query1-request-rate.png) |
| PromQL Query 2 (Status Codes) | [`docs/screenshots/05-promql-query2-status-codes.png`](docs/screenshots/05-promql-query2-status-codes.png) |
| PromQL Query 3 (Container CPU) | [`docs/screenshots/06-promql-query3-container-cpu.png`](docs/screenshots/06-promql-query3-container-cpu.png) |
| Grafana Dashboard (`Online Bookstore Monitoring`) | [`docs/screenshots/07-grafana-dashboard.png`](docs/screenshots/07-grafana-dashboard.png) |
| Grafana Alert Rules List (`Firing`) | [`docs/screenshots/08-grafana-alert-rules.png`](docs/screenshots/08-grafana-alert-rules.png) |
| Grafana Alert Rule Detail (`Firing`) | [`docs/screenshots/09-grafana-alert-detail-firing.png`](docs/screenshots/09-grafana-alert-detail-firing.png) |

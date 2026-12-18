# SSED (AI316B) — End Semester Examination (Set A)

## Deployment and Monitoring of an Online Bookstore

| Field | Details |
|---|---|
| **Student Name** | HIMANI BHATT |
| **University Roll Number** | 202401100300122 |
| **Batch / Section** | CSEAI-B |
| **Course Name & Code** | SSED (AI316B) |
| **Examination** | ESE Set A |
| **Project Title** | Deployment and Monitoring of an Online Bookstore |
| **Forked GitHub Repository** | https://github.com/Himani-0/SSED-ESE-Set-A |
| **Implementation Branch** | `ese-set-a-submission` |
| **Pull Request URL** | https://github.com/atindeRR/SSED-ESE-Set-A/pull/158 |
| **Frontend Docker Image** | `himanibhatt07/bookstore-frontend:v1.0.0` (https://hub.docker.com/r/himanibhatt07/bookstore-frontend) |
| **Backend Docker Image** | `himanibhatt07/bookstore-backend:v1.0.1` (https://hub.docker.com/r/himanibhatt07/bookstore-backend) |
| **Application Access URL** | `http://127.0.0.1:8088` *(local via `kubectl port-forward -n bookstore svc/frontend 8088:80`)* |
| **Prometheus Access URL** | `http://127.0.0.1:9090` *(local via `kubectl port-forward -n monitoring svc/prometheus 9090:9090`)* |
| **Grafana Access URL** | `http://127.0.0.1:3001` *(local via `kubectl port-forward -n monitoring svc/grafana 3001:3000`)* |

---

## 1. Implementation Summary & Architecture

This project deploys the supplied **Online Bookstore** full-stack application (React + Vite frontend, Node.js + Express backend, PostgreSQL 16 database) into Kubernetes (`Minikube v1.39.0` / `Kubernetes v1.37.0` on Apple Silicon ARM64) and monitors it using Prometheus, `kube-state-metrics`, Kubernetes cAdvisor, and Grafana.

### Architecture Overview

- **User Access Layer:** Local browser traffic accesses the frontend at `http://127.0.0.1:8088` via `kubectl port-forward` to `service/frontend` (`NodePort 30080`).
- **Application Layer (`bookstore` namespace):**
  - `frontend` Deployment (`Nginx 1.27 Alpine`) serves the production React SPA and reverse-proxies `/api/`, `/health`, and `/metrics` to `http://backend:3000`.
  - `backend` Deployment (`Node.js 20 Alpine`) connects via Kubernetes Service DNS (`postgres:5432`) using `ConfigMap` (`bookstore-config`) and `Secret` (`postgres-secret`), and exposes `/api/books`, `/api/orders`, `/health`, and `/metrics`.
  - `postgres` Deployment (`postgres:16-alpine`) mounts PersistentVolumeClaim `postgres-pvc` (`1Gi`, `ReadWriteOnce`, `Bound`) at `/var/lib/postgresql/data` with `PGDATA=/var/lib/postgresql/data/pgdata`.
- **Monitoring Layer (`monitoring` namespace):**
  - `prometheus` scrapes `bookstore/backend:3000/metrics`, `kube-state-metrics:8080/metrics`, and Kubernetes `cAdvisor` every `15s`.
  - `grafana` visualizes traffic, HTTP status codes, container CPU usage, and Pod readiness on the **Online Bookstore Monitoring** dashboard and evaluates the **Bookstore High HTTP 5xx Error Rate** alert rule every `30s`.

![GitHub Fork Repository](../screenshots/Q1/01-github-fork.png)
*Figure 1: Forked GitHub repository `Himani-0/SSED-ESE-Set-A` created from `atindeRR/SSED-ESE-Set-A`.*

---

## 2. Q1 — Docker Containerization & Registry Push

### 2.1 Frontend & Backend Dockerfiles
- **Frontend (`frontend/Dockerfile`):** Multi-stage build using `node:20-alpine` (`npm ci` + `npm run build`) and `nginx:1.27-alpine` serving `/usr/share/nginx/html` with `frontend/nginx.conf` reverse-proxying `/api/` to `http://backend:3000/api/` for same-origin requests without CORS issues.
- **Backend (`backend/Dockerfile`):** Lightweight `node:20-alpine` production image running `npm ci --omit=dev` as non-root `USER node`, exposing port `3000` and receiving PostgreSQL configuration via `DATABASE_URL` and environment variables.
- **`.dockerignore` files** exclude `node_modules`, `dist`, `.env`, and `.git` from build contexts.

### 2.2 Multi-Architecture Builds & Docker Hub Verification
Both images were built and pushed with multi-architecture support (`linux/arm64` and `linux/amd64`) using `docker buildx build --push`:
- `himanibhatt07/bookstore-frontend:v1.0.0` (97.2 MB image list, OCI digest `sha256:b7d727cff19481316711b41139c63705ec25dd0379cfb779ae8dde848fcea492`)
- `himanibhatt07/bookstore-backend:v1.0.1` (266 MB image list, OCI digest `sha256:9916cbf7639e31e02dc7bec8307f9f02481...`)

![Docker Hub Repositories](../screenshots/Q1/06-docker-registry-images.png)
*Figure 2: Published `himanibhatt07/bookstore-frontend` and `himanibhatt07/bookstore-backend` repositories on Docker Hub.*

---

## 3. Q1 — Kubernetes Deployment & Verification

### 3.1 Namespace, Deployments, and Services
All application resources were deployed into namespace `bookstore`:
- `deployment/postgres` + `service/postgres` (`ClusterIP 10.97.59.224:5432`)
- `deployment/backend` + `service/backend` (`ClusterIP 10.97.138.94:3000`)
- `deployment/frontend` + `service/frontend` (`NodePort 10.96.67.67:80:30080/TCP`)

All Pods (`postgres`, `backend`, `frontend`) reached `1/1 Running` with `0` restarts (captured verbatim in `evidence/q1-bookstore-resources.log`).

### 3.2 ConfigMap and Secret Management
- `bookstore-config` (`ConfigMap`) provides `PORT=3000`, `POSTGRES_HOST=postgres`, `POSTGRES_PORT=5432`, and `POSTGRES_DB=bookstore`.
- `postgres-secret` (`Secret`) holds `POSTGRES_USER` and `POSTGRES_PASSWORD`. Real credentials are never committed to Git; `k8s/02-secret.example.yaml` provides the safe template.

### 3.3 PostgreSQL PVC & Persistence Verification
- `postgres-pvc` (`1Gi`, `ReadWriteOnce`, `standard`) is `Bound` to `pvc-113716af-6ac5-4db5-927b-8c1b6b6f261b`.
- Persistence test (`evidence/q1-database-persistence.log`): After inserting a third book (`Kubernetes Patterns` by Bilgin Ibryam) and placing demo orders, `pod/postgres` was deleted (`kubectl delete pod -n bookstore -l app=postgres`). Kubernetes recreated `postgres-689bfc97b4-2bgdb`, `backend` stayed `Running` with `0` restarts, and all 3 books and 6 orders remained intact.

### 3.4 Resource Requests/Limits & Health Probes
- `postgres`: requests `100m`/`256Mi`, limits `500m`/`512Mi`; `pg_isready` liveness & readiness probes.
- `backend`: requests `100m`/`128Mi`, limits `500m`/`256Mi`; HTTP `GET /health` readiness & liveness probes verifying `SELECT 1` against PostgreSQL.
- `frontend`: requests `50m`/`64Mi`, limits `250m`/`128Mi`; HTTP `GET /` readiness & liveness probes.

### 3.5 End-to-End Application Verification
- `GET /health` → `HTTP 200` `{"status":"ok","database":"connected"}`
- `GET /api/books` → `HTTP 200` returning all books from PostgreSQL
- `POST /api/orders` (`{"bookIds":[1]}`) → `HTTP 201` `{"message":"Demo order accepted","bookIds":[1],"orderId":"ORD-..."}`
- `GET /api/orders` → `HTTP 200` confirming order persistence in PostgreSQL

![Online Bookstore Homepage](../screenshots/Q1/17-bookstore-homepage.png)
*Figure 3: Online Bookstore homepage loaded via Kubernetes frontend Service.*

![Online Bookstore Catalogue and Book Details](../screenshots/Q1/18-book-catalogue.png)
*Figure 4: Book catalogue loaded from PostgreSQL with interactive Book Details panel.*

![Online Bookstore Demo Order Success](../screenshots/Q1/19-demo-order-success.png)
*Figure 5: Successful demo order placement showing persisted Order ID confirmation banner.*

---

## 4. Q2 — Backend Metrics & Prometheus Monitoring

### 4.1 Backend `/metrics` Instrumentation
`backend/src/server.js` uses `prom-client` (`collectDefaultMetrics()` and `Counter('http_requests_total', ['method', 'route', 'status_code'])`), excluding `/health` and `/metrics` from `http_requests_total` so probes and scrapes do not pollute application traffic metrics, and normalizing unmatched routes to prevent high-cardinality label explosion.

![Backend Metrics Endpoint](../screenshots/Q2/01-backend-metrics-endpoint.png)
*Figure 6: Prometheus-compatible `/metrics` output exposed by the Online Bookstore backend.*

### 4.2 Prometheus Deployment & Target Verification
Prometheus `v2.55.1` and `kube-state-metrics` `v2.13.0` are deployed in the `monitoring` namespace with RBAC permissions (`prometheus` ServiceAccount, ClusterRole, ClusterRoleBinding). All four scrape targets (`bookstore-backend`, `kube-state-metrics`, `kubernetes-cadvisor`, `prometheus`) are verified **UP**.

![Prometheus Targets UP](../screenshots/Q2/03-prometheus-target-up.png)
*Figure 7: Prometheus Targets UI showing `bookstore-backend`, `kube-state-metrics`, and `kubernetes-cadvisor` all UP.*

### 4.3 Mandatory PromQL Queries

1. **HTTP Request Rate:** `sum(rate(http_requests_total[5m]))`
   - Computes per-second rate of completed HTTP requests over a 5-minute rolling window (observed `0.0603 req/s`, peaking at `0.120 req/s`).
2. **HTTP Requests by Status Code:** `sum by (status_code) (http_requests_total)`
   - Aggregates total request counts grouped by HTTP response status code (observed `200: 48`, `201: 4`).
3. **Container CPU Usage (`bookstore` namespace):** `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))`
   - Measures CPU cores consumed by application containers in `bookstore` while excluding root/pause cgroups (observed `0.00943` CPU cores).

![PromQL Query 1 - HTTP Request Rate](../screenshots/Q2/04-promql-http-request-rate.png)
*Figure 8: PromQL Query 1 — `sum(rate(http_requests_total[5m]))`.*

![PromQL Query 2 - Status Code Count](../screenshots/Q2/05-promql-status-code-count.png)
*Figure 9: PromQL Query 2 — `sum by (status_code) (http_requests_total)`.*

![PromQL Query 3 - Container CPU Usage](../screenshots/Q2/06-promql-container-cpu-usage.png)
*Figure 10: PromQL Query 3 — `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))`.*

---

## 5. Q2 — Grafana Dashboard & Alerting

### 5.1 Prometheus Data Source & `Online Bookstore Monitoring` Dashboard
Grafana `11.3.0` is provisioned with Prometheus (`http://prometheus.monitoring.svc.cluster.local:9090`) and the dashboard `monitoring/grafana/dashboard.json` containing all four required panels:
1. **HTTP Request Rate** (`timeseries`, `reqps`)
2. **HTTP Requests by Status Code** (`timeseries`, grouped by `status_code`)
3. **Backend CPU Usage** (`timeseries`, cAdvisor CPU cores for `container="backend"`)
4. **Backend Pod Availability and Readiness** (`stat`, `kube_pod_status_ready` & `kube_deployment_status_replicas_available`)

![Grafana Prometheus Datasource Test](../screenshots/Q2/07-grafana-prometheus-datasource.png)
*Figure 11: Grafana Prometheus data source connection verified (`Successfully queried the Prometheus API`).*

![Grafana Complete Dashboard](../screenshots/Q2/08-grafana-complete-dashboard.png)
*Figure 12: Complete `Online Bookstore Monitoring` Grafana dashboard showing all four live panels.*

![Panel 1 - HTTP Request Rate](../screenshots/Q2/09-grafana-request-rate-panel.png)
*Figure 13: Panel 1 — HTTP Request Rate.*

![Panel 2 - HTTP Requests by Status Code](../screenshots/Q2/10-grafana-status-code-panel.png)
*Figure 14: Panel 2 — HTTP Requests by Status Code.*

![Panel 3 - Backend CPU Usage](../screenshots/Q2/11-grafana-backend-cpu-panel.png)
*Figure 15: Panel 3 — Backend CPU Usage.*

![Panel 4 - Backend Pod Readiness](../screenshots/Q2/12-grafana-pod-readiness-panel.png)
*Figure 16: Panel 4 — Backend Pod Availability and Readiness.*

### 5.2 Alert Rule: `Bookstore High HTTP 5xx Error Rate`
Configured in `monitoring/grafana/alert-rules.yaml`:
- **Evaluation interval:** `30s`
- **Pending period (`for`):** `2m` (2 consecutive minutes)
- **Threshold:** `> 5` (`5%` HTTP 5xx error rate)
- **Minimum-traffic safeguard:** Multiplies by `((sum(rate(http_requests_total[5m])) or vector(0)) >= bool 0.05)` so error rates are evaluated only when total request rate is at least `0.05 req/s` (`>= 15` requests in 5m), avoiding false alerts during zero/low-traffic periods, while `or vector(0)` and `clamp_min(..., 0.001)` prevent `NoData` and division-by-zero errors.

### 5.3 Live Alert Demonstration (`Normal` → `Pending` → `Firing` → `Normal`)
1. Verified initial `Normal` state (`11:00:57`).
2. Temporarily enabled `ENABLE_TEST_ERROR_ENDPOINT=true` on `deployment/backend` and sent 25 controlled HTTP 500 requests to `/api/test-error`.
3. Rule transitioned to `Pending` (`11:02:51`) and after the 2-minute pending window transitioned to `Firing` (`11:04:59`).
4. Disabled `ENABLE_TEST_ERROR_ENDPOINT` (`GET /api/test-error` returned `404`), generated healthy `200 OK` traffic, and verified recovery back to `Normal` (`11:08:23`).

![Alert Rule Configuration](../screenshots/Q2/13-grafana-alert-configuration.png)
*Figure 17: Grafana alert rule configuration showing expression, 30s interval, and >5 threshold.*

![Alert State - Normal](../screenshots/Q2/14-grafana-alert-normal.png)
*Figure 18: Alert rule in initial `Normal` state.*

![Alert State - Pending](../screenshots/Q2/15-grafana-alert-pending.png)
*Figure 19: Alert rule in `Pending` state during the 2-minute evaluation window.*

![Alert State - Firing](../screenshots/Q2/16-grafana-alert-firing.png)
*Figure 20: Alert rule in `Firing` state after exceeding 5% 5xx errors for 2 consecutive minutes.*

![Alert State - Recovery](../screenshots/Q2/17-grafana-alert-recovery.png)
*Figure 21: Alert rule recovered to `Normal` after disabling the test endpoint and restoring healthy traffic.*

---

## 6. Requirement-by-Requirement Audit (100 Marks)

| Question | Requirement | Max Marks | Implementation Path | Verification Procedure | Evidence | Result | Status |
|---|---|---:|---|---|---|---|---|
| Q1 | Frontend & backend Dockerfiles/builds | 6 | `frontend/Dockerfile`, `backend/Dockerfile` | `docker build` & `docker images` | `evidence/q1-docker-images.log` | Multi-stage frontend & Node 20 backend built | PASS |
| Q1 | Image tagging & registry push | 4 | Docker Hub `himanibhatt07` | `docker buildx imagetools inspect` | `screenshots/Q1/06`, `evidence/q1-docker-imagetools.log` | Multi-arch (`arm64` + `amd64`) verified | PASS |
| Q1 | Namespace, Deployments & Services | 10 | `k8s/00`, `04`, `05`, `06` | `kubectl get all -n bookstore` | `evidence/q1-bookstore-resources.log` | All Pods `1/1 Running`, Services ready | PASS |
| Q1 | ConfigMap & Secret | 4 | `k8s/01`, `k8s/02-secret.example.yaml` | `kubectl describe cm,secret` | `evidence/q1-configmap-secret-describe.log` | Mounted via env; no real creds in Git | PASS |
| Q1 | PostgreSQL PVC & persistence | 4 | `k8s/03`, `k8s/04` | Delete Postgres Pod & re-query | `evidence/q1-database-persistence.log` | PVC `Bound`; books & orders persisted | PASS |
| Q1 | NodePort & app connectivity | 4 | `k8s/06`, `frontend/nginx.conf` | Browser + `curl` via `127.0.0.1:8088` | `screenshots/Q1/17..19` | UI loads catalogue & places demo orders | PASS |
| Q1 | Resource requests/limits & probes | 4 | `k8s/04`, `05`, `06` | `kubectl describe deployments` | `evidence/q1-requests-limits-probes.log` | Requests, limits & `/health` probes active | PASS |
| Q1 | Demonstration & deployment evidence | 4 | `screenshots/Q1/`, `evidence/` | End-to-end API & UI test | `screenshots/Q1/19`, `evidence/q1-api-verification.log` | HTTP `200`/`201` responses verified | PASS |
| Q1 | Documentation & submission quality | 4 | `README.md`, `docs/`, PR | Inspect docs & PR | `screenshots/submission/` | Full docs, PDF report & PR | PASS |
| Q2 | Backend metrics & instrumentation | 6 | `backend/src/server.js` | `curl /metrics` | `screenshots/Q2/01`, `evidence/q2-backend-metrics.log` | `http_requests_total` + process metrics | PASS |
| Q2 | Prometheus scrape & target UP | 6 | `prometheus/prometheus.yml`, `monitoring/` | Prometheus `/targets` UI | `screenshots/Q2/03` | All 4 targets `UP` | PASS |
| Q2 | Three PromQL queries & explanation | 8 | `README.md`, Prometheus UI | Execute all 3 queries | `screenshots/Q2/04..06`, `evidence/q2-promql-results.log` | All 3 return real cluster metrics | PASS |
| Q2 | Grafana datasource & dashboard | 15 | `monitoring/grafana/dashboard.json` | DS test + 4-panel dashboard | `screenshots/Q2/07..12` | DS `OK`; all 4 panels populated | PASS |
| Q2 | Alert config & demonstration | 10 | `monitoring/grafana/alert-rules.yaml` | Controlled 5xx error drill | `screenshots/Q2/13..17`, `evidence/alert-demo.log` | `Normal` → `Pending` → `Firing` → `Normal` | PASS |
| Q2 | Documentation & evidence | 5 | `README.md`, `docs/`, `monitoring/` | Verify JSON, YAML, screenshots | `monitoring/grafana/dashboard.json` | Reproducible configs & full evidence | PASS |

---

## 7. Conclusion & Limitations

All Q1 and Q2 requirements have been implemented, deployed in Minikube (`bookstore` and `monitoring` namespaces), and verified end-to-end with live metrics, persistent PostgreSQL storage, and a complete Grafana alerting drill.

**Documented Limitations / Notes:**
1. **Ingress vs. NodePort:** Minikube's `ingress` addon image pull timed out on the local network; therefore `frontend` is exposed via `NodePort` (`30080`) and accessed from macOS via `kubectl port-forward` (`http://127.0.0.1:8088`), as explicitly permitted by the question paper.
2. **Terminal Evidence:** All web UI screenshots (Bookstore, GitHub, Docker Hub, Prometheus, Grafana) are genuine Google Chrome captures; CLI outputs are preserved verbatim in `evidence/*.log` rather than artificially rendered as images.

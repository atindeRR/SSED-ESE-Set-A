# Online Bookstore — Containerization, Kubernetes Deployment & Monitoring

**Examination:** AI316B – System Software Engineering & DevOps (SSED) ESE Set A  
**Student Name:** Tanishka Tyagi  
**University Roll Number:** 202401100300260  
**Official Starter Repository:** https://github.com/atindeRR/SSED-ESE-Set-A  
**Forked Repository:** https://github.com/Tanishkaaa09/SSED-ESE-Set-A  
**Original Question Paper:** [docs/QUESTION_PAPER.md](docs/QUESTION_PAPER.md)

---

## 1. Examination Scope

| Section | Topic | Marks |
|---|---|---:|
| **Q1** | Containerization and Kubernetes Deployment of the Online Bookstore | 50 |
| **Q2** | Monitoring, Dashboarding and Alerting for the Online Bookstore | 50 |
| **Total** | Complete End-to-End Implementation & Verification | **100** |

---

## 2. Project Overview & Objectives

This project containerizes, deploys, and monitors the **Online Bookstore** full-stack application on Kubernetes using the supplied starter baseline (`React + Vite`, `Node.js + Express`, `PostgreSQL`).

Key engineering objectives accomplished:
1. Build optimized, production-ready Docker images (multi-stage Nginx build for the React frontend and lightweight non-root Node 20 Alpine image for the backend) and publish them to Docker Hub.
2. Deploy the entire application stack into an isolated `bookstore` Kubernetes Namespace with `ConfigMap`, `Secret`, `PersistentVolumeClaim`, resource requests/limits, `/health` liveness/readiness probes, `ClusterIP` + `NodePort` Services, `Ingress`, and `HPA`.
3. Persist demo orders in PostgreSQL across backend restarts, PostgreSQL Pod deletions, and Minikube cluster restarts.
4. Instrument and scrape `/metrics` with Prometheus (`monitoring` Namespace), monitor Pod availability via `kube-state-metrics` and container CPU via kubelet cAdvisor, visualize metrics in Grafana (`Online Bookstore Monitoring`), and verify an HTTP 5xx (`>5%` for `2m` with minimum-traffic guard) alert through firing and recovery.

---

## 3. Technology Stack & Architecture

- **Frontend:** React 18.3.1, Vite 5.4.11, Nginx 1.27 Alpine (static bundle + `/api/`, `/health`, `/metrics` reverse proxy)
- **Backend:** Node.js 20 Alpine, Express 4.21.2, `pg` 8.13.1, `prom-client` 15.1.3, `cors` 2.8.5
- **Database:** PostgreSQL 16 Alpine (`postgres:16-alpine`) with 1Gi `PersistentVolumeClaim`
- **Container & Orchestration:** Docker, Docker Compose, Kubernetes (Minikube v1.39.0 / Kubernetes v1.37.0, NGINX Ingress, Metrics Server)
- **Monitoring & Alerting:** Prometheus (`v3.17.0`), `kube-state-metrics` (`v2.13.0`), Kubernetes cAdvisor, Grafana (`v13.4.0`)

---

## 4. Architecture Diagram

```mermaid
flowchart LR
  User["Browser / Client"] -->|"NodePort :30080 / Ingress / :8088"| FESvc["Service: frontend (NodePort 80:30080)"]
  FESvc --> FE["Deployment: frontend (2x Nginx + React/Vite)"]
  FE -->|"proxy_pass /api/ -> http://backend:3000/api/"| BESvc["Service: backend (ClusterIP :3000)"]
  BESvc --> BE["Deployment: backend (2x Node.js Express)"]
  BE -->|"postgres.bookstore.svc.cluster.local:5432"| PGSvc["Service: postgres (ClusterIP :5432)"]
  PGSvc --> PG["Deployment: postgres (postgres:16-alpine)"]
  PG --> PVC["PVC: postgres-pvc (1Gi RWO)"]

  Prom["Prometheus (monitoring ns, NodePort :30090)"] -->|"Scrape /metrics (15s)"| BE
  Prom -->|"Scrape :8080/metrics"| KSM["kube-state-metrics"]
  Prom -->|"Scrape /metrics/cadvisor"| CAdv["Kubelet cAdvisor"]
  Graf["Grafana (monitoring ns, NodePort :30300)"] -->|"PromQL Datasource"| Prom
  Graf -->|"Online Bookstore Monitoring (4 Panels + 5xx Alert)"| User
```

---

## 5. Project Directory Structure

```text
SSED-ESE-Set-A/
├── .env.example
├── .gitignore
├── docker-compose.yml
├── README.md
├── backend/
│   ├── .dockerignore
│   ├── Dockerfile
│   ├── package.json
│   └── src/
│       └── server.js
├── frontend/
│   ├── .dockerignore
│   ├── Dockerfile
│   ├── index.html
│   ├── nginx.conf
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── main.jsx
│       └── style.css
├── k8s/
│   ├── 00-namespace.yaml
│   ├── 01-configmap.yaml
│   ├── 02-secret.yaml
│   ├── 03-database-pvc.yaml
│   ├── 04-database.yaml
│   ├── 05-backend.yaml
│   ├── 06-frontend.yaml
│   ├── 07-ingress.yaml
│   └── 08-hpa.yaml
├── prometheus/
│   └── prometheus.yml
├── monitoring/
│   ├── 00-namespace.yaml
│   ├── kustomization.yaml
│   ├── prometheus/
│   │   ├── prometheus-config.yaml
│   │   └── deployment.yaml
│   ├── kube-state-metrics/
│   │   └── deployment.yaml
│   └── grafana/
│       ├── datasource.yaml
│       ├── dashboard-provider.yaml
│       ├── dashboard-configmap.yaml
│       ├── deployment.yaml
│       ├── dashboards/
│       │   └── online-bookstore-dashboard.json
│       └── alerts/
│           └── bookstore-5xx-alert.yaml
├── docs/
│   └── QUESTION_PAPER.md
└── screenshots/
    ├── 01-bookstore-catalogue.png
    ├── 02-bookstore-demo-order.png
    ├── 03-prometheus-targets.png
    ├── 04-prometheus-promql-queries.png
    ├── 05-grafana-dashboard.png
    ├── 06-grafana-alert-rule.png
    ├── 07-grafana-alert-history.png
    ├── docker-clean-build.txt
    ├── minikube-restart-reproduction.txt
    ├── independent-q1-verification.txt
    ├── independent-q2-alert-cycle.txt
    ├── phase2a-dockerhub-push.txt
    ├── phase2a-dockerhub-pull-verify.txt
    ├── phase2a-k8s-verification.txt
    ├── q1-k8s-and-api-evidence.txt
    ├── q1-persistence-test.txt
    ├── q2-prometheus-and-grafana-api.txt
    └── q2-alert-firing-evidence.txt
```

---

## 6. Docker Implementation (Q1 – Part A)

- **Backend ([backend/Dockerfile](backend/Dockerfile)):** Built on `node:20-alpine`, installs production dependencies (`npm install --omit=dev && npm cache clean --force`), runs under non-root `USER node`, exposes `3000`, and executes `node src/server.js` directly for proper `SIGTERM` signal handling.
- **Frontend ([frontend/Dockerfile](frontend/Dockerfile)):** Multi-stage build using `node:20-alpine` to compile the Vite bundle (`VITE_API_URL=""` so `/api/...` routes through Nginx on the same origin) and `nginx:1.27-alpine` with [frontend/nginx.conf](frontend/nginx.conf) proxying `/api/`, `/health`, and `/metrics` to `http://backend:3000`.
- **`.dockerignore`:** Added in both [backend/.dockerignore](backend/.dockerignore) and [frontend/.dockerignore](frontend/.dockerignore) to exclude `node_modules`, `dist`, `.env`, and `.git`.

### Published Docker Hub Images
| Component | Docker Hub Image | Repository URL |
|---|---|---|
| Backend API | `tanishkatyagii/bookstore-backend:1.0.0` | https://hub.docker.com/r/tanishkatyagii/bookstore-backend |
| Frontend UI | `tanishkatyagii/bookstore-frontend:1.0.0` | https://hub.docker.com/r/tanishkatyagii/bookstore-frontend |

```bash
# Build & tag
docker build -t bookstore-backend:1.0.0 -t tanishkatyagii/bookstore-backend:1.0.0 ./backend
docker build -t bookstore-frontend:1.0.0 -t tanishkatyagii/bookstore-frontend:1.0.0 ./frontend

# Push to Docker Hub
docker push tanishkatyagii/bookstore-backend:1.0.0
docker push tanishkatyagii/bookstore-frontend:1.0.0
```

---

## 7. Kubernetes Implementation (Q1 – Part B)

| Resource | File | Key Configuration |
|---|---|---|
| Namespace | [k8s/00-namespace.yaml](k8s/00-namespace.yaml) | `bookstore` |
| ConfigMap | [k8s/01-configmap.yaml](k8s/01-configmap.yaml) | `PORT=3000`, `DB_HOST=postgres.bookstore.svc.cluster.local`, `DB_PORT=5432`, `DB_NAME=bookstore` |
| Secret | [k8s/02-secret.yaml](k8s/02-secret.yaml) | `POSTGRES_USER`, `POSTGRES_PASSWORD` (Opaque Secret) |
| PVC | [k8s/03-database-pvc.yaml](k8s/03-database-pvc.yaml) | `postgres-pvc`, `1Gi`, `ReadWriteOnce`, `standard` StorageClass |
| Database | [k8s/04-database.yaml](k8s/04-database.yaml) | `postgres:16-alpine` (`Recreate` strategy, `pg_isready` probes, `ClusterIP :5432`) |
| Backend | [k8s/05-backend.yaml](k8s/05-backend.yaml) | `tanishkatyagii/bookstore-backend:1.0.0` (`replicas: 2`, `imagePullPolicy: Always`, requests `100m/128Mi`, limits `300m/256Mi`, `/health` liveness & readiness probes, `ClusterIP :3000`) |
| Frontend | [k8s/06-frontend.yaml](k8s/06-frontend.yaml) | `tanishkatyagii/bookstore-frontend:1.0.0` (`replicas: 2`, `imagePullPolicy: Always`, requests `50m/64Mi`, limits `200m/128Mi`, `NodePort 80:30080`) |
| Ingress | [k8s/07-ingress.yaml](k8s/07-ingress.yaml) | NGINX Ingress routing `bookstore.local` (`/api` -> `backend:3000`, `/` -> `frontend:80`) |
| HPA | [k8s/08-hpa.yaml](k8s/08-hpa.yaml) | Scales `backend` (`2`–`5` replicas at `70%` CPU utilization) |

---

## 8. Application Functionality & Database Persistence

Enhancements made in [backend/src/server.js](backend/src/server.js) and [frontend/src/main.jsx](frontend/src/main.jsx) while preserving starter routes and architecture:
- **`GET /health`:** Executes `SELECT 1` against PostgreSQL and returns `200 {"status":"ok","database":"connected"}` (or `503` if DB is unreachable).
- **`GET /api/books` & `POST /api/books`:** Seeds 4 starter books on first launch, serves the catalogue, and validates `title`, `author`, and non-negative finite `price`.
- **`POST /api/orders` & `GET /api/orders`:** Validates `bookIds`, computes `totalAmount` from PostgreSQL prices, and persists orders in the `orders` table (`ORD-...`).
- **Connection & Shutdown Resilience:** Startup DB retry loop (`15` attempts), `pool.on('error')` idle-socket handler (prevents Node crashes when the Postgres Pod restarts), and `SIGTERM`/`SIGINT` graceful shutdown.
- **`GET /api/simulate-error`:** Controlled HTTP `500` endpoint used to test 5xx alerting without breaking `/health` readiness.

---

## 9. Monitoring & PromQL Queries (Q2 – Part A)

- **Backend `/metrics`:** Exposes `prom-client` default/process metrics (`process_cpu_seconds_total`, `nodejs_version_info`, memory/GC metrics), `http_requests_total` (`method`, `route`, `status_code`), and `http_request_duration_seconds` histogram.
- **Prometheus ([prometheus/prometheus.yml](prometheus/prometheus.yml), [monitoring/prometheus/](monitoring/prometheus/)):** Deployed in `monitoring` namespace with RBAC (`ClusterRole` + `ServiceAccount`) scraping:
  - `bookstore-backend` endpoints (`backend.bookstore.svc.cluster.local:3000/metrics`) every `15s`
  - `kube-state-metrics` (`kube-state-metrics.monitoring.svc.cluster.local:8080`)
  - `kubernetes-cadvisor` (`/api/v1/nodes/<node>/proxy/metrics/cadvisor`)

### Required PromQL Queries
| # | Query | What It Measures | Observed Live Result |
|---:|---|---|---|
| 1 | `sum(rate(http_requests_total[5m]))` | Total HTTP requests per second averaged over 5 minutes across all `backend` Pods | `0.7283` req/s |
| 2 | `sum by (status_code) (http_requests_total)` | Cumulative HTTP responses broken down by HTTP status code (`200`, `201`, `400`, `500`, `503`) | `200: 57`, `201: 1` (post-rollout); `1.57K` / `45` (load test) |
| 3 | `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))` | Aggregate CPU cores consumed over 5 minutes by application containers in `bookstore` | `0.0494` cores |

---

## 10. Grafana Dashboard (Q2 – Part B)

- **Provisioned Datasource:** [monitoring/grafana/datasource.yaml](monitoring/grafana/datasource.yaml) (`Prometheus`, `uid: prometheus`, `http://prometheus.monitoring.svc.cluster.local:9090`).
- **Dashboard Name:** `Online Bookstore Monitoring` (`uid: online-bookstore-monitoring`).
- **Exported JSON:** [monitoring/grafana/dashboards/online-bookstore-dashboard.json](monitoring/grafana/dashboards/online-bookstore-dashboard.json) (mounted via [monitoring/grafana/dashboard-configmap.yaml](monitoring/grafana/dashboard-configmap.yaml) and [monitoring/grafana/dashboard-provider.yaml](monitoring/grafana/dashboard-provider.yaml)).

| Panel | Visualization | Purpose & Query |
|---|---|---|
| 1. HTTP Request Rate Over Time | Time series | Tracks `sum(rate(http_requests_total[5m]))` and per-route `sum by (method, route) (rate(http_requests_total[5m]))` |
| 2. HTTP Requests by Status Code | Bar gauge | Compares `sum by (status_code) (http_requests_total)` across `2xx`/`4xx`/`5xx` |
| 3. Backend CPU Usage | Time series | Displays namespace CPU (`container_cpu_usage_seconds_total`) and per-Pod backend CPU |
| 4. Backend Pod Availability / Readiness | Stat | Tracks `kube_deployment_status_replicas_available` (`2`) and Ready `backend` Pods (`2`) |

---

## 11. Grafana Alerting (Q2 – Part C)

Provisioned in [monitoring/grafana/alerts/bookstore-5xx-alert.yaml](monitoring/grafana/alerts/bookstore-5xx-alert.yaml):
- **Rule Name:** `Online Bookstore High HTTP 5xx Error Rate` (`Bookstore Alerts` / `bookstore-alerts`)
- **Evaluation Interval / Pending Duration:** Every `30s`, `for: 2m`
- **PromQL Expression (with Minimum Traffic Guard):**
  ```promql
  (
    (
      sum(rate(http_requests_total{status_code=~"5.."}[5m]))
      /
      sum(rate(http_requests_total[5m]))
    ) * 100
  ) and (sum(increase(http_requests_total[5m])) >= 10)
  ```
- **Threshold & False-Alert Prevention:** Triggers when `> 5%` for 2 consecutive minutes. When total requests in `[5m]` are `< 10` or no 5xx responses exist, the expression yields empty (`NoData`), mapped via `noDataState: OK` to `Normal`.
- **Verified Firing & Recovery Cycle:** Sending `45` requests to `/api/simulate-error` drove `Normal -> Pending (13.53%) -> Alerting (9.72% at 2m)`. Stopping errors and sending `1,000` healthy `GET /api/books` requests diluted errors to `4.52% (< 5%)` and recovered the alert to `Normal`.

---

## 12. Fresh Local Setup Instructions

```bash
# 1. Clone the fork
git clone https://github.com/Tanishkaaa09/SSED-ESE-Set-A.git
cd SSED-ESE-Set-A

# 2. Start Minikube with Metrics Server and Ingress
minikube start --driver=docker --cpus=2 --memory=3072
minikube addons enable metrics-server
minikube addons enable ingress

# 3. Deploy Q1 (bookstore) & Q2 (monitoring)
kubectl apply -f k8s/
kubectl apply -k monitoring/

kubectl rollout status deployment/postgres -n bookstore
kubectl rollout status deployment/backend -n bookstore
kubectl rollout status deployment/frontend -n bookstore
kubectl rollout status deployment/prometheus -n monitoring
kubectl rollout status deployment/kube-state-metrics -n monitoring
kubectl rollout status deployment/grafana -n monitoring

# 4. Port-forward locally (uses 8088 to avoid Windows host port 8080 conflicts)
kubectl port-forward -n bookstore svc/frontend 8088:80
kubectl port-forward -n bookstore svc/backend 3000:3000
kubectl port-forward -n monitoring svc/prometheus 9090:9090
kubectl port-forward -n monitoring svc/grafana 3030:3000
```

---

## 13. Verification Checklist & Observed Test Results

| Check | Command / Action | Observed Result |
|---|---|---|
| Clean Docker builds | `docker build --no-cache` (backend & frontend) | Passed (`206MB` & `73.8MB`) |
| Docker Hub push & pull | `docker push` + `docker manifest inspect` + `docker pull` | Passed (`tanishkatyagii/bookstore-*:1.0.0`) |
| Kubernetes resources | `kubectl get all,pvc,cm,secret,ingress -n bookstore` | All Pods `Running`/`Ready`, `postgres-pvc` `Bound` |
| App & order persistence | `POST /api/orders` -> delete `backend` Pods -> delete `postgres` Pod -> `minikube stop/start` | All `7` orders persisted; `backend` Pods stayed `RESTARTS: 0` |
| Prometheus targets | `http://127.0.0.1:9090/targets` | `bookstore-backend` (`2/2 up`), `kube-state-metrics` (`1/1 up`), `kubernetes-cadvisor` (`1/1 up`) |
| Grafana dashboard | `http://127.0.0.1:3030` (`admin`/`admin`) | All 4 panels rendered real data (`0` No-Data panels) |
| Alert firing & recovery | `45x /api/simulate-error` -> `1000x /api/books` | `Normal -> Pending -> Alerting (2m) -> Normal` |

---

## 14. Screenshots & Evidence

### Online Bookstore Catalogue & Demo Order
![Online Bookstore Catalogue](screenshots/01-bookstore-catalogue.png)
![Online Bookstore Demo Order](screenshots/02-bookstore-demo-order.png)

### Prometheus Targets & PromQL Queries
![Prometheus Targets UP](screenshots/03-prometheus-targets.png)
![Prometheus PromQL Queries](screenshots/04-prometheus-promql-queries.png)

### Grafana Dashboard (`Online Bookstore Monitoring`) & Alert Rule History
![Grafana Dashboard](screenshots/05-grafana-dashboard.png)
![Grafana Alert Rule](screenshots/06-grafana-alert-rule.png)
![Grafana Alert State History](screenshots/07-grafana-alert-history.png)

CLI Evidence Logs:
- [docker-clean-build.txt](screenshots/docker-clean-build.txt)
- [phase2a-dockerhub-push.txt](screenshots/phase2a-dockerhub-push.txt)
- [phase2a-dockerhub-pull-verify.txt](screenshots/phase2a-dockerhub-pull-verify.txt)
- [phase2a-k8s-verification.txt](screenshots/phase2a-k8s-verification.txt)
- [minikube-restart-reproduction.txt](screenshots/minikube-restart-reproduction.txt)
- [independent-q1-verification.txt](screenshots/independent-q1-verification.txt)
- [independent-q2-alert-cycle.txt](screenshots/independent-q2-alert-cycle.txt)

---

## 15. Submission Links & Local URLs

- **GitHub Fork:** https://github.com/Tanishkaaa09/SSED-ESE-Set-A
- **Pull Request:** https://github.com/atindeRR/SSED-ESE-Set-A/pull/86
- **Docker Hub Backend:** https://hub.docker.com/r/tanishkatyagii/bookstore-backend
- **Docker Hub Frontend:** https://hub.docker.com/r/tanishkatyagii/bookstore-frontend
- **Local Access URLs (when port-forwarded):**
  - Frontend: `http://127.0.0.1:8088` (NodePort `:30080`)
  - Backend `/health` & `/metrics`: `http://127.0.0.1:3000/health`, `http://127.0.0.1:3000/metrics`
  - Prometheus: `http://127.0.0.1:9090` (NodePort `:30090`)
  - Grafana: `http://127.0.0.1:3030` (NodePort `:30300`, `admin`/`admin`)

---

## 16. Troubleshooting

- **Docker Hub `429 Too Many Requests` inside Minikube:** Pre-load base images (`minikube image load postgres:16-alpine prom/prometheus:v3.17.0 grafana/grafana:13.4.0`) with `imagePullPolicy: IfNotPresent`.
- **Host Port `8080` Conflict on Windows:** Oracle XE listens on `127.0.0.1:8080`; `docker-compose.yml` uses `8081:80` and Kubernetes port-forward uses `8088:80`.
- **BusyBox `wget localhost` in Alpine:** Alpine `wget` resolves `localhost` to `::1` while Express binds `0.0.0.0`; probe `127.0.0.1` instead.
- **Grafana Alert in `NoData`:** Confirm `>= 10` total HTTP requests in the `[5m]` window and at least one `5xx` error.

---

## 17. Final Q1 & Q2 Deliverables Checklist

- [x] Multi-stage frontend & optimized backend Dockerfiles + `.dockerignore`
- [x] Published Docker Hub images (`tanishkatyagii/bookstore-backend:1.0.0`, `tanishkatyagii/bookstore-frontend:1.0.0`)
- [x] Complete `k8s/` manifests (`Namespace`, `ConfigMap`, `Secret`, `PVC`, `Deployments`, `Services`, `Ingress`, `HPA`)
- [x] PostgreSQL order persistence verified across Pod & Minikube restarts
- [x] Prometheus `/metrics` instrumentation (`http_requests_total`, `http_request_duration_seconds`, process metrics)
- [x] Prometheus scrape configuration & `UP` verification + 3 PromQL queries
- [x] Grafana datasource, `Online Bookstore Monitoring` 4-panel dashboard & JSON export
- [x] Grafana 5xx alert rule (`>5%` for `2m` with min-traffic guard) firing & recovery verified
- [x] Genuine screenshots, logs, and comprehensive `README.md`

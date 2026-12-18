# SSED End-Semester Examination — Implementation & Verification Report (Set A)

**Student Name:** Shashank Raj  
**University Roll Number:** `2400291520225`  
**GitHub Username:** `TechShashank7`  
**Fork Repository:** https://github.com/TechShashank7/SSED-ESE  
**Upstream Repository:** https://github.com/atindeRR/SSED-ESE-Set-A  
**Pull Request:** Target `atindeRR/SSED-ESE-Set-A` (`main`) ← `TechShashank7/SSED-ESE` (`main`)  

---

## 1. Exact Changes Made

| Area | Files Created / Modified | Summary of Implementation |
| :--- | :--- | :--- |
| **Backend Application** | `backend/src/server.js`, `backend/package-lock.json`, `backend/Dockerfile`, `backend/.dockerignore` | Added `initDbWithRetry()`, `pool.on('error')` idle-client resilience, `/health` DB query, gated `ENABLE_DEMO_ERROR` endpoint (off by default), npm lockfile, and `node:20-alpine` non-root Dockerfile. |
| **Frontend Application** | `frontend/src/main.jsx`, `frontend/vite.config.js`, `frontend/nginx.conf`, `frontend/package-lock.json`, `frontend/Dockerfile`, `frontend/.dockerignore` | Switched API base to relative `/api/...` through Nginx proxy (retaining Vite dev proxy), added `#order-status` feedback and `/healthz` probe endpoint, generated lockfile, and created multi-stage `node:20-alpine` → `nginx:alpine` Dockerfile. |
| **Local Compose** | `docker-compose.yml` | Added reproducible local compose definition for `db`, `backend`, and `frontend`. |
| **Q1 Kubernetes Manifests** | `k8s/00-namespace.yaml` .. `k8s/06-frontend.yaml` | Implemented `bookstore` namespace, ConfigMap, Secret (disposable exam creds), `1Gi` `postgres-pvc`, `postgres` Deployment/Service (`PGDATA` subdir + `Recreate`), `backend` Deployment/Service (`initContainer`, `DATABASE_URL` via Service DNS, resource requests/limits, `/health` probes), and `frontend` Deployment/NodePort `30080` Service. |
| **Q2 Prometheus Monitoring** | `prometheus/prometheus.yml`, `k8s/monitoring/00-namespace.yaml`, `01-prometheus-rbac.yaml`, `02-prometheus.yaml` | Deployed Prometheus in `monitoring` with RBAC + TLS/token auth scraping `backend.bookstore.svc.cluster.local:3000/metrics` and kubelet cAdvisor (`/api/v1/nodes/<node>/proxy/metrics/cadvisor`). |
| **Q2 Grafana & Alerting** | `grafana/provisioning/...`, `grafana/dashboards/online-bookstore-monitoring.json`, `k8s/monitoring/03-grafana.yaml`, `03a-grafana-configmaps.yaml` | Provisioned Prometheus datasource, **Online Bookstore Monitoring** dashboard (4 panels), and Grafana-managed alert rule **High HTTP 5xx Error Rate (>5% for 2m)** with minimum-traffic guard (`$A > 5 && $B > 0.05`). |
| **Evidence & Documentation** | `screenshots/*`, `evidence/*`, `README.md`, `EXAM_IMPLEMENTATION_REPORT.md` | Saved genuine build, registry, cluster, browser, PromQL, dashboard, and alert firing/recovery evidence. |

---

## 2. Mapping Against Official Marking Scheme (100 Marks)

### Q1 — Containerization & Kubernetes Deployment (50 Marks)

| Criterion | Marks | Status | Verified Evidence |
|---|---:|:---:|---|
| Frontend & backend Dockerfiles/builds | 6 | **Done** | `backend/Dockerfile`, `frontend/Dockerfile`, `evidence/01-docker-build.txt` |
| Image tagging & registry push | 4 | **Done** | `techshashank7/bookstore-backend:1.0.1` (`:1.0.0`, `:latest`) & `bookstore-frontend:1.0.0` (`:latest`), `evidence/02-registry-images.json` |
| Namespace, Deployments & Services | 10 | **Done** | `bookstore` ns; `postgres`, `backend`, `frontend` Deployments & Services (`evidence/03-k8s-all-final.txt`, `evidence/04-k8s-services.txt`) |
| ConfigMap and Secret | 4 | **Done** | `k8s/01-configmap.yaml`, `k8s/02-secret.yaml`, `DATABASE_URL` assembled via env expansion |
| PostgreSQL PVC & persistence | 4 | **Done** | `postgres-pvc` `Bound` (`1Gi`), verified 3rd book survived Pod deletion (`evidence/05-k8s-pvc.txt`, `evidence/05b-postgres-persistence-check.txt`) |
| Ingress/NodePort & app connectivity | 4 | **Done** | NodePort `30080` + port-forward `http://localhost:8081`, browser loaded books & placed demo order (`screenshots/06-bookstore-frontend.png`, `07-demo-order.png`) |
| Resource requests/limits & health probes | 4 | **Done** | Requests/limits on `frontend`, `backend`, `postgres`; `/health` liveness & readiness probes on `backend` |
| Demonstration & deployment evidence | 4 | **Done** | Full CLI + browser evidence in `evidence/` & `screenshots/` |
| Documentation & submission quality | 4 | **Done** | `README.md`, `EXAM_IMPLEMENTATION_REPORT.md` |

### Q2 — Monitoring, Dashboarding & Alerting (50 Marks)

| Criterion | Marks | Status | Verified Evidence |
|---|---:|:---:|---|
| Backend metrics endpoint & instrumentation | 6 | **Done** | `prom-client` default + `http_requests_total` at `/metrics` (`screenshots/08-backend-metrics.png`, `evidence/08-backend-metrics-sample.txt`) |
| Prometheus scrape config & target verification | 6 | **Done** | `bookstore-backend`, `kubernetes-cadvisor`, `prometheus` all `UP` (`screenshots/09-prometheus-targets.png`, `evidence/09-prometheus-targets.json`) |
| Three PromQL queries & interpretation | 8 | **Done** | Request rate (`0.285/s`), status code breakdown (`200`, `201`, `400`, `404`, `503`), bookstore namespace CPU (`0.00646` cores) (`screenshots/10..12*.png`, `evidence/10..12*.json`) |
| Grafana data source & dashboard panels | 15 | **Done** | **Online Bookstore Monitoring** with 4 panels displaying real data (`screenshots/13-grafana-dashboard.png`, `evidence/grafana-dashboard-exported.json`) |
| Alert rule configuration & demonstration | 10 | **Done** | `High HTTP 5xx Error Rate (>5% for 2m)` with `$A > 5 && $B > 0.05` guard; demonstrated `inactive -> pending (t+41s) -> firing (t+163s) -> inactive` (`screenshots/14..16*.png`, `evidence/15*`) |
| Documentation & evidence | 5 | **Done** | Organized `screenshots/`, `evidence/`, `README.md`, and this report |

---

## 3. Access URLs & Registry Links

- **Online Bookstore Frontend (Local Port-Forward):** `http://localhost:8081` *(NodePort `30080`)*
- **Prometheus UI (Local Port-Forward):** `http://localhost:9090` *(NodePort `30090`)*
- **Grafana UI (Local Port-Forward):** `http://localhost:3000` *(NodePort `30030`, login `admin` / `bookstore-exam`)*
- **Docker Hub Backend:** https://hub.docker.com/r/techshashank7/bookstore-backend
- **Docker Hub Frontend:** https://hub.docker.com/r/techshashank7/bookstore-frontend
- **GitHub Fork:** https://github.com/TechShashank7/SSED-ESE

---

## 4. Screenshots & Evidence Inventory

### Screenshots (`screenshots/`)
- `06-bookstore-frontend.png` — Loaded Campus Bookstore catalogue in browser (`http://localhost:8081/`)
- `07-demo-order.png` — Successful demo order confirmation (`ORD-1797568638719`)
- `08-backend-metrics.png` — Backend `/metrics` output via Nginx reverse proxy
- `09-prometheus-targets.png` — Prometheus Targets page (`bookstore-backend`, `kubernetes-cadvisor`, `prometheus` all `UP`)
- `10-promql-request-rate.png` — `sum(rate(http_requests_total[5m]))`
- `11-promql-status-codes.png` — `sum by (status_code) (http_requests_total)`
- `12-promql-namespace-cpu.png` — `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))`
- `13-grafana-dashboard.png` — Complete **Online Bookstore Monitoring** Grafana dashboard
- `14-grafana-alert-rule.png` — Alert rule configuration, condition, 2m pending duration, and `Normal` state
- `15-grafana-alert-firing.png` — Alert rule in `Firing` state (`1 Firing`)
- `15a-grafana-alert-firing-graphs.png` — Alert rule `Firing` state with Query A (~28-30%) & Query B (~3.0 req/s) graphs
- `15b-grafana-alert-firing-list.png` — Grafana Alerting list showing active `Firing` alert
- `16-grafana-alert-recovered.png` — Alert rule recovered back to `Normal` after reverting `ENABLE_DEMO_ERROR`

### Command & API Evidence (`evidence/`)
- `01-docker-build.txt`, `01-docker-images.txt` — Docker build logs and local image list
- `02-registry-images.json` — Docker Hub v2 API tag and digest verification
- `03-k8s-all.txt`, `03-k8s-pods.txt`, `03-k8s-all-final.txt`, `03-monitoring-all.txt` — Kubernetes Pod, Deployment, ReplicaSet, ConfigMap, Secret states
- `04-k8s-services.txt`, `05-k8s-pvc.txt`, `05b-postgres-persistence-check.txt` — Services, Endpoints, PVC `Bound`, and persistence across Pod deletion
- `08-backend-metrics-sample.txt` — Sample Prometheus metrics from `/metrics`
- `09-prometheus-targets.json`, `10-promql-request-rate.json`, `11-promql-status-codes.json`, `12-promql-namespace-cpu.json` — Prometheus API outputs
- `grafana-dashboard-exported.json`, `grafana-alert-rule-exported.json` — Exported Grafana dashboard and alert rule JSON
- `15-alert-transition-log.txt`, `15-grafana-alert-firing.json`, `15c-grafana-alert-recovered.json` — Alert transition timeline and state snapshots

---


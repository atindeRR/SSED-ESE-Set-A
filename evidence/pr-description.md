# Pull Request — SSED ESE Set A (Online Bookstore)

- **Name:** Shreya Mittal
- **Roll Number:** 240
- **University:** KIET
- **Project Title:** Containerization, Kubernetes Deployment, Prometheus Monitoring, and Grafana Alerting for an Online Bookstore
- **Forked Repository:** https://github.com/Shreya-82/SSED-ESE-Set-A
- **Target Repository:** https://github.com/atindeRR/SSED-ESE-Set-A

## Application & Deployment Details
- **Application URL (Kubernetes NodePort / Port-Forward):** `http://localhost:18085` (via `kubectl port-forward -n bookstore svc/frontend 18085:80`, backed by `NodePort 80:30085/TCP` in `bookstore`)
- **Prometheus URL:** `http://localhost:19090` (`NodePort 9090:30090/TCP` in `monitoring`)
- **Grafana URL:** `http://localhost:13001` (`NodePort 3000:30300/TCP` in `monitoring`)

## Summary of Completed Implementation

### 1. Application & Docker Implementation (Q1)
- Completed PostgreSQL persistence (`orders` and `order_items` tables, `GET /api/orders`, transactional `POST /api/orders`, `GET /api/books/:id`, DB-backed `GET /health`, and `pg.Pool` error handling) in `backend/src/server.js`.
- Enhanced React frontend (`frontend/src/main.jsx`, `frontend/src/style.css`, `frontend/nginx.conf`, `frontend/vite.config.js`) with book details view, loading/error banners, order history list, and Kubernetes-ready relative `/api` reverse-proxy routing.
- Built multi-stage non-root frontend image (`shreyamittal28/bookstore-frontend:v1`, `node:22-alpine` -> `nginxinc/nginx-unprivileged:1.27-alpine`, pushed & manifest-verified on Docker Hub) and non-root Alpine backend image (`shreyamittal28/bookstore-backend:v1`, `node:22-alpine`, pushed & manifest-verified on Docker Hub at `sha256:f3eaeb2ceb7a8bac7b089ffc0d5fe50bfaf0e3391d1896321343b014cdc03a48`).

### 2. Kubernetes Deployment (Q1)
- Created `k8s/` manifests for Namespace (`bookstore`), ConfigMap (`bookstore-config`), gitignored Secret setup (`k8s/secret.env.example`), PersistentVolumeClaim (`postgres-pvc`, `1Gi`, `standard`), Deployments & ClusterIP Services (`postgres`, `backend`), and Frontend `NodePort` (`80:30085`).
- Configured CPU/memory requests & limits on all Deployments and `/health` / `pg_isready` readiness and liveness probes.
- Verified end-to-end order creation and PostgreSQL PVC persistence across forced PostgreSQL Pod deletion/restart.

### 3. Prometheus Configuration & PromQL (Q2)
- Instrumented Express in `backend/src/metrics.js` (`http_requests_total`, `http_request_duration_seconds`, `bookstore_app_info`, `collectDefaultMetrics()`, `/metrics` self-scrape exclusion, controlled `GET /api/debug/error`).
- Deployed Prometheus (`prom/prometheus:v3.2.1`) in `monitoring` with RBAC (`monitoring/prometheus/rbac.yaml`) scraping `bookstore-backend` and `kubernetes-cadvisor` (kubelet `/metrics/cadvisor`).
- Verified all 3 targets `UP` and executed all 3 assignment PromQL queries (`sum(rate(http_requests_total[5m]))`, `sum by (status_code) (http_requests_total)`, `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))`).

### 4. Grafana Dashboard & Alerting (Q2)
- Deployed Grafana (`grafana/grafana:11.5.2`) in `monitoring` connected to `http://prometheus.monitoring.svc.cluster.local:9090`.
- Provisioned & exported the 4-panel **Online Bookstore Monitoring** dashboard (`monitoring/grafana/dashboards/online-bookstore-monitoring.json`): HTTP Request Rate, HTTP Requests by Status Code, Backend CPU Usage, and Backend Pod Availability / Readiness.
- Provisioned **Online Bookstore - High HTTP 5xx Error Rate** (`monitoring/grafana/alerting-configmap.yaml`, `> 5%` for `2m` pending, `30s` evaluation interval, minimum-traffic guard `$B > 0.05`, `noDataState: OK`, `execErrState: Error`) and verified live transitions: `Normal` -> `Pending` -> `Firing` (after 2m) -> `Normal` recovery.

### 5. Verification Summary
- Q1 audit & live outputs: [`evidence/q1-verification.md`](evidence/q1-verification.md)
- Q2 audit & live outputs: [`evidence/q2-verification.md`](evidence/q2-verification.md)
- Alerting lifecycle trace: [`evidence/alerting-verification.md`](evidence/alerting-verification.md)
- Screenshots & command outputs: [`evidence/README.md`](evidence/README.md), [`evidence/command-outputs.md`](evidence/command-outputs.md)

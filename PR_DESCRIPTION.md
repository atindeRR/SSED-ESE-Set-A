## Student & Deployment Details

- **Name:** Atharv Tayal
- **University Roll Number:** `202401100300078`
- **Forked Repository:** https://github.com/Atharv-Tayal-13/SSED-ESE-Set-A
- **Docker Hub Images:**
  - Backend: `atharv0452/bookstore-backend:1.0.0` (and `:latest`)
  - Frontend: `atharv0452/bookstore-frontend:1.0.0` (and `:latest`)
- **Application URLs (Local Kind Cluster):**
  - Frontend (Ingress): `http://localhost/`
  - Frontend (NodePort): `http://localhost:30080/`
  - Prometheus: `http://localhost:30090/targets`
  - Grafana: `http://localhost:30300/d/online-bookstore-monitoring/online-bookstore-monitoring` (`admin` / `admin`)

## Summary of Completed Tasks

### Q1 — Containerization & Kubernetes Deployment
- Created multi-stage optimized `backend/Dockerfile` (`node:20-alpine`, non-root user) and `frontend/Dockerfile` (`node:20-alpine` Vite build -> `nginx:1.27-alpine`).
- Updated `backend/src/server.js` with database connection retry logic and flexible env var support, and updated `frontend/src/main.jsx` so production builds use relative `/api/...` paths proxied by Nginx (`frontend/nginx.conf`).
- Built, tagged, and pushed both images to Docker Hub (`atharv0452/bookstore-backend:1.0.0`, `atharv0452/bookstore-frontend:1.0.0`).
- Created standard Kubernetes manifests in `k8s/` for Namespace `bookstore`, ConfigMap (`bookstore-config` using Service DNS `postgres.bookstore.svc.cluster.local`), Secret (`bookstore-secret`), 1Gi PVC (`postgres-pvc`), PostgreSQL/Backend/Frontend Deployments and Services, resource requests/limits, `/health` liveness & readiness probes, NGINX Ingress, and HPA.
- Verified all Pods `Running` (`1/1`), PVC `Bound`, Ingress/NodePort accessibility, book catalogue retrieval (`GET /api/books`), and demo order placement (`POST /api/orders`).

### Q2 — Monitoring, Dashboarding & Alerting
- Verified `prom-client` metrics at `/metrics` (`http_requests_total` + Node.js default metrics).
- Configured `prometheus/prometheus.yml` and deployed Prometheus, `kube-state-metrics`, and Grafana in the `monitoring` namespace (`monitoring/`).
- Verified all 4 Prometheus scrape targets (`bookstore-backend`, `kube-state-metrics`, `kubernetes-cadvisor`, `prometheus`) are `UP`.
- Executed and documented all 3 required PromQL queries with live cluster data.
- Provisioned and exported the **Online Bookstore Monitoring** Grafana dashboard (`grafana/online-bookstore-monitoring.json`) with HTTP request rate, status code breakdown, backend CPU usage, backend pod readiness, and 5xx error percentage panels.
- Configured and exported the Grafana alert rule **High HTTP 5xx Error Rate (> 5%)** (`grafana/alert-rule.yaml`) with a `30s` evaluation interval, `2m` pending duration, and minimum-traffic guard (`> 0.05 req/s`), and demonstrated it transitioning to **Firing** under controlled HTTP 500 test traffic.
- Added complete documentation and verification screenshots in `README.md` and `screenshots/`.

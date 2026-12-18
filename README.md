# SSED (AI316B) End-Semester Practical Examination — Online Bookstore (Set A)

## Student Details
- **Name:** Vibhor Gupta
- **Roll Number:** 202401100300277
- **Section:** AI - D
- **Fork Repository:** https://github.com/vibhorg62/SSED-ESE-Vibhor_Gupta *(verify your exact fork URL)*

## Docker Hub Images
- **Frontend (`1.0.0`):** https://hub.docker.com/r/vibhorgupta01/bookstore-frontend (`vibhorgupta01/bookstore-frontend:1.0.0`)
- **Backend (`1.0.0`):** https://hub.docker.com/r/vibhorgupta01/bookstore-backend (`vibhorgupta01/bookstore-backend:1.0.0`)

## Deployment & Application URL Details
- **Cluster:** Local Kubernetes Cluster (Docker Desktop Kubernetes)
- **Application Namespace:** `bookstore` (`postgres`, `backend`, `frontend` Deployments; `1Gi` Bound PostgreSQL PVC `postgres-pvc`; ClusterIP Services for `postgres` & `backend`; NodePort `30080` Service for `frontend`; Ingress `07-ingress.yaml`; HPA `08-hpa.yaml`)
- **Monitoring Namespace:** `monitoring` (Prometheus `v2.54.1` and Grafana `11.2.0` deployed via Kubernetes manifests in `k8s/09-monitoring.yaml`)
- **Application & Monitoring URLs:**
  - **Bookstore Frontend (Port-forward):** `http://localhost:8081` (`kubectl port-forward svc/frontend -n bookstore 8081:80`)
  - **Bookstore Frontend (NodePort / Ingress):** `http://localhost:30080` / `http://bookstore.local`
  - **Prometheus UI:** `http://localhost:9090` (`kubectl port-forward svc/prometheus -n monitoring 9090:9090` | NodePort `30090`)
  - **Grafana UI:** `http://localhost:3001` (`kubectl port-forward svc/grafana -n monitoring 3001:3000` | NodePort `30300`, credentials: `admin`/`admin`)

## Summary of Completed Tasks

### Q1 — Containerization & Kubernetes Deployment (50 Marks)
- Created multi-stage React/Vite → Nginx `frontend/Dockerfile` with `/api/` and `/metrics` reverse proxy configured in `frontend/nginx.conf`.
- Created optimized `backend/Dockerfile` (`node:20-alpine`, `npm install --omit=dev`, non-root `node` user) with environment-based PostgreSQL configuration (`DATABASE_URL`), `/health` endpoint, and Prometheus metrics instrumentation.
- Built, tagged, and pushed images to Docker Hub (`vibhorgupta01/bookstore-frontend:1.0.0`, `vibhorgupta01/bookstore-backend:1.0.0`).
- Created and applied Kubernetes manifests in `k8s/` (`00-namespace.yaml` through `08-hpa.yaml`) including Namespace, ConfigMap, Secret, `1Gi` PostgreSQL PVC, CPU/memory requests & limits, and `/health` readiness/liveness probes.
- Verified all Pods (`1/1 Running`), Services, Bound PVC (`postgres-pvc`), live book catalogue (`GET /api/books`), and demo order placement (`POST /api/orders` → `Demo order accepted`).

### Q2 — Monitoring, Grafana Dashboard & Alerting (50 Marks)
- Verified Prometheus metrics exposure at `/metrics` (`http_requests_total` with `status_code` labels and Node.js process metrics).
- Deployed Prometheus and Grafana in the `monitoring` namespace (`k8s/09-monitoring.yaml` and `prometheus/prometheus.yml`), scraping `backend.bookstore.svc.cluster.local:3000/metrics` every `15s`, and verified `bookstore-backend (1/1 UP)` in Prometheus Targets.
- Generated live traffic and executed/verified all three PromQL queries:
  - **HTTP Request Rate:** `sum(rate(http_requests_total[5m]))`
  - **HTTP Requests by Status Code:** `sum by (status_code) (http_requests_total)`
  - **Backend CPU Usage:** `rate(process_cpu_seconds_total{job="bookstore-backend"}[5m])`
- Auto-provisioned the Prometheus datasource in Grafana and imported the 4-panel **Online Bookstore Monitoring** dashboard (`grafana/bookstore-dashboard.json`): HTTP Request Rate, HTTP Requests by Status Code, Backend CPU Usage, and Backend Availability (`up{job="bookstore-backend"}`).
- Configured the **High HTTP 5xx Error Rate** Grafana alert rule (`> 5%` for `2m`, `30s` evaluation interval, `clamp_min(..., 0.001)` zero-traffic guard):
  ```promql
  (
    sum(rate(http_requests_total{status_code=~"5.."}[5m]))
    /
    clamp_min(sum(rate(http_requests_total[5m])), 0.001)
  ) * 100

# SSED (AI316B) — ESE Set A Submission
**Name:** OM PRAKASH KANNAUJIYA  
**GitHub Fork:** https://github.com/Om23131212/SSED-ESE-Set-A  
**Docker Hub Images:**
- Backend: `om4789/bookstore-backend:1.0.0` (`https://hub.docker.com/r/om4789/bookstore-backend`)
- Frontend: `om4789/bookstore-frontend:1.0.0` (`https://hub.docker.com/r/om4789/bookstore-frontend`)

---

## Q1. Containerization and Kubernetes Deployment (50 Marks)

### Part A — Docker Containerization
- **Backend (`backend/Dockerfile`)**: Uses `node:20-alpine`, installs production dependencies (`npm install --omit=dev`), and receives PostgreSQL connection via `DATABASE_URL`.
- **Frontend (`frontend/Dockerfile`)**: Multi-stage build (`node:20-alpine` for Vite build -> `nginx:1.27-alpine` to serve static files and proxy `/api/` and `/metrics` to `http://backend:3000`).

### Part B — Kubernetes Manifests (`k8s/`)
- `00-namespace.yaml`: Namespace `bookstore`
- `01-configmap.yaml`: ConfigMap `bookstore-config` (`POSTGRES_HOST`, `POSTGRES_PORT`, `POSTGRES_DB`, `PORT`)
- `02-secret.yaml`: Secret `bookstore-secret` (`POSTGRES_USER`, `POSTGRES_PASSWORD`, `DATABASE_URL`)
- `03-database-pvc.yaml`: PersistentVolumeClaim `postgres-pvc` (`1Gi`, `ReadWriteOnce`)
- `04-database.yaml`: PostgreSQL Deployment + ClusterIP Service (`postgres:5432`)
- `05-backend.yaml`: Backend Deployment (CPU/memory requests & limits, `/health` liveness & readiness probes) + ClusterIP Service (`backend:3000`)
- `06-frontend.yaml`: Frontend Deployment (CPU/memory requests & limits) + NodePort Service (`frontend:80`, NodePort `30080`)

### Verification Commands
```powershell
kubectl get pods -n bookstore
kubectl get svc -n bookstore
kubectl get pvc -n bookstore
```
- **Application URL:** `http://localhost:30080`
- **API Endpoints:**
  - `GET http://localhost:30080/api/books`
  - `POST http://localhost:30080/api/orders`
  - `GET http://localhost:30080/metrics`

---

## Q2. Monitoring, Dashboarding and Alerting (50 Marks)

### Part A — Prometheus (`prometheus/prometheus.yml` & `k8s/09-monitoring.yaml`)
- Backend exposes Prometheus metrics at `/metrics` via `prom-client` (`http_requests_total` with `method`, `route`, `status_code`, plus default Node.js process metrics).
- Prometheus scrapes `backend.bookstore.svc.cluster.local:3000/metrics` every `15s`.
- **Prometheus URL:** `http://localhost:30090`

#### PromQL Queries
1. **HTTP Request Rate:**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   Measures the total per-second rate of HTTP requests averaged over a 5-minute window.

2. **HTTP Requests Grouped by Status Code:**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   Breaks down cumulative HTTP request counts by response status code (`200`, `201`, `400`, `500`, etc.).

3. **CPU Usage for Containers in `bookstore` Namespace:**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   Computes total CPU cores consumed per second by application containers in the `bookstore` namespace.

### Part B — Grafana Dashboard (`grafana-dashboard.json`)
- **Grafana URL:** `http://localhost:30300` (credentials: `admin` / `admin`)
- **Dashboard Name:** `Online Bookstore Monitoring`
- **Panels:**
  1. HTTP Request Rate (req/s)
  2. HTTP Requests by Status Code
  3. Backend CPU Usage (cores)
  4. Backend Pod Readiness (`up{job="bookstore-backend"}`)

### Part C — Alerting Rule
- **Rule Name:** `High HTTP 5xx Error Rate`
- **Condition:** HTTP 5xx error rate exceeds `5%` for `2m` consecutive minutes:
  ```promql
  (
    sum(rate(http_requests_total{status_code=~"5.."}[5m]))
    /
    clamp_min(sum(rate(http_requests_total[5m])), 0.001)
  ) * 100
  ```
- **False-Alert Prevention:** `clamp_min(..., 0.001)` prevents division by zero and avoids false alerts when there is no incoming traffic.

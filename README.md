# Online Bookstore — Kubernetes Deployment & Monitoring (ESE Set A — AI316B)

## Student & Submission Details

| Field | Details |
|---|---|
| **Student Name** | Akshit Vats |
| **University Roll Number** | 2400291520026 |
| **Branch / Section** | CSE AI A |
| **GitHub Username** | `Akshitvats026` |
| **Forked Repository** | https://github.com/Akshitvats026/SSED-ESE-Set-A |
| **Upstream Repository** | https://github.com/atindeRR/SSED-ESE-Set-A |
| **Pull Request Reference** | https://github.com/atindeRR/SSED-ESE-Set-A/pull/89 |
| **Docker Hub Backend** | `akshitvats01/bookstore-backend:1.0.0` ([Docker Hub](https://hub.docker.com/r/akshitvats01/bookstore-backend)) |
| **Docker Hub Frontend** | `akshitvats01/bookstore-frontend:1.0.0` ([Docker Hub](https://hub.docker.com/r/akshitvats01/bookstore-frontend)) |

---

## Live Service URLs (Local `kind` Cluster)

| Service | Access URL | Notes |
|---|---|---|
| **Online Bookstore Frontend** | http://localhost:30080 | React + Vite served by Nginx (NodePort `30080`), proxying `/api/*` and `/metrics` to `backend:3000` |
| **Prometheus UI** | http://localhost:30090 | `kube-prometheus-stack` Prometheus (NodePort `30090`) |
| **Grafana UI** | http://localhost:30300 | Dashboard: **Online Bookstore Monitoring** (`admin` / `admin`, NodePort `30300`) |

---

## Q1: Containerization & Kubernetes Architecture

### 1. Dockerfiles & Container Images
- **`backend/Dockerfile`**: Uses `node:20-alpine`, installs production dependencies (`npm install --omit=dev`), copies `src/`, runs as non-root `node` user on port `3000`, and connects to PostgreSQL via `DATABASE_URL` environment variable.
- **`frontend/Dockerfile`**: Multi-stage build using `node:20-alpine` (Stage 1: builds Vite React bundle) and `nginx:1.27-alpine` (Stage 2: serves `/usr/share/nginx/html` and applies `frontend/nginx.conf` to reverse-proxy `/api/` and `/metrics` to `http://backend:3000`).
- **Local frontend API fix**: Updated `frontend/src/main.jsx` so production builds use relative `/api/...` paths (routed through Nginx to Kubernetes Service `backend:3000`) and show an inline order confirmation banner with the generated `orderId`.

Build & Push commands:
```bash
docker build -t akshitvats01/bookstore-backend:1.0.0 -t akshitvats01/bookstore-backend:latest ./backend
docker build -t akshitvats01/bookstore-frontend:1.0.0 -t akshitvats01/bookstore-frontend:latest ./frontend
docker push akshitvats01/bookstore-backend:1.0.0
docker push akshitvats01/bookstore-backend:latest
docker push akshitvats01/bookstore-frontend:1.0.0
docker push akshitvats01/bookstore-frontend:latest
```

### 2. Kubernetes Manifests (`k8s/`)
All resources are deployed into the `bookstore` namespace:
- [k8s/00-namespace.yaml](k8s/00-namespace.yaml): `bookstore` Namespace.
- [k8s/01-configmap.yaml](k8s/01-configmap.yaml): `bookstore-config` (`PORT=3000`, `DB_HOST=postgres.bookstore.svc.cluster.local`, `DB_PORT=5432`, `POSTGRES_DB=bookstore`).
- [k8s/02-secret.yaml](k8s/02-secret.yaml): `bookstore-secret` (`POSTGRES_USER`, `POSTGRES_PASSWORD`).
- [k8s/03-database-pvc.yaml](k8s/03-database-pvc.yaml): `postgres-pvc` (`1Gi`, `ReadWriteOnce`, bound via `standard` StorageClass).
- [k8s/04-database.yaml](k8s/04-database.yaml): `postgres:16-alpine` Deployment with PVC mount + `pg_isready` probes + `postgres` ClusterIP Service (`5432`).
- [k8s/05-backend.yaml](k8s/05-backend.yaml): `backend` Deployment (`akshitvats01/bookstore-backend:1.0.0`) with CPU/memory requests & limits, `/health` liveness & readiness probes, `DATABASE_URL` built from ConfigMap + Secret via Kubernetes Service DNS, and `backend` ClusterIP Service (`3000`).
- [k8s/06-frontend.yaml](k8s/06-frontend.yaml): `frontend` Deployment (2 replicas, `akshitvats01/bookstore-frontend:1.0.0`) with CPU/memory requests & limits, `/` probes, and `frontend` NodePort Service (`80:30080`).
- [k8s/07-ingress.yaml](k8s/07-ingress.yaml): `bookstore-ingress` routing `/api`, `/metrics`, and `/`.
- [k8s/08-hpa.yaml](k8s/08-hpa.yaml): `backend-hpa` (`autoscaling/v2`, 1–3 replicas at 70% CPU).

---

## Q2: Prometheus, Grafana Dashboard & Alerting

### 1. Application Metrics & Scraping
- Backend (`backend/src/server.js`) uses `prom-client` (`client.collectDefaultMetrics()` + Counter `http_requests_total` labeled by `method`, `route`, `status_code`) exposed on `GET /metrics`.
- [prometheus/prometheus.yml](prometheus/prometheus.yml) defines the standalone scrape configuration targeting `backend.bookstore.svc.cluster.local:3000/metrics`.
- In Kubernetes, `kube-prometheus-stack` is installed in the `monitoring` namespace using [monitoring/helm-values.yaml](monitoring/helm-values.yaml) and scrapes the backend Service via [monitoring/servicemonitor.yaml](monitoring/servicemonitor.yaml) (`serviceMonitor/monitoring/bookstore-backend/0` confirmed `UP`).

### 2. PromQL Queries & Interpretation

1. **HTTP Request Rate**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   Computes the per-second rate of all HTTP requests across all routes and status codes averaged over a 5-minute sliding window.

2. **HTTP Requests Grouped by Status Code**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   Aggregates total cumulative requests served by HTTP response code (`200`, `201`, `500`, etc.) to track normal traffic vs. client/server errors.

3. **CPU Usage for Containers in `bookstore` Namespace**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   Calculates total CPU cores consumed by all application containers (`postgres`, `backend`, `frontend`) in the `bookstore` namespace while excluding pause (`POD`) and cgroup parent entries.

### 3. Grafana Dashboard (`Online Bookstore Monitoring`)
Exported JSON: [monitoring/grafana-dashboard.json](monitoring/grafana-dashboard.json)
1. **HTTP Request Rate (req/s)** — Time series (`sum(rate(http_requests_total[5m]))`)
2. **HTTP Requests by Status Code** — Time series (`sum by (status_code) (http_requests_total)`)
3. **Backend CPU Usage (Cores)** — Time series (`sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container="backend"}[5m]))` and namespace total)
4. **Backend Pod Availability (Ready Pods)** — Stat (`sum(kube_pod_status_ready{namespace="bookstore", pod=~"backend-.*", condition="true"})`)

### 4. Alert Rule (`Online Bookstore High HTTP 5xx Error Rate`)
Exported JSON: [monitoring/grafana-alert-rule.json](monitoring/grafana-alert-rule.json)
- **Evaluation Interval**: `30s` | **Pending Period (`for`)**: `2m` | **Threshold**: `> 5%`
- **Query**:
  ```promql
  (
    (sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0))
    /
    clamp_min(sum(rate(http_requests_total[5m])), 0.001)
  ) * 100
  * (sum(rate(http_requests_total[5m])) >= bool 0.05)
  ```
- **How false alerts are avoided when no traffic exists**:
  - `clamp_min(..., 0.001)` prevents division by zero.
  - `or vector(0)` ensures zero 5xx series evaluates cleanly to `0` instead of `NoData`.
  - `(sum(rate(http_requests_total[5m])) >= bool 0.05)` acts as a minimum-traffic gate: when total request rate is below `0.05 req/s`, the multiplier evaluates to `0`, keeping the alert `Normal` and preventing spurious alerts during idle periods.
- **Controlled Demonstration**: Triggered controlled HTTP `500` responses via invalid `price` payloads on `POST /api/books`, causing the error rate to exceed `5%` for 2 consecutive minutes and transitioning the rule from `Normal` → `Pending` → `Firing`.

---

## Setup & Verification

### Quick Setup & Verification Scripts
- Deploy application & monitoring stack:
  ```bash
  chmod +x setup.sh verify.sh
  ./setup.sh
  ```
- Verify Kubernetes resources, endpoints, Prometheus targets, PromQL queries, and Grafana health:
  ```bash
  ./verify.sh
  ```

### Manual Verification Commands
```bash
# 1. Check Pods, Services, PVC, Ingress, HPA
kubectl get pods,svc,pvc,ingress,hpa -n bookstore
kubectl get pods,svc -n monitoring

# 2. Test Book Catalogue & Demo Order
curl http://localhost:30080/api/books
curl -X POST http://localhost:30080/api/orders -H "Content-Type: application/json" -d '{"bookIds":[1]}'

# 3. Inspect Backend Prometheus Metrics
curl http://localhost:30080/metrics
```

---

## Submission Evidence (`evidence/`)

| File | Description |
|---|---|
| [evidence/01-docker-images.png](evidence/01-docker-images.png) | Built & pushed `akshitvats01` Docker images |
| [evidence/docker-desktop-images.png](evidence/docker-desktop-images.png) | Docker Desktop local images screenshot |
| [evidence/docker-hub-evidence.txt](evidence/docker-hub-evidence.txt) | Docker Hub Registry v2 tag & digest verification |
| [evidence/02-k8s-deployment.png](evidence/02-k8s-deployment.png) | Running Pods, Services, Bound PVC, Ingress, HPA in `bookstore` & `monitoring` |
| [evidence/frontend-order-confirmation.png](evidence/frontend-order-confirmation.png) | Live Campus Bookstore UI showing book catalogue & accepted demo order |
| [evidence/api-successful-order.png](evidence/api-successful-order.png) | Verified `GET /api/books` (`200 OK`) & `POST /api/orders` (`201 Created`) responses |
| [evidence/04-prometheus-target.png](evidence/04-prometheus-target.png) | Prometheus Target health showing `bookstore-backend` (`UP`) |
| [evidence/05-promql-query1-rate.png](evidence/05-promql-query1-rate.png) | PromQL Query 1: HTTP request rate |
| [evidence/06-promql-query2-status-codes.png](evidence/06-promql-query2-status-codes.png) | PromQL Query 2: HTTP requests grouped by status code |
| [evidence/07-promql-query3-cpu.png](evidence/07-promql-query3-cpu.png) | PromQL Query 3: Container CPU usage in `bookstore` namespace |
| [evidence/08-grafana-dashboard.png](evidence/08-grafana-dashboard.png) | Grafana **Online Bookstore Monitoring** dashboard with all 4 live panels |
| [evidence/09-grafana-alert-rule.png](evidence/09-grafana-alert-rule.png) | Grafana Alert Rule **Firing** during controlled HTTP 5xx error test |
| [evidence/github-pull-request.png](evidence/github-pull-request.png) | GitHub Pull Request reference screenshot |
| [evidence/SSED-ESE-Set-A-Submission-2400291520026.pdf](evidence/SSED-ESE-Set-A-Submission-2400291520026.pdf) | Complete compiled PDF evidence & submission report |

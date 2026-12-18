# Online Bookstore — AI316B (Set A) Kubernetes & Monitoring Solution

**Repository:** `https://github.com/ANURAGCSEai/SSED-ESE-Set-A`  
**Docker Hub Images:**
- Backend: `docker.io/anuragchauhan01/bookstore-backend:1.0.0`
- Frontend: `docker.io/anuragchauhan01/bookstore-frontend:1.0.0`

---

## Architecture Overview

- **Frontend (`bookstore` namespace):** React + Vite static bundle built via multi-stage `frontend/Dockerfile` and served by Nginx (`frontend/nginx.conf`), which proxies `/api/`, `/health`, and `/metrics` to `http://backend:3000`. Exposed via `NodePort` (`30080`) and optional `Ingress` (`bookstore.local`).
- **Backend (`bookstore` namespace):** Node.js 20 Alpine Express REST API (`backend/src/server.js`) exposing `/health`, `/api/books`, `/api/orders`, and Prometheus `/metrics` (`prom-client`). Configured via ConfigMap (`bookstore-config`) and Secret (`bookstore-secret`).
- **Database (`bookstore` namespace):** PostgreSQL 16 Alpine backed by a `1Gi` `PersistentVolumeClaim` (`postgres-pvc`), exposed via `ClusterIP` Service (`postgres.bookstore.svc.cluster.local:5432`).
- **Monitoring (`monitoring` namespace):** Prometheus (`prom/prometheus` via `quay.io/prometheus/prometheus:v2.55.1`) scraping `backend.bookstore.svc.cluster.local:3000/metrics` and kubelet cAdvisor metrics, paired with Grafana (`grafana/grafana:11.3.0`) pre-provisioned with the **Online Bookstore Monitoring** dashboard and the **High HTTP 5xx Error Rate (> 5% for 2m)** alert rule.

---

## Prerequisites (Windows 11 + WSL2 Ubuntu + Docker Desktop)

1. Docker Desktop running on Windows 11 with **Kubernetes enabled**.
2. `docker` and `kubectl` available in PowerShell (or in WSL2 Ubuntu if Docker Desktop WSL2 integration is enabled).
3. A Docker Hub account (`anuragchauhan01`) logged in for pushing images.

---

## Q1 — Containerization & Kubernetes Deployment

### 1. Build, Tag, and Push Docker Images

From the repository root:

```bash
# Build backend and frontend images
docker build -t anuragchauhan01/bookstore-backend:1.0.0 ./backend
docker build -t anuragchauhan01/bookstore-frontend:1.0.0 ./frontend

# Authenticate and push to Docker Hub
docker login
docker push anuragchauhan01/bookstore-backend:1.0.0
docker push anuragchauhan01/bookstore-frontend:1.0.0
```

*(Optional local Docker Compose verification before Kubernetes):*
```bash
docker compose up -d
curl http://localhost:8080/health
curl http://localhost:8080/api/books
docker compose down -v
```

### 2. Deploy to Kubernetes (`bookstore` Namespace)

```bash
kubectl apply -f k8s/00-namespace.yaml
kubectl apply -f k8s/01-configmap.yaml
kubectl apply -f k8s/02-secret.yaml
kubectl apply -f k8s/03-database-pvc.yaml
kubectl apply -f k8s/04-database.yaml
kubectl apply -f k8s/05-backend.yaml
kubectl apply -f k8s/06-frontend.yaml
kubectl apply -f k8s/07-ingress.yaml
kubectl apply -f k8s/08-hpa.yaml
```

### 3. Verify Q1 Deployment

```bash
kubectl get pods,svc,pvc -n bookstore
kubectl port-forward -n bookstore svc/frontend 8080:80
```

Open `http://localhost:8080` in a browser or test with `curl`:

```bash
curl http://localhost:8080/health
curl http://localhost:8080/api/books
curl -X POST http://localhost:8080/api/orders -H "Content-Type: application/json" -d '{"bookIds":[1]}'
curl http://localhost:8080/metrics
```

---

## Q2 — Prometheus Monitoring, Grafana Dashboard & Alerting

### 1. Deploy Prometheus & Grafana (`monitoring` Namespace)

```bash
kubectl apply -f k8s/monitoring/
kubectl get pods,svc -n monitoring
```

### 2. Access Prometheus & Grafana

```bash
# Prometheus UI -> http://localhost:9090
kubectl port-forward -n monitoring svc/prometheus 9090:9090

# Grafana UI -> http://localhost:3000 (login: admin / admin)
kubectl port-forward -n monitoring svc/grafana 3000:3000
```

### 3. Required PromQL Queries

1. **HTTP Request Rate (per second over 5m):**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   Measures total incoming HTTP requests per second across all routes and status codes.

2. **HTTP Requests Grouped by Status Code:**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   Breaks down cumulative HTTP response counts (`200`, `201`, `400`, `500`, etc.) to isolate client/server errors.

3. **CPU Usage in the `bookstore` Namespace:**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   Calculates aggregate CPU cores consumed by application containers in `bookstore` (excluding pause `POD` sandboxes).

### 4. Grafana Dashboard & Alert Rule

- **Dashboard JSON:** [`grafana/online-bookstore-monitoring-dashboard.json`](grafana/online-bookstore-monitoring-dashboard.json) (auto-provisioned under folder **Online Bookstore** as **Online Bookstore Monitoring**).
- **Alert Rule:** [`grafana/alert-rule-5xx.yaml`](grafana/alert-rule-5xx.yaml) — **High HTTP 5xx Error Rate (> 5% for 2m)** evaluated every `30s` with `for: 2m` and `noDataState: OK`.
  - **Expression:**
    ```promql
    (
      (
        (sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0))
        /
        clamp_min(sum(rate(http_requests_total[5m])), 0.001)
      ) * 100
    ) and (sum(rate(http_requests_total[5m])) > 0.01)
    ```
  - **False-Alert Prevention:** `or vector(0)` prevents `NoData` errors before the first 5xx occurs, `clamp_min(..., 0.001)` prevents division by zero, and `and (sum(rate(http_requests_total[5m])) > 0.01)` suppresses alerts during near-zero traffic (`noDataState: OK`).
  - **Controlled Alert Test:** Generate a burst of HTTP 500 responses alongside normal traffic (e.g., invalid `price` on `POST /api/books`) for > 2 minutes and observe the rule transition `Normal` → `Pending` → `Firing` under **Alerting → Alert rules** in Grafana.

---

## Application & Monitoring URLs

| Component | Kubernetes Service | Port-Forward Command | Local URL |
|---|---|---|---|
| Bookstore Frontend | `bookstore/frontend` (`NodePort: 30080`) | `kubectl port-forward -n bookstore svc/frontend 8080:80` | `http://localhost:8080` |
| Bookstore Backend API | `bookstore/backend` (`ClusterIP: 3000`) | `kubectl port-forward -n bookstore svc/backend 3000:3000` | `http://localhost:3000` |
| Prometheus UI | `monitoring/prometheus` (`NodePort: 30090`) | `kubectl port-forward -n monitoring svc/prometheus 9090:9090` | `http://localhost:9090` |
| Grafana UI | `monitoring/grafana` (`NodePort: 30300`) | `kubectl port-forward -n monitoring svc/grafana 3000:3000` | `http://localhost:3000` (`admin` / `admin`) |

# Online Bookstore — Fullstack Kubernetes Deployment & Monitoring (SSED ESE Set A)

- **Student Name:** Shaurya Pratap Singh
- **University Roll No.:** 202401100300229
- **Course:** Software Engineering and DevOps (AI316B)
- **Forked Repository:** https://github.com/shaurya-295/SSED-ESE-Set-A
- **Upstream Repository:** https://github.com/atindeRR/SSED-ESE-Set-A

---

## Application & Monitoring URLs

| Service | Access Method | URL |
|---|---|---|
| Online Bookstore Frontend (Ingress) | NGINX Ingress Controller (`localhost:8081`) | http://localhost:8081 |
| Online Bookstore Frontend (NodePort) | Kubernetes NodePort (`30080`) | http://localhost:30080 |
| Backend API (`/api/books`, `/api/orders`, `/health`, `/metrics`) | Ingress / Nginx Proxy / ClusterIP | http://localhost:8081/api/books |
| Prometheus UI & Targets | Kubernetes NodePort (`30090`) | http://localhost:30090 |
| Grafana Dashboard & Alerting | Kubernetes NodePort (`30300`) | http://localhost:30300 (credentials: `admin` / `admin`) |

---

## Docker Hub Container Images

| Component | Image & Tags | Registry Link |
|---|---|---|
| Backend (Node.js / Express) | `shauryapratap295/bookstore-backend:v1.0.0`, `:latest` | https://hub.docker.com/r/shauryapratap295/bookstore-backend |
| Frontend (React + Vite + Nginx) | `shauryapratap295/bookstore-frontend:v1.0.0`, `:latest` | https://hub.docker.com/r/shauryapratap295/bookstore-frontend |
| Database (PostgreSQL) | `postgres:16-alpine` | https://hub.docker.com/_/postgres |

---

## Repository Structure

```text
.
├── backend/
│   ├── Dockerfile                 # Optimized non-root Node.js 20 Alpine image
│   ├── .dockerignore
│   ├── package.json
│   └── src/server.js              # Express API, PostgreSQL pool, /health, /metrics (prom-client)
├── frontend/
│   ├── Dockerfile                 # Multi-stage build (node:20-alpine -> nginx:1.27-alpine)
│   ├── .dockerignore
│   ├── nginx.conf                 # Static SPA serving + /api/, /health, /metrics reverse proxy
│   ├── package.json
│   ├── vite.config.js
│   └── src/main.jsx
├── k8s/
│   ├── 00-namespace.yaml          # bookstore Namespace
│   ├── 01-configmap.yaml          # Non-sensitive DB_HOST, DB_PORT, DB_NAME, PORT
│   ├── 02-secret.yaml             # PostgreSQL credentials (POSTGRES_USER, POSTGRES_PASSWORD, DATABASE_URL)
│   ├── 03-database-pvc.yaml       # 1Gi ReadWriteOnce PersistentVolumeClaim
│   ├── 04-database.yaml           # PostgreSQL Deployment + ClusterIP Service
│   ├── 05-backend.yaml            # Backend Deployment (probes + resource limits) + ClusterIP Service
│   ├── 06-frontend.yaml           # Frontend Deployment (probes + resource limits) + NodePort Service (30080)
│   ├── 07-ingress.yaml            # NGINX Ingress routing /api -> backend:3000 and / -> frontend:80
│   ├── 08-hpa.yaml                # HorizontalPodAutoscaler for backend
│   └── monitoring/
│       ├── 00-namespace.yaml      # monitoring Namespace
│       ├── 01-prometheus.yaml     # Prometheus RBAC, ConfigMap, Deployment, NodePort (30090)
│       ├── 02-kube-state-metrics.yaml # kube-state-metrics Deployment + ClusterIP Service
│       └── 03-grafana.yaml        # Grafana provisioned Prometheus datasource, Deployment, NodePort (30300)
├── prometheus/
│   └── prometheus.yml             # Scrape config for bookstore-backend, kube-state-metrics, cAdvisor
├── grafana/
│   ├── online-bookstore-monitoring.json # Exported Grafana dashboard JSON
│   └── alert-rule-5xx.yaml        # Provisioning spec for High HTTP 5xx Error Rate alert rule
└── docker-compose.yml             # Local Docker Compose setup
```

---

## Q1 — Containerization and Kubernetes Deployment Setup

### 1. Build and Push Docker Images

```powershell
docker build -t shauryapratap295/bookstore-backend:v1.0.0 -t shauryapratap295/bookstore-backend:latest ./backend
docker build -t shauryapratap295/bookstore-frontend:v1.0.0 -t shauryapratap295/bookstore-frontend:latest ./frontend

docker push shauryapratap295/bookstore-backend:v1.0.0
docker push shauryapratap295/bookstore-backend:latest
docker push shauryapratap295/bookstore-frontend:v1.0.0
docker push shauryapratap295/bookstore-frontend:latest
```

### 2. Deploy to Kubernetes (`bookstore` Namespace)

```powershell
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

### 3. Q1 Verification Steps

```powershell
kubectl get ns bookstore
kubectl get deployments -n bookstore -o wide
kubectl get pods -n bookstore -o wide
kubectl get svc -n bookstore
kubectl get pvc -n bookstore
kubectl get ingress -n bookstore

# Verify API catalogue & demo order
curl http://localhost:30080/health
curl http://localhost:30080/api/books
curl -X POST http://localhost:30080/api/orders -H "Content-Type: application/json" -d '{"bookIds":[1]}'
```

---

## Q2 — Monitoring, Dashboarding, and Alerting Setup

### 1. Deploy Prometheus, kube-state-metrics, and Grafana (`monitoring` Namespace)

```powershell
kubectl apply -f k8s/monitoring/00-namespace.yaml
kubectl apply -f k8s/monitoring/01-prometheus.yaml
kubectl apply -f k8s/monitoring/02-kube-state-metrics.yaml
kubectl apply -f k8s/monitoring/03-grafana.yaml
```

### 2. PromQL Queries & Explanations

1. **HTTP Request Rate (`sum(rate(http_requests_total[5m]))`)**
   - Computes the per-second rate of all HTTP requests across the backend over a 5-minute sliding window, aggregated across all methods, routes, and status codes.
2. **HTTP Requests Grouped by Status Code (`sum by (status_code) (http_requests_total)`)**
   - Aggregates cumulative HTTP requests grouped by HTTP response `status_code` (`200`, `201`, `500`, etc.) to track successful responses vs. client/server errors.
3. **Container CPU Usage in `bookstore` Namespace (`sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))`)**
   - Measures total CPU core seconds consumed per second across all application containers (`backend`, `frontend`, `postgres`) in the `bookstore` namespace, excluding pause/POD sandbox containers.

### 3. Grafana Dashboard (`Online Bookstore Monitoring`)

Imported from [`grafana/online-bookstore-monitoring.json`](./grafana/online-bookstore-monitoring.json) and connected to the provisioned `Prometheus` datasource (`http://prometheus.monitoring.svc.cluster.local:9090`):
1. **HTTP Request Rate Over Time** (Time series, `req/s`)
2. **HTTP Requests Grouped by Status Code** (Bar gauge by `status_code`)
3. **Bookstore Container & Backend CPU Usage** (Time series by `container`)
4. **Backend Pod Readiness (kube-state-metrics)** (Stat panel using `kube_pod_status_ready{namespace="bookstore", condition="true", pod=~"backend-.*"} == 1`)
5. **HTTP 5xx Error Rate (%)** (Time series with 5% threshold)

### 4. Alert Rule — `High HTTP 5xx Error Rate (> 5%)`

Defined in [`grafana/alert-rule-5xx.yaml`](./grafana/alert-rule-5xx.yaml):
- **Evaluation Interval:** `30s`, **Pending Period (`for`):** `2m` (2 consecutive minutes)
- **Error Rate Query (`A`):**
  ```promql
  (
    sum(rate(http_requests_total{status_code=~"5.."}[5m]))
    /
    clamp_min(sum(rate(http_requests_total[5m])), 0.001)
  ) * 100
  ```
- **Minimum Traffic Guard (`B`):** `sum(rate(http_requests_total[5m])) > 0.01`
- **Combined Condition (`C`):** `$A > 5 && $B > 0.01`
  - **Avoiding False Alerts:** When zero or negligible traffic occurs (`<= 0.01 req/s`), `clamp_min(..., 0.001)` prevents division-by-zero and the minimum-traffic condition `$B > 0.01` ensures a stray single error during idle periods does not trigger a false-positive critical alert.
- **Controlled Verification:** Tested via `GET /api/simulate-error` returning HTTP `500`, elevating the 5xx error rate above 5% for >2 minutes until the rule transitioned to `Firing`.

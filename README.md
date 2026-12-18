# Online Bookstore — Kubernetes Deployment & Monitoring (SSED ESE Set A)

Deployment, containerization, and Prometheus/Grafana observability solution for the **Online Bookstore** fullstack application (React + Vite, Node.js/Express, PostgreSQL).

## Student & Submission Details

- **Student Name:** Ganesh Gupta
- **University Roll Number:** 2400291520109
- **Forked Repository:** https://github.com/ganeshg17m/SSED-ESE-Set-A
- **Docker Hub Images:**
  - Backend: `ganesh17m/bookstore-backend:1.0` (https://hub.docker.com/r/ganesh17m/bookstore-backend)
  - Frontend: `ganesh17m/bookstore-frontend:1.0` (https://hub.docker.com/r/ganesh17m/bookstore-frontend)

---

## Architecture & Repository Structure

```text
.
├── backend/
│   ├── Dockerfile                 # Optimized Node 20 Alpine backend image (non-root user)
│   ├── .dockerignore
│   ├── package.json
│   └── src/server.js              # Express API (/api/books, /api/orders, /health, /metrics, /api/simulate-error)
├── frontend/
│   ├── Dockerfile                 # Multi-stage build (Node 20 Alpine builder -> Nginx 1.27 Alpine)
│   ├── .dockerignore
│   ├── nginx.conf                 # Serves SPA and proxies /api/, /health, /metrics to backend:3000
│   ├── vite.config.js
│   └── src/main.jsx
├── k8s/
│   ├── 00-namespace.yaml          # Namespace: bookstore
│   ├── 01-configmap.yaml          # Non-sensitive config (Service DNS DB_HOST, DB_PORT, POSTGRES_DB, PORT)
│   ├── 02-secret.yaml             # Sensitive PostgreSQL credentials
│   ├── 03-database-pvc.yaml       # 1Gi ReadWriteOnce PersistentVolumeClaim for PostgreSQL
│   ├── 04-database.yaml           # PostgreSQL Deployment + ClusterIP Service
│   ├── 05-backend.yaml            # Backend Deployment (probes, resource limits, Prometheus annotations) + ClusterIP Service
│   ├── 06-frontend.yaml           # Frontend Deployment + NodePort Service (30080)
│   ├── 07-ingress.yaml            # Ingress routing / -> frontend and /api -> backend
│   ├── 08-hpa.yaml                # HorizontalPodAutoscaler for backend
│   └── monitoring/
│       ├── 00-namespace.yaml      # Namespace: monitoring
│       ├── 01-prometheus-rbac.yaml
│       ├── 02-prometheus-config.yaml
│       ├── 03-prometheus.yaml
│       ├── 04-kube-state-metrics.yaml
│       ├── 05-grafana.yaml        # Grafana + provisioned datasource, dashboard & alert rule
│       └── 06-grafana-dashboard-configmap.yaml
├── prometheus/
│   └── prometheus.yml             # Scrape config for bookstore-backend, kube-state-metrics, and kubernetes-cadvisor
├── grafana/
│   ├── dashboards/online-bookstore-monitoring.json
│   └── alerting/bookstore-5xx-alert.yaml
├── screenshots/                   # Verification screenshots
└── docker-compose.yml             # Optional local Compose stack
```

---

## Q1: Containerization & Kubernetes Deployment

### 1. Build & Push Docker Images

```powershell
docker build -t ganesh17m/bookstore-backend:1.0 -t ganesh17m/bookstore-backend:latest ./backend
docker build -t ganesh17m/bookstore-frontend:1.0 -t ganesh17m/bookstore-frontend:latest ./frontend

docker push ganesh17m/bookstore-backend:1.0
docker push ganesh17m/bookstore-backend:latest
docker push ganesh17m/bookstore-frontend:1.0
docker push ganesh17m/bookstore-frontend:latest
```

### 2. Deploy to Kubernetes

```powershell
kubectl apply -f k8s/
```

### 3. Access & Verify the Application

Start port-forwarding (or use NodePort `30080` / Ingress `bookstore.local` where supported):

```powershell
kubectl port-forward -n bookstore svc/frontend 8080:80
```

- **Application URL:** http://localhost:8080
- **Health Endpoint:** http://localhost:8080/health
- **Catalogue API:** http://localhost:8080/api/books
- **Metrics Endpoint:** http://localhost:8080/metrics

Verification commands:

```powershell
kubectl get pods -n bookstore
kubectl get svc -n bookstore
kubectl get pvc -n bookstore
Invoke-RestMethod http://localhost:8080/api/books
Invoke-RestMethod -Method Post -Uri http://localhost:8080/api/orders -ContentType "application/json" -Body '{"bookIds":[1]}'
```

---

## Q2: Monitoring, Dashboarding & Alerting

### 1. Deploy Monitoring Stack (Prometheus, kube-state-metrics, Grafana)

```powershell
kubectl apply -f k8s/monitoring/
```

Port-forward Prometheus and Grafana:

```powershell
kubectl port-forward -n monitoring svc/prometheus 9090:9090
kubectl port-forward -n monitoring svc/grafana 3000:3000
```

- **Prometheus UI:** http://localhost:9090 (Targets: http://localhost:9090/targets)
- **Grafana UI:** http://localhost:3000 (Default login: `admin` / `admin`)

### 2. PromQL Queries & Explanations

1. **HTTP Request Rate (`req/s` over 5m window):**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   Computes the per-second rate of all HTTP requests across all routes and status codes averaged over the last 5 minutes.

2. **HTTP Requests Grouped by Status Code:**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   Aggregates cumulative HTTP request counts grouped by HTTP response status code (`200`, `201`, `500`, etc.) to track success vs. error counts.

3. **CPU Usage for Containers in the `bookstore` Namespace:**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   Calculates total CPU cores consumed by application containers in the `bookstore` namespace (excluding the pause `POD` sandbox container) over a 5-minute window using kubelet cAdvisor metrics.

### 3. Grafana Dashboard — *Online Bookstore Monitoring*

Exported JSON: [`grafana/dashboards/online-bookstore-monitoring.json`](grafana/dashboards/online-bookstore-monitoring.json)

| Panel | Query | Visualization |
|---|---|---|
| HTTP Request Rate Over Time | `sum(rate(http_requests_total[5m]))` | Time series (`reqps`) |
| HTTP Requests Grouped by Status Code | `sum by (status_code) (http_requests_total)` | Time series |
| Backend CPU Usage | `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))` (+ `rate(process_cpu_seconds_total{job="bookstore-backend"}[5m])`) | Time series (`cores`) |
| Backend Pod Availability / Readiness | `sum(kube_pod_status_ready{namespace="bookstore", pod=~"backend.*", condition="true"})` | Stat |

### 4. Grafana Alert Rule — *High HTTP 5xx Error Rate (>5%)*

Configuration: [`grafana/alerting/bookstore-5xx-alert.yaml`](grafana/alerting/bookstore-5xx-alert.yaml)

- **Evaluation Interval:** `30s`
- **Pending Period (`for`):** `2m`
- **Error-Rate Expression (Query A):**
  ```promql
  (sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0))
  /
  clamp_min(sum(rate(http_requests_total[5m])), 0.001) * 100
  ```
- **Minimum-Traffic Guard (Query B):**
  ```promql
  sum(rate(http_requests_total[5m])) or vector(0)
  ```
  Requires `Query A > 5` **AND** `Query B > 0.05` req/s. This prevents false alerts when traffic is idle or when `5xx` metrics have no samples (`or vector(0)` + `noDataState: OK`).
- **Controlled Alert Test:**
  Send simulated HTTP 500 responses for >2 minutes using `/api/simulate-error`:
  ```powershell
  1..75 | ForEach-Object {
    try { Invoke-WebRequest -Uri http://localhost:8080/api/simulate-error -UseBasicParsing | Out-Null } catch {}
    Start-Sleep -Seconds 2
  }
  ```

---

## Screenshots & Verification Evidence

- [Online Bookstore Frontend](screenshots/01-bookstore-app.png)
- [Prometheus Targets UP](screenshots/02-prometheus-targets.png)
- [PromQL Query 1 — HTTP Request Rate](screenshots/03-promql-query1-request-rate.png)
- [PromQL Query 2 — Requests by Status Code](screenshots/04-promql-query2-status-codes.png)
- [PromQL Query 3 — Bookstore Container CPU Usage](screenshots/05-promql-query3-cpu-usage.png)
- [Grafana Dashboard — Online Bookstore Monitoring](screenshots/06-grafana-dashboard.png)
- [Grafana Alert Rule — Firing State](screenshots/07-grafana-alert-firing.png)


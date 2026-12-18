# Online Bookstore — Kubernetes Deployment & Monitoring (SET A — SSED AI316B)

- **Student Name:** Harshita Sharma
- **University Roll Number:** 202401100300120
- **Forked Repository:** https://github.com/harshita25905/SSED-ESE-Set-A
- **Docker Hub Images:**
  - Backend: `harshita25905/bookstore-backend:1.0.0` (`latest`) — https://hub.docker.com/r/harshita25905/bookstore-backend
  - Frontend: `harshita25905/bookstore-frontend:1.0.0` (`latest`) — https://hub.docker.com/r/harshita25905/bookstore-frontend

---

## Architecture Overview

1. **Application Stack (`bookstore` namespace)**
   - **Frontend (`frontend`):** React + Vite multi-stage Docker build served by Nginx (`nginx:1.27-alpine`), proxying `/api/` and `/metrics` to `http://backend:3000`. Exposed via `NodePort` (`30080`) and `kubectl port-forward`.
   - **Backend (`backend`):** Node.js/Express REST API (`node:20-alpine`, non-root user `node`) exposing `/api/books`, `/api/orders`, `/health`, and `/metrics` (via `prom-client`). Connects to PostgreSQL using Kubernetes Service DNS (`postgres.bookstore.svc.cluster.local:5432`) injected from `ConfigMap` (`bookstore-config`) and `Secret` (`bookstore-secret`).
   - **Database (`postgres`):** `postgres:16-alpine` backed by a `1Gi` `PersistentVolumeClaim` (`postgres-pvc`) using the cluster's `standard` (`rancher.io/local-path`) StorageClass.
2. **Monitoring Stack (`monitoring` namespace)**
   - **Prometheus (`prometheus`):** Scrapes `backend.bookstore.svc.cluster.local:3000/metrics`, `kube-state-metrics.monitoring.svc.cluster.local:8080`, and Kubernetes node cAdvisor metrics (`/api/v1/nodes/<node>/proxy/metrics/cadvisor`).
   - **kube-state-metrics (`kube-state-metrics`):** Exposes Kubernetes pod/deployment availability & readiness metrics.
   - **Grafana (`grafana`):** Pre-provisioned with the Prometheus datasource, the **Online Bookstore Monitoring** dashboard (`grafana/online-bookstore-dashboard.json`), and the **High HTTP 5xx Error Rate (>5% for 2m)** alert rule (`grafana/alert-rule.yaml`).

---

## Project Structure

```text
.
├── backend/
│   ├── Dockerfile                 # Optimized Node.js 20 Alpine backend image (non-root)
│   ├── .dockerignore
│   ├── package.json
│   └── src/server.js              # Express API + PostgreSQL init + prom-client /metrics
├── frontend/
│   ├── Dockerfile                 # Multi-stage Vite build -> Nginx 1.27 Alpine
│   ├── .dockerignore
│   ├── nginx.conf                 # Reverse proxy /api/ and /metrics -> backend:3000
│   ├── vite.config.js
│   └── src/main.jsx
├── k8s/
│   ├── 00-namespace.yaml          # Namespace: bookstore
│   ├── 01-configmap.yaml          # Non-sensitive DB & app configuration
│   ├── 02-secret.yaml             # PostgreSQL credentials Secret
│   ├── 03-database-pvc.yaml       # 1Gi PersistentVolumeClaim (postgres-pvc)
│   ├── 04-database.yaml           # PostgreSQL Deployment & ClusterIP Service
│   ├── 05-backend.yaml            # Backend Deployment (probes/limits) & ClusterIP Service
│   ├── 06-frontend.yaml           # Frontend Deployment (probes/limits) & NodePort Service (30080)
│   ├── 07-ingress.yaml            # Standard Ingress manifest (for clusters with Ingress controller)
│   ├── 08-hpa.yaml                # HorizontalPodAutoscaler for backend
│   └── monitoring/
│       ├── 00-namespace.yaml      # Namespace: monitoring
│       ├── 01-kube-state-metrics.yaml
│       ├── 02-prometheus.yaml     # RBAC, ConfigMap, Deployment & NodePort Service (30090)
│       ├── 03-grafana.yaml        # Datasource, Dashboard/Alerting Provisioning & Service (30300)
│       └── 04-grafana-dashboard-cm.yaml
├── prometheus/
│   └── prometheus.yml             # Standalone Prometheus scrape configuration
├── grafana/
│   ├── online-bookstore-dashboard.json  # Exported Grafana dashboard JSON
│   └── alert-rule.yaml            # Grafana Unified Alerting rule definition
├── screenshots/                   # Deployment and monitoring evidence screenshots
└── docker-compose.yml             # Local Docker Compose setup
```

---

## Q1: Containerization & Kubernetes Deployment

### 1. Build and Push Docker Images

```bash
docker build -t harshita25905/bookstore-backend:1.0.0 -t harshita25905/bookstore-backend:latest ./backend
docker build -t harshita25905/bookstore-frontend:1.0.0 -t harshita25905/bookstore-frontend:latest ./frontend

docker push harshita25905/bookstore-backend:1.0.0
docker push harshita25905/bookstore-backend:latest
docker push harshita25905/bookstore-frontend:1.0.0
docker push harshita25905/bookstore-frontend:latest
```

### 2. Deploy to Kubernetes (`bookstore` Namespace)

```bash
kubectl apply -f k8s/00-namespace.yaml \
  -f k8s/01-configmap.yaml \
  -f k8s/02-secret.yaml \
  -f k8s/03-database-pvc.yaml \
  -f k8s/04-database.yaml \
  -f k8s/05-backend.yaml \
  -f k8s/06-frontend.yaml \
  -f k8s/08-hpa.yaml
```

> **Note on Ingress vs NodePort / Port-Forward:** Docker Desktop Kubernetes does not install an Ingress controller by default (`kubectl get ingressclass` returns empty). `k8s/07-ingress.yaml` is provided as the standard Ingress manifest, while `k8s/06-frontend.yaml` exposes the frontend via `NodePort` (`30080`) and can be accessed reliably on Windows via `kubectl port-forward`.

### 3. Verify Q1 Deployment

```bash
kubectl get pods -n bookstore
kubectl get svc -n bookstore
kubectl get pvc -n bookstore
```

Forward the frontend locally and test endpoints:

```bash
kubectl port-forward -n bookstore svc/frontend 8080:80
```

- **Frontend URL:** http://localhost:8080 (NodePort `30080`)
- **List Books:** `curl http://localhost:8080/api/books`
- **Place Demo Order:**
  ```bash
  curl -X POST http://localhost:8080/api/orders \
    -H "Content-Type: application/json" \
    -d '{"bookIds":[1]}'
  ```

---

## Q2: Monitoring, Dashboarding & Alerting

### 1. Deploy Prometheus, kube-state-metrics & Grafana

```bash
kubectl apply -f k8s/monitoring/
kubectl get pods,svc -n monitoring
```

Port-forward Prometheus and Grafana:

```bash
kubectl port-forward -n monitoring svc/prometheus 9090:9090
kubectl port-forward -n monitoring svc/grafana 3000:3000
```

- **Prometheus UI:** http://localhost:9090 (Targets: http://localhost:9090/targets)
- **Grafana UI:** http://localhost:3000 (Credentials: `admin` / `admin`)
- **Dashboard:** **Online Bookstore Monitoring** (`/d/online-bookstore-monitoring/online-bookstore-monitoring`)

### 2. PromQL Queries & Explanations

1. **HTTP Request Rate**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   Computes the per-second rate of all HTTP requests handled by the backend averaged over a 5-minute sliding window and sums across all label dimensions (`method`, `route`, `status_code`).

2. **HTTP Requests Grouped by Status Code**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   Aggregates the cumulative `http_requests_total` counter grouped by `status_code` (`200`, `201`, `500`, etc.) to show total traffic distribution across response codes.

3. **CPU Usage for Containers in the `bookstore` Namespace**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   Computes the total CPU core utilization (cores/sec) across all application containers (`frontend`, `backend`, `postgres`) in the `bookstore` namespace over a 5-minute window, excluding empty container names and pause (`POD`) containers.

### 3. Grafana Dashboard Panels

The **Online Bookstore Monitoring** dashboard (`grafana/online-bookstore-dashboard.json`) includes:
1. **HTTP Request Rate Over Time** (`timeseries`) — `sum(rate(http_requests_total[5m]))`
2. **HTTP Requests Grouped by Status Code** (`timeseries`) — `sum by (status_code) (http_requests_total)`
3. **Backend & Bookstore Container CPU Usage** (`timeseries`) — `sum by (container) (rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))` and `rate(process_cpu_seconds_total{job="bookstore-backend"}[5m])`
4. **Backend Pod Availability / Readiness** (`stat`) — `sum(kube_pod_status_ready{namespace="bookstore", condition="true", pod=~"backend-.*"})`

### 4. Alert Rule & False-Alert Prevention

- **Rule Name:** `High HTTP 5xx Error Rate (>5% for 2m)` (`grafana/alert-rule.yaml`)
- **Evaluation Interval:** `30s`, **Pending Period (`for`):** `2m`
- **Condition (`C`):** `$A > 5 && $B > 0.05`
  - **Query `A` (Error Rate %):**
    ```promql
    ((sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100
    ```
  - **Query `B` (Minimum Traffic Guard):**
    ```promql
    sum(rate(http_requests_total[5m])) or vector(0)
    ```
- **How False Alerts Are Avoided at Low/Zero Traffic:**
  1. `clamp_min(..., 0.001)` prevents division-by-zero when request rate is `0`.
  2. `or vector(0)` prevents missing-data errors when no `5..` responses have occurred yet.
  3. The minimum-traffic condition (`$B > 0.05`, i.e. > 0.05 req/s) ensures a single isolated 5xx error during near-zero traffic does not page unnecessarily.
  4. `for: 2m` requires the condition to remain true across 2 consecutive minutes of evaluation before transitioning from `Pending` to `Firing`.

#### Controlled Test Demonstration

Sending invalid numeric input (`{"title":"err-test","author":"test","price":"invalid"}`) to `POST /api/books` triggers PostgreSQL input validation failure and an HTTP `500` response from the Express error handler (`http_requests_total{status_code="500"}`). Sustaining >5% HTTP 500 responses for 2 consecutive minutes transitions the alert rule from `Normal` -> `Pending` -> `Firing`.

---

## Verification Evidence & Screenshots

| Artifact | Description |
|---|---|
| [screenshots/01-bookstore-frontend.png](screenshots/01-bookstore-frontend.png) | React/Vite Campus Bookstore UI loaded from Kubernetes (`NodePort 30080` / `localhost:8080`) |
| [screenshots/02-prometheus-targets.png](screenshots/02-prometheus-targets.png) | Prometheus Targets showing `bookstore-backend`, `kube-state-metrics`, `kubernetes-cadvisor`, and `prometheus` all `UP` |
| [screenshots/03-promql-query1.png](screenshots/03-promql-query1.png) | PromQL Query 1: `sum(rate(http_requests_total[5m]))` |
| [screenshots/04-promql-query2.png](screenshots/04-promql-query2.png) | PromQL Query 2: `sum by (status_code) (http_requests_total)` |
| [screenshots/05-promql-query3.png](screenshots/05-promql-query3.png) | PromQL Query 3: `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))` |
| [screenshots/06-grafana-dashboard.png](screenshots/06-grafana-dashboard.png) | Grafana **Online Bookstore Monitoring** dashboard with all 4 required panels populated |
| [screenshots/07-grafana-alert-firing.png](screenshots/07-grafana-alert-firing.png) | Grafana Alert Rule **`High HTTP 5xx Error Rate (>5% for 2m)`** in **`Firing`** state |
| [screenshots/08-backend-metrics.png](screenshots/08-backend-metrics.png) | Backend Prometheus `/metrics` endpoint output |
| [screenshots/09-api-books.png](screenshots/09-api-books.png) | Bookstore `/api/books` live JSON response |
| [screenshots/10-k8s-and-order-verification.png](screenshots/10-k8s-and-order-verification.png) | Live `kubectl get pods,svc,pvc` (`bookstore` & `monitoring`) and `/api/orders` demo order output |


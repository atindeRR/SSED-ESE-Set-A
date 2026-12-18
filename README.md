# Online Bookstore — Kubernetes Deployment & Observability (SET A — SSED AI316B)

Fullstack Online Bookstore (**React/Vite + Nginx** frontend, **Node.js/Express** backend with `prom-client` metrics, and **PostgreSQL 16** database) containerized with Docker and deployed on Kubernetes (`bookstore` namespace), monitored with **Prometheus**, **kube-state-metrics**, and **Grafana** (`monitoring` namespace).

---

## Architecture & Repository Structure

```text
.
├── backend/
│   ├── Dockerfile                 # Multi-stage production Node.js 20 Alpine image (non-root user)
│   ├── .dockerignore
│   ├── package.json
│   └── src/server.js              # Express REST API (/api/books, /api/orders, /health, /metrics, /api/simulate-error)
├── frontend/
│   ├── Dockerfile                 # Multi-stage Vite build -> Nginx 1.27 Alpine
│   ├── .dockerignore
│   ├── nginx.conf                 # Serves SPA & proxies /api/, /health, /metrics -> http://backend:3000
│   ├── vite.config.js
│   └── src/main.jsx
├── k8s/
│   ├── 00-namespace.yaml          # Namespace: bookstore
│   ├── 01-configmap.yaml          # ConfigMap: bookstore-config (DB_HOST Service DNS, DB_PORT, POSTGRES_DB, PORT)
│   ├── 02-secret.yaml             # Secret: bookstore-secret (POSTGRES_USER, POSTGRES_PASSWORD)
│   ├── 03-database-pvc.yaml       # PVC: postgres-pvc (1Gi, ReadWriteOnce)
│   ├── 04-database.yaml           # Deployment + ClusterIP Service: postgres:5432
│   ├── 05-backend.yaml            # Deployment + ClusterIP Service: backend:3000 (probes, limits, annotations)
│   ├── 06-frontend.yaml           # Deployment + NodePort Service: frontend (80:30080)
│   ├── 07-ingress.yaml            # Standard Ingress resource (bookstore-ingress)
│   ├── 08-hpa.yaml                # HorizontalPodAutoscaler (backend-hpa)
│   └── monitoring/
│       ├── 00-namespace-rbac.yaml # Namespace: monitoring + Prometheus ServiceAccount/ClusterRole/Binding
│       ├── 01-prometheus.yaml     # Prometheus ConfigMap + Deployment + NodePort Service (9090:30900)
│       ├── 02-kube-state-metrics.yaml # kube-state-metrics Deployment + ClusterIP Service (8080)
│       ├── 03-grafana.yaml        # Grafana Deployment + NodePort Service (3000:30300)
│       └── 04-grafana-configs.yaml# Provisioned Dashboard & Unified Alert Rule ConfigMaps
├── prometheus/
│   └── prometheus.yml             # Scrape config for bookstore-backend, kube-state-metrics, cAdvisor, prometheus
├── grafana/
│   ├── online-bookstore-dashboard.json # Exported Grafana dashboard: "Online Bookstore Monitoring"
│   └── alert-rules.yaml           # Provisioned Grafana alert rule: "High HTTP 5xx Error Rate (>5%)"
├── screenshots/                   # Verification screenshots for Q1 & Q2
├── docker-compose.yml             # Optional local Docker Compose baseline
├── kind-config.yaml               # Kind cluster config with NodePort mappings (30080, 30900, 30300)
└── PR_DESCRIPTION.md              # Pull Request submission template
```

---

## Application URLs & Container Images

### Docker Hub Images
| Component | Image Tag | Registry Link |
|---|---|---|
| Backend | `shubh0071/bookstore-backend:1.0.0` (`:latest`) | https://hub.docker.com/r/shubh0071/bookstore-backend |
| Frontend | `shubh0071/bookstore-frontend:1.0.0` (`:latest`) | https://hub.docker.com/r/shubh0071/bookstore-frontend |

### Live Service URLs (Kind Cluster via NodePort)
| Service | URL | Credentials / Notes |
|---|---|---|
| Online Bookstore Frontend | http://localhost:30080 | React + Vite served by Nginx; `/api/*` proxied to `backend:3000` |
| Backend Health Endpoint | http://localhost:30080/health | Returns `{"status":"ok","database":"connected"}` |
| Backend Metrics Endpoint | http://localhost:30080/metrics | Prometheus metrics from `prom-client` |
| Prometheus UI & Targets | http://localhost:30900/targets | Scrapes `bookstore-backend`, `kube-state-metrics`, `kubernetes-cadvisor` |
| Grafana Dashboard | http://localhost:30300/d/online-bookstore-monitoring/online-bookstore-monitoring | `admin` / `admin` (anonymous read/admin also enabled for local lab) |
| Grafana Alerting Rules | http://localhost:30300/alerting/list | Rule: `High HTTP 5xx Error Rate (>5%)` |

---

## Q1: Containerization & Kubernetes Deployment

### 1. Build and Push Docker Images
```bash
docker buildx build --provenance=false --platform linux/amd64 \
  -t shubh0071/bookstore-backend:1.0.0 -t shubh0071/bookstore-backend:latest --push ./backend

docker buildx build --provenance=false --platform linux/amd64 \
  -t shubh0071/bookstore-frontend:1.0.0 -t shubh0071/bookstore-frontend:latest --push ./frontend
```

### 2. Create Cluster & Deploy Kubernetes Manifests
```bash
kind create cluster --config kind-config.yaml
kubectl apply -f k8s/
kubectl wait --for=condition=ready pod --all -n bookstore --timeout=120s
```

Key design details:
- **Service DNS**: `bookstore-config` sets `DB_HOST=postgres.bookstore.svc.cluster.local`. The backend constructs `DATABASE_URL` from `ConfigMap` + `Secret` environment variables (`postgresql://$(POSTGRES_USER):$(POSTGRES_PASSWORD)@$(DB_HOST):$(DB_PORT)/$(POSTGRES_DB)`).
- **Persistence**: `postgres-pvc` (`1Gi`, `ReadWriteOnce`) mounts at `/var/lib/postgresql/data` with `PGDATA=/var/lib/postgresql/data/pgdata`.
- **Probes & Resources**: Both `frontend` and `backend` define CPU/memory `requests` and `limits`. `backend` uses HTTP `readinessProbe` and `livenessProbe` on `/health` (which verifies PostgreSQL connectivity with `SELECT 1`).

### 3. Q1 Verification Commands & Output
```bash
kubectl get pods,svc,pvc,ingress,configmap,secret -n bookstore
```
```text
NAME                            READY   STATUS    RESTARTS   AGE
pod/backend-569f995f96-zq6qj    1/1     Running   0          11m
pod/frontend-75f7cf598d-sv6xk   1/1     Running   0          20m
pod/postgres-8cff77678-lqgw7    1/1     Running   0          11m

NAME               TYPE        CLUSTER-IP      EXTERNAL-IP   PORT(S)        AGE
service/backend    ClusterIP   10.96.125.44    <none>        3000/TCP       27m
service/frontend   NodePort    10.96.200.224   <none>        80:30080/TCP   27m
service/postgres   ClusterIP   10.96.209.223   <none>        5432/TCP       27m

NAME                                 STATUS   VOLUME                                     CAPACITY   ACCESS MODES   STORAGECLASS   AGE
persistentvolumeclaim/postgres-pvc   Bound    pvc-bc3b5cd8-6387-4a7c-81bf-5efc1bbd3cc8   1Gi        RWO            standard       27m
```

API smoke tests:
```bash
curl http://localhost:30080/health
# {"status":"ok","database":"connected"}

curl http://localhost:30080/api/books
# [{"id":1,"title":"The Kubernetes Book","author":"Nigel Poulton","price":"29.99",...}, ...]

curl -X POST http://localhost:30080/api/orders -H "Content-Type: application/json" -d '{"bookIds":[1]}'
# {"message":"Demo order accepted","bookIds":[1],"orderId":"ORD-..."}
```

![Online Bookstore UI & Demo Order](screenshots/01-bookstore-ui-order.png)

---

## Q2: Monitoring, Dashboarding & Alerting

### 1. Deploy Monitoring Stack
```bash
kubectl apply -f k8s/monitoring/
kubectl wait --for=condition=ready pod --all -n monitoring --timeout=120s
```

Verify monitoring pods:
```bash
kubectl get pods,svc -n monitoring
```
```text
NAME                                      READY   STATUS    RESTARTS   AGE
pod/grafana-6d48595898-sdnvj              1/1     Running   0          6m11s
pod/kube-state-metrics-6f4f96f7d5-lpz9p   1/1     Running   0          8m8s
pod/prometheus-574c778b5c-n7k8p           1/1     Running   0          8m8s

NAME                         TYPE        CLUSTER-IP      EXTERNAL-IP   PORT(S)          AGE
service/grafana              NodePort    10.96.204.88    <none>        3000:30300/TCP   8m8s
service/kube-state-metrics   ClusterIP   10.96.71.224    <none>        8080/TCP         8m8s
service/prometheus           NodePort    10.96.236.148   <none>        9090:30900/TCP   8m8s
```

### 2. Prometheus Scrape Configuration & Targets
[`prometheus/prometheus.yml`](prometheus/prometheus.yml) configures Prometheus to scrape:
- `bookstore-backend` (`backend.bookstore.svc.cluster.local:3000/metrics`)
- `kube-state-metrics` (`kube-state-metrics.monitoring.svc.cluster.local:8080`)
- `kubernetes-cadvisor` (Kubelet `/metrics/cadvisor` via Kubernetes API proxy using ServiceAccount RBAC)
- `prometheus` (`localhost:9090`)

All 4 targets report **`UP`**:

![Prometheus Targets UP](screenshots/02-prometheus-targets.png)

### 3. PromQL Queries & Explanations

1. **HTTP request rate**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   - **Explanation**: `rate(http_requests_total[5m])` computes the per-second average increase of the `http_requests_total` counter over a 5-minute sliding window for every `(method, route, status_code)` label combination, and `sum(...)` aggregates across all routes and status codes into a single total requests-per-second (req/s) rate.
   - **Observed result**: `0.2037 req/s` (rising with load).
   - ![PromQL Query 1](screenshots/03-promql-query1.png)

2. **HTTP requests grouped by status code**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   - **Explanation**: Sums the cumulative `http_requests_total` counter grouped by the `status_code` label (`200`, `201`, `500`), collapsing `method` and `route` dimensions so total responses per HTTP status class can be inspected directly.
   - **Observed result**: `status_code="200": 173`, `status_code="201": 3`, `status_code="500": 50`.
   - ![PromQL Query 2](screenshots/04-promql-query2.png)

3. **CPU usage for containers in the `bookstore` namespace**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   - **Explanation**: Computes the per-second CPU core usage (`rate` over `[5m]` of cumulative CPU seconds from cAdvisor) across all real application containers (`container!=""`, excluding the pause container `container!="POD"`) in the `bookstore` namespace, summed into total CPU cores consumed.
   - **Observed result**: `0.0159` CPU cores.
   - ![PromQL Query 3](screenshots/05-promql-query3.png)

### 4. Grafana Dashboard (`Online Bookstore Monitoring`)
Exported dashboard: [`grafana/online-bookstore-dashboard.json`](grafana/online-bookstore-dashboard.json)

| Panel | Title | PromQL Query | Visualization |
|---|---|---|---|
| 1 | HTTP Request Rate Over Time | `sum(rate(http_requests_total[5m]))` | Time series (req/s) |
| 2 | HTTP Requests Grouped by Status Code | `sum by (status_code) (http_requests_total)` | Time series (stacked bars) |
| 3 | Backend CPU Usage | `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container="backend"}[5m]))` & namespace total | Time series (cores) |
| 4 | Backend Pod Readiness | `sum(kube_pod_status_ready{namespace="bookstore", pod=~"backend.*", condition="true"})` | Stat (`1`, green >= 1) |
| 5 | HTTP 5xx Error Rate (%) | `((sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100` | Time series (% with 5% threshold) |

![Grafana Online Bookstore Monitoring Dashboard](screenshots/06-grafana-dashboard.png)

### 5. Grafana Alerting Rule (`High HTTP 5xx Error Rate (>5%)`)
Defined in [`grafana/alert-rules.yaml`](grafana/alert-rules.yaml):
- **Rule Name**: `High HTTP 5xx Error Rate (>5%)`
- **Evaluation Interval / Pending Duration**: Evaluates every `30s`; fires after `for: 2m` (2 consecutive minutes)
- **Queries & Minimum-Traffic Condition**:
  - **Query `A` (5xx Error Rate %)**:
    ```promql
    ((sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100
    ```
  - **Query `B` (Total Request Rate)**:
    ```promql
    sum(rate(http_requests_total[5m]))
    ```
  - **Condition `C` (Math Expression)**:
    ```text
    $A > 5 && $B > 0.01
    ```
  - **Why false alerts are avoided**: `clamp_min(..., 0.001)` prevents division-by-zero, `or vector(0)` prevents `NoData` when no 5xx errors exist, and `$B > 0.01` enforces a minimum traffic floor (>0.01 req/s) so idle periods or single stray errors under zero traffic never trigger false alerts.
- **Controlled Demonstration**: Calling `/api/simulate-error` alongside normal `/api/books` traffic drove the 5xx rate to ~41.4% (at ~1.23 req/s total), transitioning the rule from `Normal` -> `Pending` -> `Firing` after 2 consecutive minutes.

![Grafana Alert Rule Firing](screenshots/07-grafana-alert-firing.png)

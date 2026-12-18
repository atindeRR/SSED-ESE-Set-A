# SSED (AI316B) ESE Set A — Online Bookstore Kubernetes Deployment & Monitoring

- **Student Name:** Pragati Gupta
- **University Roll Number:** `202401100500127`
- **GitHub Fork:** https://github.com/Pragatigupta2508/SSED-ESE-Set-A
- **Working Branch:** `ese-set-a`
- **Cluster:** Minikube (`v1.39.0`, Docker driver, Kubernetes `v1.37.0`)

---

## Architecture & Repository Layout

```text
.
├── backend/
│   ├── Dockerfile                 # Optimized production Node 20 Alpine image (non-root user)
│   ├── .dockerignore
│   ├── package.json
│   └── src/server.js              # Express API (/health, /api/books, /api/orders, /metrics)
├── frontend/
│   ├── Dockerfile                 # Multi-stage Vite build -> Nginx 1.27 Alpine
│   ├── .dockerignore
│   ├── nginx.conf                 # Serves SPA & reverse-proxies /api/, /health, /metrics -> backend:3000
│   └── src/main.jsx               # React UI calling relative /api/* endpoints
├── k8s/
│   ├── 00-namespace.yaml          # Namespace: bookstore
│   ├── 01-configmap.yaml          # Non-sensitive config (DB_HOST, DB_PORT, DB_NAME, PORT)
│   ├── 02-secret.yaml             # PostgreSQL credentials (POSTGRES_USER, POSTGRES_PASSWORD)
│   ├── 03-database-pvc.yaml       # 1Gi RWO PersistentVolumeClaim (postgres-pvc)
│   ├── 04-database.yaml           # PostgreSQL 16 Deployment + ClusterIP Service (postgres:5432)
│   ├── 05-backend.yaml            # Backend Deployment (2 replicas, probes, limits) + ClusterIP Service
│   ├── 06-frontend.yaml           # Frontend Deployment (2 replicas, limits) + NodePort Service (30088)
│   ├── 07-ingress.yaml            # Standard Ingress manifest (bookstore.local -> frontend:80)
│   └── 08-hpa.yaml                # HorizontalPodAutoscaler for backend
├── prometheus/
│   └── prometheus.yml             # Scrape config (bookstore-backend endpoints, cAdvisor, kube-state-metrics)
├── monitoring/
│   ├── k8s-monitoring.yaml        # Prometheus, kube-state-metrics, Grafana, RBAC in namespace monitoring
│   ├── online-bookstore-dashboard.json  # Exported Grafana dashboard ("Online Bookstore Monitoring")
│   └── alert-rule.json            # Exported Grafana alert rule ("High HTTP 5xx Error Rate (>5%)")
├── screenshots/                   # Verification screenshots for Q1 & Q2
└── docker-compose.yml             # Local multi-container compose file
```

---

## Q1 — Containerization and Kubernetes Deployment

### Part A: Docker Images & Registry Links

1. **Backend (`backend/Dockerfile`)**:
   - Base image: `node:20-alpine`
   - Installs production dependencies only (`npm install --omit=dev && npm cache clean --force`)
   - Runs as non-root `node` user
   - Reads database connection string from `DATABASE_URL` (with fallback construction from `DB_HOST`, `DB_PORT`, `DB_NAME`, `POSTGRES_USER`, `POSTGRES_PASSWORD`)
   - **Image:** [`pragatigupta25/bookstore-backend:1.0.0`](https://hub.docker.com/r/pragatigupta25/bookstore-backend) (also tagged `:latest`)

2. **Frontend (`frontend/Dockerfile`)**:
   - **Multi-stage build:**
     - Stage 1 (`node:20-alpine` as `builder`): installs dependencies and compiles React/Vite assets (`npm run build`).
     - Stage 2 (`nginx:1.27-alpine`): copies static `dist/` output and `nginx.conf` to serve the app on port `80` and reverse-proxy `/api/`, `/health`, and `/metrics` to `http://backend:3000`.
   - **Image:** [`pragatigupta25/bookstore-frontend:1.0.0`](https://hub.docker.com/r/pragatigupta25/bookstore-frontend) (also tagged `:latest`)

#### Build & Push Commands
```powershell
docker build -t pragatigupta25/bookstore-backend:1.0.0 -t pragatigupta25/bookstore-backend:latest ./backend
docker build -t pragatigupta25/bookstore-frontend:1.0.0 -t pragatigupta25/bookstore-frontend:latest ./frontend

docker push pragatigupta25/bookstore-backend:1.0.0
docker push pragatigupta25/bookstore-backend:latest
docker push pragatigupta25/bookstore-frontend:1.0.0
docker push pragatigupta25/bookstore-frontend:latest
```

### Part B: Kubernetes Deployment (`bookstore` Namespace)

#### Apply Manifests
```powershell
minikube start --driver=docker
kubectl apply -f k8s/
```

#### Key Manifest Highlights
- **Namespace:** `bookstore` (`k8s/00-namespace.yaml`)
- **Service DNS:** `ConfigMap` sets `DB_HOST: postgres.bookstore.svc.cluster.local`, and `backend` constructs `DATABASE_URL` via Kubernetes env interpolation (`postgresql://$(POSTGRES_USER):$(POSTGRES_PASSWORD)@$(DB_HOST):$(DB_PORT)/$(DB_NAME)`).
- **Persistence:** `postgres-pvc` (`1Gi`, `ReadWriteOnce`, `standard` StorageClass) mounted at `/var/lib/postgresql/data` with `PGDATA=/var/lib/postgresql/data/pgdata`.
- **Resource Requests & Limits:**
  - `backend`: requests `100m` CPU / `128Mi` memory; limits `300m` CPU / `256Mi` memory.
  - `frontend`: requests `50m` CPU / `64Mi` memory; limits `200m` CPU / `128Mi` memory.
- **Health Probes:** `backend` configures both `readinessProbe` and `livenessProbe` on `HTTP GET /health:3000` (which runs `SELECT 1` against PostgreSQL).
- **Exposure:** `frontend` is exposed via `NodePort` (`30088`) and `k8s/07-ingress.yaml` (`bookstore.local`). For local access with Minikube Docker driver, port-forwarding is exposed at `http://127.0.0.1:8082`.

#### Application & Service URLs

| Component | Access Method | URL / Endpoint |
|---|---|---|
| Online Bookstore Frontend | `kubectl port-forward -n bookstore svc/frontend 8082:80` | `http://127.0.0.1:8082` |
| Online Bookstore Frontend (NodePort) | `minikube service frontend -n bookstore --url` | NodePort `30088` |
| Backend API (Books) | Via Frontend Proxy / ClusterIP `backend:3000` | `http://127.0.0.1:8082/api/books` |
| Backend API (Orders) | Via Frontend Proxy / ClusterIP `backend:3000` | `http://127.0.0.1:8082/api/orders` |
| Backend Health | Via Frontend Proxy / ClusterIP `backend:3000` | `http://127.0.0.1:8082/health` |
| Backend Metrics | Via Frontend Proxy / ClusterIP `backend:3000` | `http://127.0.0.1:8082/metrics` |
| Prometheus UI | `kubectl port-forward -n monitoring svc/prometheus 9091:9090` | `http://127.0.0.1:9091` (NodePort `30090`) |
| Grafana UI | `kubectl port-forward -n monitoring svc/grafana 3031:3000` | `http://127.0.0.1:3031` (NodePort `30300`, `admin`/`admin`) |

#### Q1 Verification Evidence

```text
$ kubectl get pods,svc,pvc -n bookstore
NAME                            READY   STATUS    RESTARTS   AGE
pod/backend-7dcf7c5545-7n24g    1/1     Running   0          12m
pod/backend-7dcf7c5545-89gm5    1/1     Running   0          12m
pod/frontend-78cc46b9f-k6jf4    1/1     Running   0          12m
pod/frontend-78cc46b9f-s76nm    1/1     Running   0          12m
pod/postgres-658bd5f469-b5khc   1/1     Running   0          12m

NAME               TYPE        CLUSTER-IP     EXTERNAL-IP   PORT(S)        AGE
service/backend    ClusterIP   10.99.50.192   <none>        3000/TCP       12m
service/frontend   NodePort    10.96.144.12   <none>        80:30088/TCP   11m
service/postgres   ClusterIP   10.111.90.85   <none>        5432/TCP       12m

NAME                                 STATUS   VOLUME                                     CAPACITY   ACCESS MODES   STORAGECLASS   AGE
persistentvolumeclaim/postgres-pvc   Bound    pvc-b246d3d7-bf40-4d52-995a-1d8fdf3d0273   1Gi        RWO            standard       12m
```

- **Health Check (`GET /health`):**
  ```json
  {"status":"ok","database":"connected"}
  ```
- **Catalogue (`GET /api/books`):** Returns all 4 seeded books from PostgreSQL.
- **Demo Order (`POST /api/orders` with `{"bookIds":[1,2]}`):**
  ```json
  {"message":"Demo order accepted","bookIds":[1,2],"orderId":"ORD-1797567955579"}
  ```
- **UI Screenshot (Book Catalogue & Demo Order Confirmation):**
  ![Online Bookstore UI](screenshots/01-bookstore-ui-order.png)

---

## Q2 — Monitoring, Dashboarding and Alerting

### Part A: Application Metrics & Prometheus

#### Setup Commands
```powershell
kubectl apply -f monitoring/k8s-monitoring.yaml
kubectl create configmap prometheus-config --from-file=prometheus.yml=prometheus/prometheus.yml -n monitoring --dry-run=client -o yaml | kubectl apply -f -
kubectl rollout restart deployment/prometheus -n monitoring

# Port-forward Prometheus and Grafana locally
kubectl port-forward -n monitoring svc/prometheus 9091:9090
kubectl port-forward -n monitoring svc/grafana 3031:3000
```

#### Backend `/metrics` Instrumentation
`backend/src/server.js` uses `prom-client` (`client.collectDefaultMetrics()` + `http_requests_total` Counter with labels `method`, `route`, `status_code`):
```text
# HELP http_requests_total Total HTTP requests
# TYPE http_requests_total counter
http_requests_total{method="GET",route="/health",status_code="200"} 194
http_requests_total{method="GET",route="/metrics",status_code="200"} 34
http_requests_total{method="POST",route="/api/orders",status_code="201"} 5
http_requests_total{method="GET",route="/api/books",status_code="200"} 59
http_requests_total{method="POST",route="/api/books",status_code="500"} 46
```

#### Prometheus Scrape Targets (`prometheus/prometheus.yml`)
Prometheus scrapes:
1. `bookstore-backend`: Kubernetes `endpoints` service discovery in namespace `bookstore` for service `backend` port `http` (`/metrics`).
2. `kube-state-metrics`: `kube-state-metrics.monitoring.svc.cluster.local:8080`.
3. `kubernetes-cadvisor`: Node cAdvisor metrics via Kubernetes API proxy (`/api/v1/nodes/<node>/proxy/metrics/cadvisor`).
4. `prometheus`: `localhost:9090`.

All 5 targets report **`UP`**:
![Prometheus Targets](screenshots/02-prometheus-targets.png)

#### PromQL Queries & Explanations

1. **Query 1 — HTTP request rate:**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   - **Explanation:** `rate(http_requests_total[5m])` calculates the per-second average rate of increase of the monotonic `http_requests_total` counter across each label combination over a 5-minute sliding window, handling counter resets automatically. `sum(...)` aggregates across both `backend` pods, HTTP methods, routes, and status codes to yield total API throughput in requests/second (observed rising from ~`0.15 req/s` to ~`0.70 req/s` during testing).
   - ![PromQL Query 1](screenshots/03-promql-query1-rate.png)

2. **Query 2 — HTTP requests grouped by status code:**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   - **Explanation:** Aggregates the cumulative `http_requests_total` counter across all pods, methods, and routes while preserving the `status_code` label. This separates successful traffic (`200`, `201`) from client/server errors (`500`) so error spikes are immediately visible (observed `status_code="200"`, `status_code="201"`, and `status_code="500"`).
   - ![PromQL Query 2](screenshots/04-promql-query2-status-codes.png)

3. **Query 3 — CPU usage for containers in the `bookstore` namespace:**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   - **Explanation:** `container_cpu_usage_seconds_total` is a cumulative CPU-seconds counter exposed by kubelet cAdvisor. Filtering `container!=""` and `container!="POD"` excludes pod-level cgroup aggregates and pause containers so container CPU isn't double-counted. Taking `rate(...[5m])` and summing across all containers in `namespace="bookstore"` yields total CPU cores consumed by the Bookstore workload (observed ~`0.004` to ~`0.037` cores).
   - ![PromQL Query 3](screenshots/05-promql-query3-cpu.png)

---

### Part B: Grafana Dashboard (`Online Bookstore Monitoring`)

- **Datasource:** Provisioned Prometheus datasource (`uid: prometheus`, `http://prometheus.monitoring.svc.cluster.local:9090`)
- **Exported Dashboard JSON:** [`monitoring/online-bookstore-dashboard.json`](monitoring/online-bookstore-dashboard.json)
- **Panels Implemented:**
  1. **HTTP Request Rate Over Time** (`timeseries`, unit `reqps`): `sum(rate(http_requests_total[5m]))`
  2. **HTTP Requests Grouped by Status Code** (`timeseries`): `sum by (status_code) (http_requests_total)`
  3. **Backend CPU Usage (Namespace & Container)** (`timeseries`): Namespace sum + per-pod `container="backend"` CPU rate
  4. **Backend Pod Availability & Readiness** (`stat`, via `kube-state-metrics`): `kube_deployment_status_replicas_available{namespace="bookstore", deployment="backend"}` and `sum(kube_pod_status_ready{namespace="bookstore", pod=~"backend-.*", condition="true"})` (showing `2` available / `2` ready pods)
  5. **HTTP 5xx Error Rate (%)** (`timeseries`, unit `percent`): Guarded 5xx error percentage

![Grafana Dashboard](screenshots/06-grafana-dashboard.png)

---

### Part C: Grafana Alerting (`High HTTP 5xx Error Rate (>5%)`)

- **Exported Alert Rule JSON:** [`monitoring/alert-rule.json`](monitoring/alert-rule.json)
- **Folder / Evaluation Group:** `Bookstore Alerts` / `bookstore-slo-alerts`
- **Evaluation Interval & Pending Period:** Evaluates every `30s`, fires after `for: 2m` (2 consecutive minutes above threshold)
- **Alert Expression (with Minimum-Traffic Guard):**
  ```promql
  (
    (sum(rate(http_requests_total{status_code=~"5.."}[2m])) or vector(0))
    /
    clamp_min(sum(rate(http_requests_total[2m])), 0.05)
  ) * 100
  * (sum(rate(http_requests_total[2m])) > bool 0.05)
  ```
- **Threshold Condition:** `LAST() > 5` (`noDataState: "OK"`, `execErrState: "Error"`)
- **Avoiding False Alerts on Idle/Low Traffic:**
  1. `clamp_min(..., 0.05)` prevents division-by-zero when traffic is zero or near-zero.
  2. `(sum(rate(http_requests_total[2m])) > bool 0.05)` multiplies the result by `0` whenever total traffic is `<= 0.05 req/s` (~3 requests/minute), ensuring a single isolated error or idle period never pages falsely.
  3. `or vector(0)` and `noDataState: "OK"` prevent `NoData` alert noise when no 5xx time series have been emitted yet.
- **Controlled Fault Demonstration:**
  Triggered alternating `GET /api/books` (`200`) and `POST /api/books` with invalid numeric price (`500 Internal server error`) for >2 minutes, pushing the 5xx error rate to ~28–33%. The rule transitioned `Normal -> Pending -> Firing (Alerting)` after 2 consecutive minutes, and automatically resolved back to `Normal` once fault traffic ceased.

| Firing State (Controlled 5xx Fault > 2m) | Resolved Normal State (Post-Test / Idle Guard) |
|---|---|
| ![Grafana Alert Firing](screenshots/07a-grafana-alert-firing.png) | ![Grafana Alert Normal](screenshots/07b-grafana-alert-resolved-normal.png) |

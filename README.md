# Online Bookstore — Kubernetes Deployment & Monitoring (SSED ESE Set A)

| Particular | Details |
|---|---|
| **Student Name** | Shubham Mishra |
| **University Roll Number** | 202401100300245 |
| **Forked Repository** | https://github.com/SHUBHAM-MISHRA574/SSED-ESE-Set-A |
| **Upstream Repository** | https://github.com/atindeRR/SSED-ESE-Set-A |
| **Docker Hub Namespace** | `shubhammishra108` |
| **Cluster** | Minikube (`v1.39.0`, Kubernetes `v1.37.0`, containerd `2.3.4`) |

---

## Container Images (Docker Hub)

| Service | Image | Docker Hub URL |
|---|---|---|
| Backend API | `shubhammishra108/bookstore-backend:latest` (`:v1.0.0`) | https://hub.docker.com/r/shubhammishra108/bookstore-backend |
| Frontend Web | `shubhammishra108/bookstore-frontend:latest` (`:v1.0.0`) | https://hub.docker.com/r/shubhammishra108/bookstore-frontend |

---

## Application & Monitoring URLs

| Service | Access via Minikube NodePort | Access via `kubectl port-forward` |
|---|---|---|
| **Bookstore Frontend** | `http://192.168.49.2:30080` | `http://localhost:18080` (`kubectl port-forward -n bookstore svc/frontend 18080:80`) |
| **Prometheus UI** | `http://192.168.49.2:30090` | `http://localhost:19090` (`kubectl port-forward -n monitoring svc/prometheus 19090:9090`) |
| **Grafana UI** (`admin` / `admin`) | `http://192.168.49.2:30300` | `http://localhost:13000` (`kubectl port-forward -n monitoring svc/grafana 13000:3000`) |

---

## Repository Structure

```text
├── backend/
│   ├── Dockerfile                 # Optimized Node 20 Alpine image (non-root user)
│   ├── .dockerignore
│   ├── package.json
│   └── src/server.js              # Express API, PostgreSQL pool, /health, /metrics, /api/simulate-error
├── frontend/
│   ├── Dockerfile                 # Multi-stage build (node:20-alpine -> nginx:1.27-alpine)
│   ├── .dockerignore
│   ├── nginx.conf                 # Serves SPA and proxies /api/, /health, /metrics to backend:3000
│   └── src/main.jsx               # React UI calling relative /api/* paths behind Nginx
├── k8s/
│   ├── 00-namespace.yaml          # Namespace: bookstore
│   ├── 01-configmap.yaml          # Non-sensitive DB host/port/name & app port
│   ├── 02-secret.yaml             # PostgreSQL username & password
│   ├── 03-database-pvc.yaml       # 1Gi ReadWriteOnce PVC for PostgreSQL
│   ├── 04-database.yaml           # PostgreSQL 16 Deployment + ClusterIP Service
│   ├── 05-backend.yaml            # Backend Deployment (2 replicas, probes, limits) + ClusterIP Service
│   ├── 06-frontend.yaml           # Frontend Deployment (2 replicas, limits) + NodePort Service (30080)
│   ├── 07-ingress.yaml            # Standard Ingress manifest (bookstore.local)
│   └── 08-hpa.yaml                # HorizontalPodAutoscaler for backend (2..5 replicas @ 70% CPU)
├── prometheus/
│   └── prometheus.yml             # Scrape config for bookstore-backend, kube-state-metrics, cAdvisor
├── monitoring/
│   ├── 00-namespace.yaml          # Namespace: monitoring
│   ├── 01-prometheus-rbac.yaml    # ServiceAccount & ClusterRole for Kubernetes SD & cAdvisor
│   ├── 02-prometheus-config.yaml  # ConfigMap holding prometheus.yml
│   ├── 03-prometheus.yaml         # Prometheus Deployment + NodePort Service (30090)
│   ├── 04-kube-state-metrics.yaml # kube-state-metrics RBAC, Deployment + ClusterIP Service
│   ├── 05-grafana.yaml            # Grafana Deployment + datasource, dashboard & alert provisioning
│   └── 06-grafana-dashboard-cm.yaml
├── grafana/
│   └── online-bookstore-monitoring.json  # Exported Grafana Dashboard JSON
├── screenshots/                   # Verification screenshots for Q1 & Q2
├── docker-compose.yml             # Local full-stack Docker Compose setup
└── README.md
```

---

## Q1: Containerization & Kubernetes Deployment

### Part A — Build & Push Docker Images

1. **Backend (`backend/Dockerfile`)**: Uses `node:20-alpine`, installs production dependencies (`npm install --omit=dev`), runs as non-root `node` user, and connects to PostgreSQL via `DATABASE_URL` (injected in Kubernetes from `bookstore-config` ConfigMap and `bookstore-secret` Secret using `postgres.bookstore.svc.cluster.local`).
2. **Frontend (`frontend/Dockerfile`)**: Multi-stage build using `node:20-alpine` to compile the Vite React app (`VITE_API_URL=""`) and `nginx:1.27-alpine` to serve static assets and reverse-proxy `/api/`, `/health`, and `/metrics` to `http://backend:3000`.

```bash
docker build -t shubhammishra108/bookstore-backend:latest -t shubhammishra108/bookstore-backend:v1.0.0 ./backend
docker build -t shubhammishra108/bookstore-frontend:latest -t shubhammishra108/bookstore-frontend:v1.0.0 ./frontend

docker push shubhammishra108/bookstore-backend:latest
docker push shubhammishra108/bookstore-backend:v1.0.0
docker push shubhammishra108/bookstore-frontend:latest
docker push shubhammishra108/bookstore-frontend:v1.0.0
```

### Part B — Deploy to Kubernetes

```bash
kubectl apply -f k8s/
```

### Q1 Verification Output

```text
$ kubectl get pods,svc,pvc,hpa -n bookstore
NAME                            READY   STATUS    RESTARTS      AGE
pod/backend-6446d84b9-9cq5c     1/1     Running   2 (12m ago)   12m
pod/backend-6446d84b9-ctfs9     1/1     Running   0             12m
pod/frontend-6b7499cc4b-bx99g   1/1     Running   0             12m
pod/frontend-6b7499cc4b-wrrr8   1/1     Running   0             12m
pod/postgres-7cd5b776b5-4nk2h   1/1     Running   0             12m

NAME               TYPE        CLUSTER-IP      EXTERNAL-IP   PORT(S)        AGE
service/backend    ClusterIP   10.105.251.10   <none>        3000/TCP       21m
service/frontend   NodePort    10.108.93.60    <none>        80:30080/TCP   21m
service/postgres   ClusterIP   10.101.1.177    <none>        5432/TCP       21m

NAME                                 STATUS   VOLUME                                     CAPACITY   ACCESS MODES   STORAGECLASS   AGE
persistentvolumeclaim/postgres-pvc   Bound    pvc-b2cd7a19-a4dc-40f7-be9a-4d070dc6e22a   1Gi        RWO            standard       21m

NAME                                              REFERENCE            TARGETS       MINPODS   MAXPODS   REPLICAS   AGE
horizontalpodautoscaler.autoscaling/backend-hpa   Deployment/backend   cpu: 6%/70%   2         5         2          21m
```

API verification through the frontend Nginx proxy:

```bash
$ curl -s http://localhost:18080/health
{"status":"ok","database":"connected"}

$ curl -s http://localhost:18080/api/books
[{"id":1,"title":"The Kubernetes Book","author":"Nigel Poulton","price":"29.99",...},...]

$ curl -s -X POST http://localhost:18080/api/orders -H "Content-Type: application/json" -d '{"bookIds":[1]}'
{"message":"Demo order accepted","bookIds":[1],"orderId":"ORD-1797568386426"}
```

![Online Bookstore UI](screenshots/01-bookstore-app.png)

---

## Q2: Monitoring, Dashboarding & Alerting

### Part A — Prometheus Setup & Scrape Targets

Deploy Prometheus, `kube-state-metrics`, and Grafana in the `monitoring` namespace:

```bash
kubectl apply -f monitoring/
```

`prometheus/prometheus.yml` discovers and scrapes:
- **`bookstore-backend`**: Endpoints of the `backend` Service in the `bookstore` namespace (`/metrics` on port `3000`).
- **`kube-state-metrics`**: Pod readiness and deployment state metrics from `kube-state-metrics.monitoring.svc.cluster.local:8080`.
- **`kubernetes-cadvisor`**: Node cAdvisor container CPU/memory metrics via Kubernetes API proxy (`/api/v1/nodes/<node>/proxy/metrics/cadvisor`).

All scrape targets verified `UP`:

![Prometheus Targets](screenshots/02-prometheus-targets.png)

### PromQL Queries & Explanations

1. **HTTP request rate (5-minute rate across all backend pods)**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   - **Explanation**: Computes the per-second rate of change of the `http_requests_total` counter over a 5-minute rolling window and sums across all backend instances/labels to measure total API throughput (`req/s`).
   - **Observed Output**: `0.6949709375789739` req/s (growing to `~1.2 req/s` during load test).

   ![PromQL Query 1](screenshots/03-promql-query1-request-rate.png)

2. **HTTP requests grouped by status code**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   - **Explanation**: Aggregates cumulative HTTP request counts grouped by `status_code` (`200`, `201`, `500`), enabling immediate visibility into successful responses versus server errors.
   - **Observed Output**: `status_code="200": 349`, `status_code="201": 2` (and `500` series during error injection).

   ![PromQL Query 2](screenshots/04-promql-query2-status-codes.png)

3. **CPU usage for containers in the `bookstore` namespace**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   - **Explanation**: Calculates total CPU cores consumed per second by active application containers (`backend`, `frontend`, `postgres`) in the `bookstore` namespace, excluding pause (`POD`) and cgroup summary rows.
   - **Observed Output**: `0.012117740530825363` cores/s.

   ![PromQL Query 3](screenshots/05-promql-query3-bookstore-cpu.png)

### Part B — Grafana Dashboard (`Online Bookstore Monitoring`)

Grafana is provisioned automatically with the Prometheus datasource (`uid: prometheus`) and dashboard JSON exported at [grafana/online-bookstore-monitoring.json](grafana/online-bookstore-monitoring.json), featuring:
1. **HTTP Request Rate Over Time** (`timeseries` — `sum(rate(http_requests_total[5m]))`)
2. **HTTP Requests Grouped by Status Code** (`timeseries` — `sum by (status_code) (http_requests_total)`)
3. **Backend & Bookstore CPU Usage** (`timeseries` — namespace total & backend container CPU cores/s)
4. **Backend Pod Readiness (kube-state-metrics)** (`stat` — `sum(kube_pod_status_ready{namespace="bookstore", pod=~"backend-.*", condition="true"})`, showing `2`)
5. **HTTP 5xx Error Rate (%)** (`timeseries` — percentage of 5xx responses)

![Grafana Dashboard](screenshots/06-grafana-dashboard.png)

### Part C — Alerting (`High HTTP 5xx Error Rate (>5% for 2m)`)

Provisioned in [monitoring/05-grafana.yaml](monitoring/05-grafana.yaml) (`folder: Bookstore Alerts`, `interval: 30s`, `for: 2m`):
- **Query A (5xx %)**:
  ```promql
  ((sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.05)) * 100
  ```
- **Query B (Total Request Rate)**:
  ```promql
  sum(rate(http_requests_total[5m])) or vector(0)
  ```
- **Alert Condition (`C`, Math Expression)**:
  ```text
  $A > 5 && $B > 0.01
  ```
- **Avoiding False Alerts When Idle**:
  1. `clamp_min(..., 0.05)` prevents division-by-zero or inflated percentages at near-zero RPS.
  2. The minimum-traffic gate `$B > 0.01` requires sustained traffic (`> 0.01 req/s`, i.e., more than 3 requests over 5 minutes) before the alert can trigger.
  3. `or vector(0)` ensures `0%` is returned cleanly when no 5xx errors exist, avoiding spurious `NoData` states.

- **Controlled Verification**: Triggered `/api/simulate-error` alongside `/api/books` for >2 minutes. The rule transitioned `Normal` -> `Pending` (at `5.19%`) -> **`Firing`** (at `27.36%` 5xx rate, `1.20 req/s`).

![Grafana Alert Firing](screenshots/07-grafana-alert-rule.png)

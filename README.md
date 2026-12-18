# Online Bookstore — Kubernetes Deployment & Monitoring (SSED ESE Set A)

## Student & Submission Details

| Field | Details |
|---|---|
| **Student Name** | Atharv Tayal |
| **University Roll Number** | `202401100300078` |
| **Course / Paper** | SSED (`AI316B`) — ESE Set A |
| **Forked GitHub Repository** | https://github.com/Atharv-Tayal-13/SSED-ESE-Set-A |
| **Upstream Repository** | https://github.com/atindeRR/SSED-ESE-Set-A |
| **Backend Docker Image** | [`atharv0452/bookstore-backend:1.0.0`](https://hub.docker.com/r/atharv0452/bookstore-backend) (`latest` also pushed) |
| **Frontend Docker Image** | [`atharv0452/bookstore-frontend:1.0.0`](https://hub.docker.com/r/atharv0452/bookstore-frontend) (`latest` also pushed) |

---

## Live Application & Monitoring URLs

When running on the `bookstore` Kind cluster (`kind-config.yaml` maps Ingress `80` and NodePorts `30080`, `30090`, `30300` to `localhost`):

| Service | URL | Access Method |
|---|---|---|
| **Online Bookstore Frontend** | `http://localhost/` | NGINX Ingress (`bookstore-ingress`) |
| **Online Bookstore Frontend (NodePort)** | `http://localhost:30080/` | Kubernetes NodePort (`30080`) |
| **Bookstore Books API** | `http://localhost/api/books` | Proxied via Frontend Nginx -> `backend:3000` |
| **Bookstore Orders API** | `http://localhost/api/orders` | Proxied via Frontend Nginx -> `backend:3000` |
| **Backend Health Endpoint** | `http://localhost:30080` / `kubectl port-forward svc/backend 3000:3000 -n bookstore` (`/health`) | ClusterIP `backend.bookstore.svc.cluster.local:3000` |
| **Backend Prometheus Metrics** | `http://localhost/metrics` | Proxied `/metrics` -> `backend:3000/metrics` |
| **Prometheus UI & Targets** | `http://localhost:30090/targets` | NodePort `30090` (`monitoring/prometheus`) |
| **Grafana Dashboard** | `http://localhost:30300/d/online-bookstore-monitoring/online-bookstore-monitoring` | NodePort `30300` (`admin` / `admin`) |
| **Grafana Alert Rules** | `http://localhost:30300/alerting/grafana/bookstore-high-5xx-rate/view` | NodePort `30300` (`admin` / `admin`) |

---

## Repository Structure

```text
.
├── backend/
│   ├── Dockerfile                 # Multi-stage Node 20 Alpine image (non-root user)
│   ├── .dockerignore
│   ├── package.json
│   └── src/server.js              # Express API, PG retry init, /health, /metrics
├── frontend/
│   ├── Dockerfile                 # Multi-stage Vite build -> Nginx 1.27 Alpine
│   ├── .dockerignore
│   ├── nginx.conf                 # Serves SPA + proxies /api/ and /metrics to backend:3000
│   ├── vite.config.js
│   └── src/main.jsx               # Uses relative API path for Nginx ingress/proxy compatibility
├── k8s/
│   ├── 00-namespace.yaml          # Namespace: bookstore
│   ├── 01-configmap.yaml          # Non-sensitive DB_HOST (Service DNS), DB_PORT, POSTGRES_DB, PORT
│   ├── 02-secret.yaml             # PostgreSQL credentials (POSTGRES_USER, POSTGRES_PASSWORD)
│   ├── 03-database-pvc.yaml       # 1Gi ReadWriteOnce PVC (postgres-pvc)
│   ├── 04-database.yaml           # PostgreSQL 16 Deployment + ClusterIP Service (postgres:5432)
│   ├── 05-backend.yaml            # Backend Deployment (probes, resource limits) + ClusterIP Service
│   ├── 06-frontend.yaml           # Frontend Deployment (resource limits) + NodePort Service (30080)
│   ├── 07-ingress.yaml            # NGINX Ingress routing / -> frontend:80
│   └── 08-hpa.yaml                # HorizontalPodAutoscaler for backend
├── prometheus/
│   └── prometheus.yml             # Scrape config (bookstore-backend, kube-state-metrics, cAdvisor)
├── monitoring/
│   ├── 00-namespace.yaml          # Namespace: monitoring
│   ├── 01-prometheus.yaml         # Prometheus RBAC, ConfigMap, Deployment, NodePort (30090)
│   ├── 02-kube-state-metrics.yaml # kube-state-metrics RBAC, Deployment, ClusterIP (8080)
│   ├── 03-grafana.yaml            # Grafana Deployment, Datasource & Dashboard Providers, NodePort (30300)
│   ├── 04-grafana-dashboards-cm.yaml
│   └── 05-grafana-alerting-cm.yaml
├── grafana/
│   ├── online-bookstore-monitoring.json  # Exported Grafana dashboard JSON
│   └── alert-rule.yaml                   # Provisioned Grafana Unified Alerting rule
├── screenshots/                   # Verification screenshots for Q1 and Q2
├── docker-compose.yml             # Local Docker Compose setup
├── kind-config.yaml               # Kind cluster configuration with port mappings
└── README.md
```

---

## Q1: Containerization & Kubernetes Deployment

### Part A — Docker Containerization

1. **Backend (`backend/Dockerfile`)**:
   - Multi-stage `node:20-alpine` build installing production dependencies (`npm install --omit=dev`).
   - Runs as non-root `node` user on port `3000`.
   - Reads `DATABASE_URL` (or `DB_HOST`, `DB_PORT`, `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`) from environment variables.
   - `backend/src/server.js` includes database startup retry logic (`initDb`) so pods cleanly wait for PostgreSQL readiness on initial boot.

2. **Frontend (`frontend/Dockerfile`)**:
   - Multi-stage build: Stage 1 (`node:20-alpine`) compiles the Vite React bundle with `VITE_API_URL=""` so browser requests use relative paths (`/api/books`, `/api/orders`).
   - Stage 2 (`nginx:1.27-alpine`) serves the static bundle and uses `frontend/nginx.conf` to reverse-proxy `/api/` and `/metrics` to `http://backend:3000`.

3. **Build & Push Commands**:
```bash
docker build -t atharv0452/bookstore-backend:1.0.0 -t atharv0452/bookstore-backend:latest ./backend
docker build -t atharv0452/bookstore-frontend:1.0.0 -t atharv0452/bookstore-frontend:latest ./frontend

docker push atharv0452/bookstore-backend:1.0.0
docker push atharv0452/bookstore-backend:latest
docker push atharv0452/bookstore-frontend:1.0.0
docker push atharv0452/bookstore-frontend:latest
```

### Part B — Kubernetes Deployment

1. **Create Cluster & Ingress Controller** (if using Kind):
```bash
kind create cluster --config kind-config.yaml
kubectl apply -f https://raw.githubusercontent.com/kubernetes/ingress-nginx/main/deploy/static/provider/kind/deploy.yaml
kubectl wait --namespace ingress-nginx --for=condition=ready pod --selector=app.kubernetes.io/component=controller --timeout=180s
```

2. **Deploy the Bookstore Application**:
```bash
kubectl apply -f k8s/
kubectl wait --namespace bookstore --for=condition=ready pod --all --timeout=180s
```

3. **Service DNS & Configuration**:
   - `bookstore-config` ConfigMap sets `DB_HOST: postgres.bookstore.svc.cluster.local`, `DB_PORT: "5432"`, `POSTGRES_DB: bookstore`, `PORT: "3000"`.
   - `bookstore-secret` Secret supplies `POSTGRES_USER` and `POSTGRES_PASSWORD`.
   - `k8s/05-backend.yaml` constructs `DATABASE_URL` dynamically from ConfigMap + Secret values and configures `/health` for both `livenessProbe` and `readinessProbe`, along with CPU/memory requests and limits.
   - `postgres-pvc` provides `1Gi` persistent storage mounted at `/var/lib/postgresql/data`.

### Q1 Verification Output

```text
$ kubectl get pods,svc,pvc,ingress -n bookstore
NAME                            READY   STATUS    RESTARTS      AGE
pod/backend-5f9d769ff9-hzjh4    1/1     Running   1 (14m ago)   16m
pod/frontend-589b648466-kk4lg   1/1     Running   0             16m
pod/postgres-58886669d9-66fff   1/1     Running   0             16m

NAME               TYPE        CLUSTER-IP      EXTERNAL-IP   PORT(S)        AGE
service/backend    ClusterIP   10.96.187.190   <none>        3000/TCP       16m
service/frontend   NodePort    10.96.132.45    <none>        80:30080/TCP   16m
service/postgres   ClusterIP   10.96.245.213   <none>        5432/TCP       16m

NAME                                 STATUS   VOLUME                                     CAPACITY   ACCESS MODES   STORAGECLASS   AGE
persistentvolumeclaim/postgres-pvc   Bound    pvc-5000c942-4420-468b-812c-4bde0807a25d   1Gi        RWO            standard       16m

NAME                                          CLASS   HOSTS   ADDRESS     PORTS   AGE
ingress.networking.k8s.io/bookstore-ingress   nginx   *       localhost   80      16m
```

- **Catalogue Retrieval (`GET http://localhost/api/books`)**: Returned HTTP `200` with `The Kubernetes Book` (`$29.99`) and `Designing Data-Intensive Applications` (`$45.00`).
- **Demo Order Submission (`POST http://localhost/api/orders`)**: Returned HTTP `201`:
  `{"message":"Demo order accepted","bookIds":[1],"orderId":"ORD-1797572489744"}`

![Online Bookstore UI](screenshots/01-bookstore-ui.png)

---

## Q2: Monitoring, Dashboarding & Alerting

### Part A — Metrics & Prometheus Setup

1. **Reproduce Monitoring Stack**:
```bash
kubectl apply -f monitoring/
kubectl wait --namespace monitoring --for=condition=ready pod --all --timeout=180s
```

2. **Backend Instrumentation (`/metrics`)**:
   - `backend/src/server.js` uses `prom-client` (`client.collectDefaultMetrics()` + `http_requests_total` Counter with labels `method`, `route`, `status_code`).
   - Verified `/metrics` output includes `http_requests_total{method="GET",route="/api/books",status_code="200"}`, `process_cpu_seconds_total`, and Node.js runtime metrics.

3. **Prometheus Scrape Targets (`prometheus/prometheus.yml`)**:
   - `bookstore-backend`: scrapes `backend.bookstore.svc.cluster.local:3000/metrics` (`UP`)
   - `kube-state-metrics`: scrapes `kube-state-metrics.monitoring.svc.cluster.local:8080/metrics` (`UP`)
   - `kubernetes-cadvisor`: scrapes node cAdvisor via Kubernetes API proxy (`UP`)
   - `prometheus`: scrapes `localhost:9090/metrics` (`UP`)

![Prometheus Targets](screenshots/02-prometheus-targets.png)

4. **PromQL Queries & Explanations**:

| # | Query | Observed Output | Explanation |
|---|---|---|---|
| **1** | `sum(rate(http_requests_total[5m]))` | `0.5205 req/s` | Computes the total per-second HTTP request rate across all backend endpoints and status codes averaged over the last 5 minutes. |
| **2** | `sum by (status_code) (http_requests_total)` | `200`: `193`, `201`: `2`, `500`: `15` | Aggregates total cumulative HTTP requests grouped by HTTP response status code (`200` OK, `201` Created, `500` Server Error). |
| **3** | `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))` | `0.01734 cores` (`backend`: `0.00838`, `frontend`: `0.00026`, `postgres`: `0.00872`) | Measures total CPU cores consumed per second across all application containers in the `bookstore` namespace, excluding empty/pause (`POD`) containers. |

| PromQL Query 1 (Request Rate) | PromQL Query 2 (By Status Code) | PromQL Query 3 (Namespace CPU) |
|---|---|---|
| ![Query 1](screenshots/03-promql-query1-rate.png) | ![Query 2](screenshots/04-promql-query2-status-code.png) | ![Query 3](screenshots/05-promql-query3-cpu.png) |

---

### Part B — Grafana Dashboard (`Online Bookstore Monitoring`)

Provisioned via `grafana/online-bookstore-monitoring.json` and connected to Prometheus (`http://prometheus.monitoring.svc.cluster.local:9090`):

1. **HTTP Request Rate Over Time** (Time series) — `sum(rate(http_requests_total[5m]))`
2. **HTTP Requests Grouped by Status Code** (Time series) — `sum by (status_code) (http_requests_total)`
3. **Backend CPU Usage** (Time series) — `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container="backend"}[5m]))` alongside total namespace CPU
4. **Backend Pod Readiness** (Stat) — `sum(kube_pod_status_ready{namespace="bookstore", pod=~"backend-.*", condition="true"})` (from `kube-state-metrics`)
5. **HTTP 5xx Error Rate (%)** (Stat) — live 5xx percentage tracking

![Grafana Dashboard](screenshots/06-grafana-dashboard.png)

---

### Part C — Alerting (`High HTTP 5xx Error Rate (> 5%)`)

Provisioned in `grafana/alert-rule.yaml`:
- **Rule Name**: `High HTTP 5xx Error Rate (> 5%)`
- **Evaluation Interval / Pending Period**: Evaluated every `30s`; transitions to `Firing` after `2m` (`for: 2m`).
- **Queries & Minimum-Traffic Guard**:
  - **Query A (Error Rate %)**:
    ```promql
    ((sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100
    ```
  - **Query B (Total Request Rate)**:
    ```promql
    sum(rate(http_requests_total[5m]))
    ```
  - **Condition C**: `$A > 5 && $B > 0.05`
  - **Avoiding False Alerts on Idle Traffic**: Requiring `$B > 0.05` (more than ~3 requests/minute) ensures that when no requests or only occasional background health-checks occur, a single stray error cannot trigger a false alert; meanwhile `or vector(0)` ensures `0%` error rate evaluates cleanly as `OK` rather than `NoData`.

- **Controlled Firing Demonstration**:
  Sent a controlled mix of valid `GET /api/books` requests and invalid `POST /api/books` payloads (`price: "bad"`, causing PostgreSQL numeric cast failures -> HTTP `500`), raising the 5xx rate to `11.36%` at `0.6069 req/s` total traffic. After 2 consecutive minutes, Grafana evaluated Condition C as `1` and transitioned the alert rule to **`Firing`**.

![Grafana Alert Rule Firing](screenshots/07-grafana-alert-rule.png)

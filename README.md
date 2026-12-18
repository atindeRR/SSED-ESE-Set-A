# Online Bookstore — Fullstack Kubernetes Deployment & Observability (SSED ESE Set A)

- **Student Name:** Ritesh Bhaskar
- **University Roll Number:** `202401100300202`
- **Forked Repository:** https://github.com/RiteshBhaskar/SSED-ESE-Set-A
- **Pull Request URL:** https://github.com/atindeRR/SSED-ESE-Set-A/pull/64
- **Upstream Repository:** https://github.com/atindeRR/SSED-ESE-Set-A

---

## Live Application & Monitoring URLs

| Service | Access Method | URL |
|---|---|---|
| **Online Bookstore Frontend** | NGINX Ingress (`port 80`) | `http://localhost/` |
| **Online Bookstore Frontend** | Kubernetes NodePort (`30080`) | `http://localhost:30080/` |
| **Backend Health Probe** | Ingress Proxy -> ClusterIP `backend:3000` | `http://localhost/health` |
| **Books REST API** | Ingress Proxy -> ClusterIP `backend:3000` | `http://localhost/api/books` |
| **Demo Orders API** | Ingress Proxy -> ClusterIP `backend:3000` | `http://localhost/api/orders` |
| **Backend Prometheus Metrics** | Ingress Proxy -> ClusterIP `backend:3000` | `http://localhost/metrics` |
| **Prometheus UI & Targets** | Kubernetes NodePort (`30090`) | `http://localhost:30090/` |
| **Grafana UI** | Kubernetes NodePort (`30030`) | `http://localhost:30030/` (`admin` / `admin`) |
| **Grafana Dashboard** | Online Bookstore Monitoring | `http://localhost:30030/d/online-bookstore-monitoring/online-bookstore-monitoring` |

---

## Container Images (Docker Hub)

| Component | Image & Tags | Registry URL |
|---|---|---|
| **Backend (Node.js/Express)** | `riteshmac/bookstore-backend:1.0.0`, `latest` | https://hub.docker.com/r/riteshmac/bookstore-backend |
| **Frontend (React + Vite + Nginx)** | `riteshmac/bookstore-frontend:1.0.0`, `latest` | https://hub.docker.com/r/riteshmac/bookstore-frontend |

- `backend/Dockerfile`: Multi-stage `node:22-alpine` build installing production dependencies only (`npm install --omit=dev`) and running as non-root user `node` (`PORT=3000`). Receives PostgreSQL connection via `DATABASE_URL` environment variable (constructed from ConfigMap + Secret in Kubernetes).
- `frontend/Dockerfile`: Multi-stage build using `node:22-alpine` (`npm run build` with `VITE_API_URL=""` so browser requests hit relative `/api/*`) followed by `nginx:1.27-alpine` serving static assets and reverse-proxying `/api/`, `/health`, and `/metrics` to `http://backend:3000` via Kubernetes Service DNS (`frontend/nginx.conf`).

---

## Repository Structure

```text
.
├── backend/
│   ├── Dockerfile
│   ├── .dockerignore
│   ├── package.json
│   └── src/server.js               # Express API + PostgreSQL + prom-client instrumentation
├── frontend/
│   ├── Dockerfile                  # Multi-stage Vite build -> Nginx runtime
│   ├── .dockerignore
│   ├── nginx.conf                  # Static SPA + reverse proxy to backend:3000
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── main.jsx                # Catalogue, accessible <dialog> details, demo order flow
│       └── style.css
├── k8s/
│   ├── 00-namespace.yaml           # Namespace: bookstore
│   ├── 01-configmap.yaml           # DB_HOST (Service DNS), DB_PORT, POSTGRES_DB, PORT
│   ├── 02-secret.yaml              # POSTGRES_USER, POSTGRES_PASSWORD
│   ├── 03-database-pvc.yaml        # 1Gi ReadWriteOnce PVC (postgres-pvc)
│   ├── 04-database.yaml            # PostgreSQL 16 Deployment + ClusterIP Service
│   ├── 05-backend.yaml             # Backend Deployment (probes, limits, env) + ClusterIP Service
│   ├── 06-frontend.yaml            # Frontend Deployment (2 replicas, limits) + NodePort 30080
│   ├── 07-ingress.yaml             # NGINX Ingress (bookstore-ingress)
│   ├── 08-hpa.yaml                 # HorizontalPodAutoscaler for backend (1..3 replicas)
│   └── monitoring/
│       ├── README.md               # Step-by-step monitoring reproduction guide
│       ├── 00-namespace-rbac.yaml  # Namespace monitoring + Prometheus/KSM RBAC
│       ├── 01-kube-state-metrics.yaml
│       ├── 02-prometheus.yaml      # Prometheus v2.55.1 (NodePort 30090)
│       └── 03-grafana.yaml         # Grafana 11.3.0 + provisioned Prometheus datasource (NodePort 30030)
├── prometheus/
│   └── prometheus.yml              # Scrape configuration for bookstore-backend, KSM, cAdvisor
├── grafana/
│   ├── online-bookstore-monitoring-dashboard.json  # Exported Grafana dashboard JSON
│   └── alert-rule-5xx.json                         # Exported Grafana 5xx alert rule JSON
├── screenshots/                    # Evidence screenshots (01..12)
├── docker-compose.yml              # Local multi-container compose baseline
├── kind-config.yaml                # Kind cluster config with Ingress & NodePort mappings
└── README.md
```

---

## Q1 — Setup & Deployment Steps

### 1. Build and Push Docker Images
```bash
docker build -t riteshmac/bookstore-backend:1.0.0 -t riteshmac/bookstore-backend:latest ./backend
docker build -t riteshmac/bookstore-frontend:1.0.0 -t riteshmac/bookstore-frontend:latest ./frontend

docker push riteshmac/bookstore-backend:1.0.0
docker push riteshmac/bookstore-backend:latest
docker push riteshmac/bookstore-frontend:1.0.0
docker push riteshmac/bookstore-frontend:latest
```

### 2. Provision Kind Cluster & NGINX Ingress Controller
```bash
kind create cluster --config kind-config.yaml
kubectl apply -f https://raw.githubusercontent.com/kubernetes/ingress-nginx/main/deploy/static/provider/kind/deploy.yaml
kubectl wait --namespace ingress-nginx \
  --for=condition=ready pod \
  --selector=app.kubernetes.io/component=controller \
  --timeout=180s
```

### 3. Deploy Online Bookstore to Kubernetes (`bookstore` Namespace)
```bash
kubectl apply -f k8s/
kubectl rollout status deployment/postgres -n bookstore
kubectl rollout status deployment/backend -n bookstore
kubectl rollout status deployment/frontend -n bookstore
```

### 4. Q1 Verification Commands & Observed Results
```bash
kubectl get pods,svc,pvc,ingress,hpa -n bookstore
```
- **Pods:** `postgres` (`1/1 Running`), `backend` (`1/1 Running`), `frontend` (`2/2 Running`) — all `0` restarts.
- **Services:** `backend` (`ClusterIP 10.96.53.55:3000`), `postgres` (`ClusterIP 10.96.102.100:5432`), `frontend` (`NodePort 10.96.211.155:80:30080/TCP`).
- **PVC:** `postgres-pvc` is `Bound` (`1Gi`, `RWO`, StorageClass `standard`).
- **Ingress:** `bookstore-ingress` (`nginx`, address `localhost`, port `80`).
- **Connectivity & API Tests:**
  ```bash
  curl -fsS http://localhost/health
  # {"status":"ok","database":"connected"}

  curl -fsS http://localhost/api/books
  # Returns 4 seeded books from PostgreSQL

  curl -fsS -X POST http://localhost/api/orders -H "Content-Type: application/json" -d '{"bookIds":[1,2]}'
  # {"message":"Demo order accepted","bookIds":[1,2],"orderId":"ORD-1797570600110","createdAt":"..."}
  ```

---

## Q2 — Prometheus, PromQL, Grafana Dashboard & Alerting

See [`k8s/monitoring/README.md`](k8s/monitoring/README.md) for the full monitoring reproduction steps.

### Deployed Monitoring Stack
```bash
kubectl apply -f k8s/monitoring/
```

### Three PromQL Queries & Explanations

1. **Query 1 — HTTP Request Rate**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   Calculates the aggregate per-second rate of HTTP requests handled across all routes and status codes of the `bookstore-backend` service over a 5-minute sliding window. Observed rising smoothly during load tests (up to ~`1.27 req/s`).

2. **Query 2 — HTTP Requests Grouped by Status Code**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   Aggregates total cumulative requests partitioned by `status_code`, separating healthy responses (`200`, `201`) from client errors (`404`) and server errors (`500`).

3. **Query 3 — CPU Usage for Containers in `bookstore` Namespace**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   Computes total CPU cores consumed per second by application containers in the `bookstore` namespace (excluding pause `POD` and parent pod cgroups). Observed ~`0.0025`–`0.015` cores during traffic.

### Grafana Dashboard: `Online Bookstore Monitoring`
Exported to [`grafana/online-bookstore-monitoring-dashboard.json`](grafana/online-bookstore-monitoring-dashboard.json), containing:
1. **HTTP Request Rate Over Time** (`timeseries`, `req/s`)
2. **HTTP Requests Grouped by Status Code** (`timeseries`, series per `status_code`)
3. **Backend CPU Usage** (`timeseries`, backend container + `bookstore` namespace CPU cores)
4. **Backend Pod Availability & Readiness** (`stat`, `kube-state-metrics` `Ready Replicas` & `Available Replicas`)
5. **HTTP 5xx Error Rate (%)** (`timeseries` with 5% threshold indicator)

### Grafana Alert Rule: `High HTTP 5xx Error Rate (>5%)`
Exported to [`grafana/alert-rule-5xx.json`](grafana/alert-rule-5xx.json):
- **Evaluation Interval:** `30s` | **Pending (`for`):** `2m` (2 consecutive minutes)
- **Error Rate Expression (`A`):**
  ```promql
  ((sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100
  ```
- **Minimum-Traffic Expression (`B`):**
  ```promql
  sum(rate(http_requests_total[5m])) or vector(0)
  ```
- **Alert Condition (`C`):** `$A > 5 && $B > 0.05`
- **False-Alert Prevention:** Requiring total request rate `$B > 0.05 req/sec` prevents false-positive alerts during zero-traffic or near-idle windows where a single stray 5xx request would otherwise produce a high percentage. Wrapping the 5xx numerator with `or vector(0)` also ensures `NoData` is treated safely as `0%` error rate.
- **Controlled Demonstration:** Repeated requests to `GET /api/simulate-error` pushed the 5xx error rate above 55% for over 2 consecutive minutes, transitioning the alert rule cleanly to **`Firing`**.

---

## Screenshots Evidence (`screenshots/`)

| File | Description |
|---|---|
| `01-docker-hub-repositories.png` | Docker Hub repositories (`riteshmac/bookstore-backend` and `riteshmac/bookstore-frontend`) |
| `02-bookstore-catalogue.png` | Online Bookstore React frontend loaded via Ingress (`http://localhost/`) |
| `03-bookstore-book-details-modal.png` | Book details modal (`<dialog>`) for *The Kubernetes Book* |
| `04-bookstore-demo-order.png` | Demo order confirmation banner & recent orders persisted in PostgreSQL |
| `05-prometheus-targets.png` | Prometheus Targets page showing all 4 jobs `UP` |
| `06-prometheus-query1-request-rate.png` | PromQL Query 1 (`sum(rate(http_requests_total[5m]))`) |
| `07-prometheus-query2-status-codes.png` | PromQL Query 2 (`sum by (status_code) (http_requests_total)`) |
| `08-prometheus-query3-cpu-usage.png` | PromQL Query 3 (`container_cpu_usage_seconds_total` in `bookstore`) |
| `09-grafana-dashboard.png` | *Online Bookstore Monitoring* dashboard with all panels populated |
| `10-grafana-alert-rules-firing.png` | Grafana Alert Rules list showing `High HTTP 5xx Error Rate (>5%)` in `Firing` state |
| `11-grafana-alert-detail.png` | Grafana Alert Rule details showing expressions `A`, `B`, `C` and active firing series |
| `12-grafana-datasource.png` | Grafana Prometheus datasource configuration (`http://prometheus.monitoring.svc.cluster.local:9090`) |
| `13-github-pull-request.png` | GitHub Pull Request (`https://github.com/atindeRR/SSED-ESE-Set-A/pull/64`) |

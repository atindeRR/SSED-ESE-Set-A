# Online Bookstore — Kubernetes Deployment & Monitoring (SET A — SSED AI316B)

## Student & Submission Details

| Particular | Details |
|---|---|
| **Name** | Aditya Singh |
| **University Roll Number** | `2400291520021` |
| **University Registration Number** | `202401100300020` |
| **Course / Section** | SSED (`AI316B`) — CSEAI Sec A |
| **Forked GitHub Repository** | `https://github.com/aditya3012singh/SSED-ESE-Set-A` |
| **Backend Docker Image** | `adityasingh3012aditya/bookstore-backend:1.0.0` ([Docker Hub](https://hub.docker.com/r/adityasingh3012aditya/bookstore-backend)) |
| **Frontend Docker Image** | `adityasingh3012aditya/bookstore-frontend:1.0.0` ([Docker Hub](https://hub.docker.com/r/adityasingh3012aditya/bookstore-frontend)) |

---

## Application & Monitoring URLs

| Service | Access Method | URL |
|---|---|---|
| **Bookstore Frontend** | NGINX Ingress | `http://localhost:8080/` |
| **Bookstore Frontend** | NodePort (`30080`) | `http://localhost:30080/` |
| **Bookstore API (Books)** | Ingress Proxy | `http://localhost:8080/api/books` |
| **Bookstore API (Orders)** | Ingress Proxy | `http://localhost:8080/api/orders` |
| **Backend Health Probe** | Ingress Proxy | `http://localhost:8080/health` |
| **Backend Prometheus Metrics** | Ingress Proxy | `http://localhost:8080/metrics` |
| **Prometheus UI** | NodePort (`30090`) | `http://localhost:30090/` |
| **Grafana UI** (`admin` / `admin`) | NodePort (`30300`) | `http://localhost:30300/` |

---

## Repository Structure

```text
.
├── backend/
│   ├── Dockerfile                  # Optimized multi-stage Node 20 Alpine image (non-root user)
│   ├── .dockerignore
│   ├── package.json
│   └── src/server.js               # Express API, PostgreSQL pool, prom-client /metrics, /health
├── frontend/
│   ├── Dockerfile                  # Multi-stage Vite build -> Nginx 1.27 Alpine
│   ├── .dockerignore
│   ├── nginx.conf                  # Serves React SPA & proxies /api/, /health, /metrics to backend:3000
│   ├── vite.config.js
│   └── src/main.jsx
├── k8s/
│   ├── kind-config.yaml            # kind cluster config with Ingress (8080/8443) & NodePorts
│   ├── 00-namespace.yaml           # bookstore namespace
│   ├── 01-configmap.yaml           # DB_HOST (Service DNS), DB_PORT, POSTGRES_DB, PORT
│   ├── 02-secret.yaml              # POSTGRES_USER, POSTGRES_PASSWORD
│   ├── 03-database-pvc.yaml        # 1Gi ReadWriteOnce PVC for PostgreSQL
│   ├── 04-database.yaml            # PostgreSQL Deployment + ClusterIP Service (postgres:5432)
│   ├── 05-backend.yaml             # Backend Deployment (resources, /health probes) + ClusterIP Service
│   ├── 06-frontend.yaml            # Frontend Deployment (resources, probes) + NodePort Service (30080)
│   ├── 07-ingress.yaml             # NGINX Ingress routing / -> frontend:80
│   ├── 08-hpa.yaml                 # HorizontalPodAutoscaler for backend
│   └── monitoring/
│       ├── 00-namespace.yaml       # monitoring namespace
│       ├── 01-prometheus.yaml      # Prometheus Deployment, RBAC, and NodePort Service (30090)
│       ├── 02-kube-state-metrics.yaml # kube-state-metrics Deployment, RBAC, and ClusterIP Service
│       └── 03-grafana.yaml         # Grafana Deployment, provisioning ConfigMaps, NodePort (30300)
├── prometheus/
│   └── prometheus.yml              # Scrape config for bookstore-backend, kube-state-metrics, cAdvisor
├── grafana/
│   ├── online-bookstore-dashboard.json # Exported Grafana dashboard JSON
│   └── alert-rules.yaml            # Provisioned Grafana alert rule (5xx > 5% for 2m)
└── screenshots/                    # Deployment, Prometheus, Dashboard, and Alert evidence
```

---

## Q1. Containerization & Kubernetes Deployment

### Part A — Docker Containerization

- **Backend (`backend/Dockerfile`)**: Two-stage `node:20-alpine` build installing production dependencies (`npm install --omit=dev`), copying source files, switching to non-root `node` user, and exposing port `3000`. Receives `DATABASE_URL` and `PORT` via environment variables (constructed in Kubernetes from `bookstore-config` + `bookstore-secret`, with fallback assembly in `backend/src/server.js`).
- **Frontend (`frontend/Dockerfile`)**: Multi-stage build using `node:20-alpine` (`npm run build` with relative API base path so Nginx proxies `/api/*` cleanly) followed by `nginx:1.27-alpine` serving `/usr/share/nginx/html` with `frontend/nginx.conf`.

Build, tag, and push commands:

```bash
docker build -t adityasingh3012aditya/bookstore-backend:1.0.0 -t adityasingh3012aditya/bookstore-backend:latest ./backend
docker build -t adityasingh3012aditya/bookstore-frontend:1.0.0 -t adityasingh3012aditya/bookstore-frontend:latest ./frontend

docker push adityasingh3012aditya/bookstore-backend:1.0.0
docker push adityasingh3012aditya/bookstore-backend:latest
docker push adityasingh3012aditya/bookstore-frontend:1.0.0
docker push adityasingh3012aditya/bookstore-frontend:latest
```

### Part B — Kubernetes Deployment (`kind` Cluster)

1. **Create cluster & install NGINX Ingress Controller:**

```bash
kind create cluster --config k8s/kind-config.yaml
kubectl apply -f https://raw.githubusercontent.com/kubernetes/ingress-nginx/main/deploy/static/provider/kind/deploy.yaml
kubectl rollout status deployment/ingress-nginx-controller -n ingress-nginx --timeout=180s
```

2. **Load local images (optional for local `kind` cache) & apply manifests:**

```bash
kind load docker-image adityasingh3012aditya/bookstore-backend:1.0.0 --name bookstore-cluster
kind load docker-image adityasingh3012aditya/bookstore-frontend:1.0.0 --name bookstore-cluster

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

3. **Verification:**

```bash
kubectl get pods -n bookstore -o wide
kubectl get svc -n bookstore -o wide
kubectl get pvc -n bookstore
kubectl get ingress -n bookstore

# Test API & Demo Order via Ingress
curl -s http://localhost:8080/health
curl -s http://localhost:8080/api/books
curl -s -X POST http://localhost:8080/api/orders -H "Content-Type: application/json" -d '{"bookIds":[1]}'
```

Verified outputs:
- `kubectl get pvc -n bookstore`: `postgres-pvc` is `Bound` (`1Gi`, `RWO`, `standard`).
- `GET /health`: `{"status":"ok","database":"connected"}`
- `GET /api/books`: returns seeded books (`The Kubernetes Book`, `Designing Data-Intensive Applications`).
- `POST /api/orders`: returns `201 Created` with `{"message":"Demo order accepted","bookIds":[1],"orderId":"ORD-..."}`.

![Bookstore Frontend and Demo Order](screenshots/01-bookstore-frontend.png)

---

## Q2. Monitoring, Dashboarding & Alerting

### Part A — Prometheus Setup & Scrape Configuration

- `backend/src/server.js` uses `prom-client` (`client.collectDefaultMetrics()` and Counter `http_requests_total` with labels `method`, `route`, `status_code`) exposed at `/metrics`.
- `prometheus/prometheus.yml` scrapes:
  - `bookstore-backend` -> `backend.bookstore.svc.cluster.local:3000/metrics`
  - `kube-state-metrics` -> `kube-state-metrics.monitoring.svc.cluster.local:8080/metrics`
  - `kubernetes-cadvisor` -> kubelet `/metrics/cadvisor` via Kubernetes API server proxy
  - `prometheus` -> `localhost:9090/metrics`

Deploy the monitoring stack:

```bash
kubectl apply -f k8s/monitoring/00-namespace.yaml

kubectl create configmap prometheus-config \
  --from-file=prometheus.yml=prometheus/prometheus.yml \
  -n monitoring --dry-run=client -o yaml | kubectl apply -f -

kubectl create configmap grafana-dashboard-bookstore \
  --from-file=online-bookstore-dashboard.json=grafana/online-bookstore-dashboard.json \
  -n monitoring --dry-run=client -o yaml | kubectl apply -f -

kubectl create configmap grafana-alert-rules \
  --from-file=alert-rules.yaml=grafana/alert-rules.yaml \
  -n monitoring --dry-run=client -o yaml | kubectl apply -f -

kubectl apply -f k8s/monitoring/01-prometheus.yaml
kubectl apply -f k8s/monitoring/02-kube-state-metrics.yaml
kubectl apply -f k8s/monitoring/03-grafana.yaml
```

All 4 targets (`bookstore-backend`, `kube-state-metrics`, `kubernetes-cadvisor`, `prometheus`) show `UP`:

![Prometheus Targets](screenshots/02-prometheus-targets.png)

### PromQL Queries & Explanations

1. **HTTP request rate (requests/sec over a 5-minute window):**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   Computes the per-second rate of increase of `http_requests_total` across all routes/status codes over the last 5 minutes and sums them to give total backend throughput (`~0.61 req/s` during load verification).

2. **HTTP requests grouped by status code:**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   Aggregates total cumulative requests by HTTP response code (`200: 142`, `201: 16`, `500: 60` after running controlled error simulation).

3. **CPU usage for containers in the `bookstore` namespace:**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   Calculates CPU core usage rate across application containers (`frontend`, `backend`, `postgres`) in the `bookstore` namespace while excluding pod sandbox pause containers (`container!="POD"`) and cgroup aggregates (`container!=""`) (`~0.016 cores`).

![Prometheus PromQL Queries](screenshots/03-prometheus-promql.png)

### Part B — Grafana Dashboard (`Online Bookstore Monitoring`)

Dashboard JSON is stored in [`grafana/online-bookstore-dashboard.json`](grafana/online-bookstore-dashboard.json) and auto-provisioned into Grafana (`http://localhost:30300/`):

1. **HTTP Request Rate Over Time** (`timeseries`, `reqps`): `sum(rate(http_requests_total[5m]))`
2. **HTTP Requests Grouped by Status Code** (`bargauge`): `sum by (status_code) (http_requests_total)`
3. **Backend & Bookstore Namespace CPU Usage** (`timeseries`, cores): `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container="backend"}[5m]))` and namespace total
4. **Backend Pod Readiness** (`stat`, `kube-state-metrics`): `sum(kube_pod_status_ready{namespace="bookstore", pod=~"backend-.*", condition="true"})`
5. **HTTP 5xx Error Rate (%)** (`timeseries`, `%`): `((sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100`

![Grafana Dashboard](screenshots/04-grafana-dashboard.png)

### Part C — Grafana Alerting (`High HTTP 5xx Error Rate (>5%)`)

Alert rule configuration is stored in [`grafana/alert-rules.yaml`](grafana/alert-rules.yaml):
- **Rule Name:** `High HTTP 5xx Error Rate (>5%)`
- **Evaluation Interval / Pending Duration:** Evaluated every `30s`, fires when condition holds `for: 2m` (2 consecutive minutes).
- **Queries & Minimum-Traffic Guard:**
  - Query `A` (5xx Error Rate %): `((sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100` (`or vector(0)` ensures no missing-data errors before any 5xx occurs).
  - Query `B` (Total Request Rate): `sum(rate(http_requests_total[5m])) or vector(0)`
  - Math Condition `C`: `$A > 5 && $B >= 0.05` — avoids false positives when the bookstore is idle or receiving negligible traffic (below `0.05 req/s`).
- **Controlled Demonstration:** Sending controlled HTTP `500` requests to `/api/simulate-error` alongside `/api/books` caused the rule to transition `Normal` -> `Pending` (at ~10.75% 5xx rate) -> `Firing` (`Alerting`, at ~19.68% 5xx rate and `0.566 req/s`) after 2 consecutive minutes.

![Grafana Alert Firing](screenshots/05-grafana-alert-firing.png)

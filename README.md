# SET A — ESE Solution: Online Bookstore Deployment & Monitoring (SSED / AI316B)

| Particular | Details |
|---|---|
| **Student Name** | Rahul Kumar Gupta |
| **Branch / Section** | CSEAI — Section C |
| **University Roll No.** | 202401100300191 |
| **Forked Repository** | https://github.com/Rahul2039/SSED-ESE-Set-A |
| **Upstream Repository** | https://github.com/atindeRR/SSED-ESE-Set-A |
| **Pull Request URL** | https://github.com/atindeRR/SSED-ESE-Set-A/pull/39 |
| **Docker Hub Backend** | `rahul2039/bookstore-backend:1.0.0` (https://hub.docker.com/r/rahul2039/bookstore-backend) |
| **Docker Hub Frontend** | `rahul2039/bookstore-frontend:1.0.0` (https://hub.docker.com/r/rahul2039/bookstore-frontend) |

---

## Architecture Overview

The Online Bookstore stack is containerized with Docker and deployed to Kubernetes (Docker Desktop Kubernetes v1.36.1) across two namespaces:

- **`bookstore` namespace**:
  - **PostgreSQL (`postgres`)**: `postgres:16-alpine` Deployment backed by a `1Gi` `ReadWriteOnce` PersistentVolumeClaim (`postgres-pvc`), exposed internally via `ClusterIP` Service `postgres` on port `5432`.
  - **Backend API (`backend`)**: Node.js 20 Alpine Express API (`rahul2039/bookstore-backend:1.0.0`) with `pg` and `prom-client`. Receives DB credentials via `bookstore-config` ConfigMap and `bookstore-secret` Secret using Kubernetes Service DNS (`postgres.bookstore.svc.cluster.local:5432`), exposes `/health`, `/api/books`, `/api/orders`, `/api/simulate-error`, and `/metrics`, and is exposed via `ClusterIP` Service `backend` on port `3000`.
  - **Frontend (`frontend`)**: Multi-stage Vite/React build served by `nginx:1.27-alpine` (`rahul2039/bookstore-frontend:1.0.0`), proxying `/api/` and `/metrics` to `http://backend:3000`, exposed via `NodePort` Service `frontend` (`80:30080`) and `Ingress` (`bookstore.local`).
- **`monitoring` namespace**:
  - **Prometheus (`prometheus`)**: `quay.io/prometheus/prometheus:v2.55.1` scraping `bookstore-backend`, `kubernetes-cadvisor`, `kube-state-metrics`, and itself (`NodePort 30090`).
  - **kube-state-metrics (`kube-state-metrics`)**: `registry.k8s.io/kube-state-metrics/kube-state-metrics:v2.13.0` exposing pod readiness/availability metrics.
  - **Grafana (`grafana`)**: `grafana/grafana:11.3.0` pre-provisioned with Prometheus datasource (`NodePort 30300`), hosting the **Online Bookstore Monitoring** dashboard and the **High HTTP 5xx Error Rate (>5% for 2m)** alert rule.

---

## Q1 — Containerization & Kubernetes Setup

### 1. Build and Push Docker Images

```bash
docker build -t rahul2039/bookstore-backend:1.0.0 -t rahul2039/bookstore-backend:latest ./backend
docker build -t rahul2039/bookstore-frontend:1.0.0 -t rahul2039/bookstore-frontend:latest ./frontend

docker push rahul2039/bookstore-backend:1.0.0
docker push rahul2039/bookstore-backend:latest
docker push rahul2039/bookstore-frontend:1.0.0
docker push rahul2039/bookstore-frontend:latest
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

### 3. Application URLs & Port-Forwarding

| Service | Cluster Access / NodePort | Local `kubectl port-forward` URL |
|---|---|---|
| Bookstore Frontend | `frontend.bookstore.svc.cluster.local:80` (NodePort `30080`) | http://localhost:8080 (`kubectl port-forward -n bookstore svc/frontend 8080:80`) |
| Bookstore Backend API | `backend.bookstore.svc.cluster.local:3000` | http://localhost:3000 (`kubectl port-forward -n bookstore svc/backend 3000:3000`) |
| Prometheus UI | `prometheus.monitoring.svc.cluster.local:9090` (NodePort `30090`) | http://localhost:9090 (`kubectl port-forward -n monitoring svc/prometheus 9090:9090`) |
| Grafana UI | `grafana.monitoring.svc.cluster.local:3000` (NodePort `30300`) | http://localhost:3001 (`kubectl port-forward -n monitoring svc/grafana 3001:3000`) |

### 4. Verification Commands

```bash
kubectl get pods -n bookstore
kubectl get svc -n bookstore
kubectl get pvc -n bookstore
curl http://localhost:8080/api/books
curl -X POST http://localhost:8080/api/orders -H "Content-Type: application/json" -d '{"bookIds":[1,2]}'
curl http://localhost:3000/health
```

---

## Q2 — Monitoring, Dashboarding & Alerting Setup

### 1. Deploy Monitoring Stack (`monitoring` Namespace)

```bash
kubectl apply -f k8s/monitoring/
```

Prometheus scrape configuration is stored in [`prometheus/prometheus.yml`](prometheus/prometheus.yml) and mounted into the `prometheus` Deployment via ConfigMap `prometheus-config`.

### 2. Required PromQL Queries & Explanations

1. **HTTP Request Rate**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   Computes the aggregate per-second rate of HTTP requests served by the backend over a 5-minute sliding window across all methods, routes, and status codes.

2. **HTTP Requests Grouped by Status Code**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   Aggregates total HTTP request counters grouped by `status_code` (`200`, `201`, `400`, `404`, `500`), enabling immediate visibility into success vs. client/server error counts.

3. **Container CPU Usage in `bookstore` Namespace**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   Calculates total CPU core usage (cores/sec) across all application containers in the `bookstore` namespace over 5 minutes while excluding cgroup pause/root `POD` overhead.

### 3. Grafana Dashboard (`Online Bookstore Monitoring`)

Dashboard JSON export: [`grafana/online-bookstore-dashboard.json`](grafana/online-bookstore-dashboard.json)

| Panel | Query | Visualization |
|---|---|---|
| HTTP Request Rate Over Time | `sum(rate(http_requests_total[5m]))` | Time series (`reqps`) |
| HTTP Requests Grouped by Status Code | `sum by (status_code) (http_requests_total)` | Time series bars |
| Backend CPU Usage | `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))` & `sum(rate(process_cpu_seconds_total{job="bookstore-backend"}[5m]))` | Time series (`cores`) |
| Backend Pod Availability / Readiness | `sum(kube_pod_status_ready{namespace="bookstore", pod=~"backend.*", condition="true"})` | Stat (`Ready` / `Not Ready`) |

### 4. Alert Rule Configuration & Verification

Alert rule export: [`grafana/alert-rule.json`](grafana/alert-rule.json)

- **Rule Name:** `High HTTP 5xx Error Rate (>5% for 2m)`
- **Evaluation Interval / Pending Period:** Every `30s`, `for: 2m`
- **Query A (5xx %):**
  ```promql
  ((sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100
  ```
- **Query B (Minimum Traffic Guard):**
  ```promql
  sum(rate(http_requests_total[5m])) or vector(0)
  ```
- **Condition C:** `$A > 5 && $B > 0.05` (prevents false alerts during zero/near-zero traffic while alerting when 5xx error rate exceeds 5% for 2 consecutive minutes).
- **Controlled Verification:** Sending requests to `/api/simulate-error` alongside normal `/api/books` traffic drove the 5xx rate to ~50.57% at ~0.72 req/s, transitioning the rule from `Normal` -> `Pending` -> `Firing`.

---

## Repository Contents

- `backend/` — Express API (`src/server.js`) and optimized Alpine `Dockerfile`
- `frontend/` — Vite + React UI (`src/main.jsx`), `nginx.conf`, and multi-stage `Dockerfile`
- `k8s/` — Kubernetes manifests (`00-namespace.yaml` through `08-hpa.yaml`) and `k8s/monitoring/`
- `prometheus/prometheus.yml` — Prometheus scrape configuration
- `grafana/` — `online-bookstore-dashboard.json` and `alert-rule.json`
- `screenshots/` — Live UI, Prometheus, and Grafana screenshots
- `cli-evidence.txt` — Captured `docker images` and `kubectl` resource outputs

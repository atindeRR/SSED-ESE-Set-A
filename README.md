# Online Bookstore — Kubernetes Deployment & Monitoring (SSED ESE Set A / AI316B)

> **Student Name:** `Aanjneya Nayak`  
> **University Roll Number:** `2400291520001`  
> **Forked Repository:** `https://github.com/Aanjneya-Nayak/SSED-ESE-Set-A.git`

---

## 1. Architecture Overview

- **Frontend (`bookstore/frontend`)**: React + Vite SPA built via multi-stage Docker build and served by Nginx (`80`), proxying `/api/` and `/metrics` to `http://backend:3000`.
- **Backend (`bookstore/backend`)**: Node.js/Express REST API (`3000`) exposing `/api/books`, `/api/orders`, `/api/error-test`, `/health`, and `/metrics` (`prom-client`).
- **Database (`bookstore/postgres`)**: PostgreSQL 16 (`5432`) backed by a `1Gi` PersistentVolumeClaim (`postgres-pvc`, `ReadWriteOnce`), accessed via Kubernetes Service DNS `postgres.bookstore.svc.cluster.local`.
- **Monitoring (`monitoring/`)**: Prometheus (`9090`), `kube-state-metrics` (`8080`), and Grafana (`3000`) with provisioned Prometheus datasource, **Online Bookstore Monitoring** dashboard, and **High HTTP 5xx Error Rate (> 5%)** alert rule.

---

## 2. Docker Hub Images

- **Backend**: [`aanjneya007/bookstore-backend:v2`](https://hub.docker.com/r/aanjneya007/bookstore-backend) (also `:v1`, `:latest`)
- **Frontend**: [`aanjneya007/bookstore-frontend:v1`](https://hub.docker.com/r/aanjneya007/bookstore-frontend) (also `:latest`)

Build & push commands:
```bash
# Backend
docker build -t aanjneya007/bookstore-backend:v2 -t aanjneya007/bookstore-backend:latest ./backend
docker push aanjneya007/bookstore-backend:v2
docker push aanjneya007/bookstore-backend:latest

# Frontend (multi-stage Vite -> Nginx)
docker build -t aanjneya007/bookstore-frontend:v1 -t aanjneya007/bookstore-frontend:latest ./frontend
docker push aanjneya007/bookstore-frontend:v1
docker push aanjneya007/bookstore-frontend:latest
```

---

## 3. Q1 — Kubernetes Deployment Setup & Verification

### Deploy Application (`bookstore` Namespace)
```bash
kubectl apply -f k8s/
kubectl rollout status deployment/postgres -n bookstore
kubectl rollout status deployment/backend -n bookstore
kubectl rollout status deployment/frontend -n bookstore
```

### Kubernetes Manifests (`k8s/`)
- `k8s/00-namespace.yaml` — `bookstore` namespace
- `k8s/01-configmap.yaml` — `bookstore-config` (`POSTGRES_HOST=postgres.bookstore.svc.cluster.local`, `POSTGRES_PORT=5432`, `POSTGRES_DB=bookstore`, `PORT=3000`)
- `k8s/02-secret.yaml` — `bookstore-secret` (`POSTGRES_USER`, `POSTGRES_PASSWORD`)
- `k8s/03-database-pvc.yaml` — `postgres-pvc` (`1Gi`, `ReadWriteOnce`)
- `k8s/04-database.yaml` — PostgreSQL Deployment + `ClusterIP` Service (`5432`)
- `k8s/05-backend.yaml` — Backend Deployment (CPU/memory requests & limits, `/health` liveness & readiness probes, `DATABASE_URL` via ConfigMap + Secret) + `ClusterIP` Service (`3000`)
- `k8s/06-frontend.yaml` — Frontend Deployment (CPU/memory requests & limits, `/` probes) + `NodePort` Service (`80:30088`)
- `k8s/07-ingress.yaml` — Standard Ingress (`bookstore.local`)
- `k8s/08-hpa.yaml` — HorizontalPodAutoscaler for `backend`

### Application URLs
- **Frontend (NodePort):** `http://<node-ip>:30088`
- **Frontend (port-forward):** `kubectl port-forward -n bookstore svc/frontend 8088:80` → `http://localhost:8088`
- **Backend Health & Metrics (port-forward):** `kubectl port-forward -n bookstore svc/backend 3000:3000` → `http://localhost:3000/health` & `http://localhost:3000/metrics`

### Verification Commands
```bash
kubectl get pods -n bookstore -o wide
kubectl get svc -n bookstore
kubectl get pvc -n bookstore

# Test catalogue & demo order through frontend Nginx proxy
curl http://localhost:8088/api/books
curl -X POST http://localhost:8088/api/orders -H "Content-Type: application/json" -d '{"bookIds":[1]}'
curl http://localhost:3000/health
```

---

## 4. Q2 — Monitoring, Dashboarding & Alerting Setup

### Deploy Monitoring Stack (`monitoring` Namespace)
```bash
kubectl apply -f monitoring/
kubectl rollout status deployment/prometheus -n monitoring
kubectl rollout status deployment/kube-state-metrics -n monitoring
kubectl rollout status deployment/grafana -n monitoring
```

### Monitoring URLs
- **Prometheus:** `kubectl port-forward -n monitoring svc/prometheus 9090:9090` → `http://localhost:9090` (NodePort `30090`)
- **Grafana:** `kubectl port-forward -n monitoring svc/grafana 3001:3000` → `http://localhost:3001` (NodePort `30091`, credentials: `admin` / `admin`)

### Key Monitoring Files
- [`prometheus/prometheus.yml`](prometheus/prometheus.yml) — Prometheus scrape configuration (`bookstore-backend`, `kube-state-metrics`, `kubernetes-cadvisor`, `prometheus`)
- [`monitoring/00-namespace.yaml`](monitoring/00-namespace.yaml) — `monitoring` namespace
- [`monitoring/01-prometheus.yaml`](monitoring/01-prometheus.yaml) — RBAC, ConfigMap, Deployment, Service for Prometheus
- [`monitoring/02-kube-state-metrics.yaml`](monitoring/02-kube-state-metrics.yaml) — `kube-state-metrics` Deployment & RBAC
- [`monitoring/03-grafana.yaml`](monitoring/03-grafana.yaml) — Grafana Deployment + provisioned Prometheus datasource
- [`monitoring/online-bookstore-dashboard.json`](monitoring/online-bookstore-dashboard.json) — Exported **Online Bookstore Monitoring** dashboard
- [`monitoring/grafana-alert-rule.json`](monitoring/grafana-alert-rule.json) — Exported **High HTTP 5xx Error Rate (> 5%)** alert rule
- [`monitoring/README.md`](monitoring/README.md) — Detailed monitoring reproduction guide

### PromQL Queries & Interpretation
1. **HTTP request rate:**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   Measures total requests per second across all routes and status codes over a 5-minute window.
2. **HTTP requests grouped by status code:**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   Breaks down total cumulative requests by HTTP status code (`200`, `201`, `404`, `500`, etc.).
3. **CPU usage for containers in `bookstore` namespace:**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   Aggregates CPU cores/sec consumed by all application containers (`backend`, `frontend`, `postgres`) in `bookstore`.

### Grafana Alert Rule & Controlled 5xx Test
- **Rule Name:** `High HTTP 5xx Error Rate (> 5%)` (`for: 2m`, evaluation interval `10s`)
- **Expression A (5xx %):** `((sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100`
- **Expression B (Traffic):** `sum(rate(http_requests_total[5m])) or vector(0)`
- **Condition C:** `$A > 5 && $B > 0.05` (minimum-traffic guard of `>0.05 req/s` prevents false alerts when idle)
- **Trigger Test:**
  ```bash
  for i in $(seq 1 50); do curl -s -o /dev/null http://localhost:8088/api/error-test; done
  ```

---

## 5. Evidence & Screenshots

Screenshots of the deployed UI, Kubernetes resources, `/metrics`, Prometheus targets, PromQL queries, Grafana dashboard, and firing alert rule are stored in [`screenshots/`](screenshots/).

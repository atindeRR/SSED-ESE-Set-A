# SSED ESE Set A — Online Bookstore (Submission)

This repository contains the completed starter solution for **Set A: Deployment and Monitoring of an Online Bookstore**.

## What’s included

### Q1 (Containerization + Kubernetes)
- `backend/Dockerfile` — optimized Node.js API image (alpine, production deps, non-root user)
- `frontend/Dockerfile` — multi-stage React build served by Nginx
- `frontend/nginx.conf` — serves SPA and proxies `/api` + `/metrics` to backend (works in Docker Compose and K8s)
- Kubernetes manifests in `k8s/`:
  - `00-namespace.yaml` — `bookstore` namespace
  - `01-configmap.yaml` — non-sensitive config (DB host/name/port, app port)
  - `02-secret.yaml` — DB credentials + `DATABASE_URL`
  - `03-database-pvc.yaml` — PVC for PostgreSQL persistence
  - `04-database.yaml` — PostgreSQL Deployment + ClusterIP Service
  - `05-backend.yaml` — Backend Deployment (2 replicas), probes, resources, metrics annotations + ClusterIP Service
  - `06-frontend.yaml` — Frontend Deployment (2 replicas), probes, resources + NodePort Service
  - `07-ingress.yaml` — Ingress routing `/` to frontend and `/api`, `/metrics` to backend
  - `08-hpa.yaml` — optional HPA for backend (bonus)

### Q2 (Monitoring + Alerting)
- Backend already exposes Prometheus metrics at `/metrics` using `prom-client` and counts HTTP requests (`http_requests_total` with `method`, `route`, `status_code` labels).
- `prometheus/prometheus.yml` — Prometheus scrape config (includes Kubernetes-style target `backend.bookstore.svc.cluster.local:3000`)
- `monitoring/prometheus-k8s.yaml` — optional in-cluster Prometheus ConfigMap/Deployment/Service
- `monitoring/grafana-k8s.yaml` — optional in-cluster Grafana Deployment/Service
- `monitoring/grafana-dashboard.json` — Grafana dashboard export (**Online Bookstore Monitoring**)
- `monitoring/alert-rule.yaml` — Grafana alert rule (5xx rate > 5% for 2 min, minimum-traffic safe)

---

## Prerequisites
- Docker Desktop (or Docker Engine)
- kubectl
- Minikube or Kind (or any Kubernetes cluster)
- Docker Hub account (or other accessible registry)
- (Optional) Helm, if you prefer kube-prometheus-stack

---

## 1) Run locally with Docker Compose (quick sanity check)

```powershell
# from repo root
copy .env.example .env   # optional (compose has defaults)
docker compose up --build
```

Access:
- Frontend: http://localhost:8080
- Backend health: http://localhost:3000/health
- Backend metrics: http://localhost:3000/metrics
- Prometheus: http://localhost:9090
- Grafana: http://localhost:3001 (admin / admin)

Test order API:
```powershell
curl http://localhost:3000/api/books
curl -X POST http://localhost:3000/api/orders -H "Content-Type: application/json" -d '{"bookIds":[1]}'
```

---

## 2) Build and push images (Q1 Part A)

Replace `YOUR_DOCKERHUB_USERNAME` with your Docker Hub username.

```powershell
# Login
docker login

# Build
docker build -t YOUR_DOCKERHUB_USERNAME/bookstore-backend:1.0.0 ./backend
docker build -t YOUR_DOCKERHUB_USERNAME/bookstore-frontend:1.0.0 ./frontend

# (optional) also tag latest
docker tag YOUR_DOCKERHUB_USERNAME/bookstore-backend:1.0.0 YOUR_DOCKERHUB_USERNAME/bookstore-backend:latest
docker tag YOUR_DOCKERHUB_USERNAME/bookstore-frontend:1.0.0 YOUR_DOCKERHUB_USERNAME/bookstore-frontend:latest

# Push
docker push YOUR_DOCKERHUB_USERNAME/bookstore-backend:1.0.0
docker push YOUR_DOCKERHUB_USERNAME/bookstore-backend:latest
docker push YOUR_DOCKERHUB_USERNAME/bookstore-frontend:1.0.0
docker push YOUR_DOCKERHUB_USERNAME/bookstore-frontend:latest
```

**Record your image names/links (for submission):**
- `docker.io/YOUR_DOCKERHUB_USERNAME/bookstore-backend:1.0.0`
- `docker.io/YOUR_DOCKERHUB_USERNAME/bookstore-frontend:1.0.0`

Then update the image fields in:
- `k8s/05-backend.yaml`
- `k8s/06-frontend.yaml`

(Replace `YOUR_DOCKERHUB_USERNAME/...` with your actual image.)

---

## 3) Deploy to Kubernetes (Q1 Part B)

### Start cluster (Minikube example)
```powershell
minikube start
# For ingress (recommended):
minikube addons enable ingress
```

### Apply manifests
```powershell
kubectl apply -f k8s/00-namespace.yaml
kubectl apply -f k8s/01-configmap.yaml
kubectl apply -f k8s/02-secret.yaml
kubectl apply -f k8s/03-database-pvc.yaml
kubectl apply -f k8s/04-database.yaml
kubectl apply -f k8s/05-backend.yaml
kubectl apply -f k8s/06-frontend.yaml
kubectl apply -f k8s/07-ingress.yaml
# optional
kubectl apply -f k8s/08-hpa.yaml
```

### Verify
```powershell
kubectl get pods -n bookstore
kubectl get svc -n bookstore
kubectl get pvc -n bookstore
kubectl get ingress -n bookstore
kubectl describe pod -n bookstore -l app=backend
```

Expected:
- Pods are `Running` and `READY 1/1`
- `postgres-pvc` is `Bound` (on clusters with dynamic provisioning)
- Services exist for `frontend`, `backend`, `postgres`

### Access the app

**Option A: Ingress (Minikube)**
```powershell
minikube ip
```
Add to hosts file (`C:\Windows\System32\drivers\etc\hosts`):
```
<MINIKUBE_IP> bookstore.local
```
Then open: http://bookstore.local

**Option B: NodePort / port-forward (works anywhere)**
```powershell
# Frontend
kubectl port-forward -n bookstore svc/frontend 8080:80
# Backend (separate terminal, for testing)
kubectl port-forward -n bookstore svc/backend 3000:3000
```
Open: http://localhost:8080

### Functional test (proof for submission)
```powershell
curl http://localhost:3000/health
curl http://localhost:3000/api/books
curl -X POST http://localhost:3000/api/orders -H "Content-Type: application/json" -d '{"bookIds":[1,2]}'
```
Also place a demo order from the UI and capture a screenshot.

---

## 4) Monitoring setup (Q2)

The backend exposes Prometheus metrics at `GET /metrics` and exports:
- `http_requests_total{method,route,status_code}` (counter) — used for request rate and status grouping
- default Node/process metrics from `prom-client` (CPU, memory, event loop, etc.)

### Option A: Run Prometheus + Grafana inside the cluster (simple)

```powershell
kubectl apply -f monitoring/prometheus-k8s.yaml
kubectl apply -f monitoring/grafana-k8s.yaml
kubectl get pods -n bookstore
```

Port-forward:
```powershell
kubectl port-forward -n bookstore svc/prometheus 9090:9090
kubectl port-forward -n bookstore svc/grafana 3001:3000
```

- Prometheus: http://localhost:9090
- Grafana: http://localhost:3001 (admin / admin)

In Prometheus, check **Status -> Targets** and confirm `bookstore-backend` is **UP**.

### Option B: Use kube-prometheus-stack (if available)
If your cluster already has Prometheus Operator / kube-prometheus-stack, you can create a ServiceMonitor for the backend service (labels match `app: backend`). The provided manifests in `monitoring/` are the no-dependency option.

### Configure Grafana
1. Add Prometheus data source URL: `http://prometheus.bookstore.svc.cluster.local:9090` (in-cluster) or `http://localhost:9090` (local).
2. Import `monitoring/grafana-dashboard.json` (Dashboard -> New -> Import).
3. Select the Prometheus datasource when prompted.

### PromQL queries (Q2 Part A.6)

**Query 1 — HTTP request rate**
```promql
sum(rate(http_requests_total[5m]))
```
*Explanation:* total requests per second averaged over the last 5 minutes across all backend instances.

**Query 2 — HTTP requests grouped by status code**
```promql
sum by (status_code) (http_requests_total)
```
*Explanation:* cumulative request count split by HTTP status code (e.g., 200, 201, 500) to see success vs errors.

**Query 3 — CPU usage for containers in the bookstore namespace**
```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```
*Explanation:* CPU cores used per second by containers in the `bookstore` namespace (excludes pod sandbox metrics). Requires cAdvisor/kubelet metrics (available on most K8s setups).

### Alert rule (Q2 Part C)
Create in Grafana (Alerting -> Alert rules -> New alert rule):
- **Name:** High HTTP 5xx Error Rate
- **Query (A):**
  ```promql
  (
    (sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0))
    /
    clamp_min(sum(rate(http_requests_total[5m])), 0.001)
  ) * 100
  ```
- **Condition:** IS ABOVE 5
- **Evaluation:** every 1m, **for** 2m (pending period = 2 consecutive minutes)
- **No data state:** OK (prevents false alerts when there is no traffic)
- **Minimum-traffic note:** `or vector(0)` returns 0 (not "no data") when there are no 5xx series; `clamp_min(..., 0.001)` avoids division-by-zero. Combined with `No data = OK`, this avoids false alerts during idle/low-traffic periods.

**Demo tip:** temporarily add a test endpoint that returns 500 and generate traffic, or lower the threshold to 0.1% during demonstration, then restore to 5%.

An importable Grafana alert rule file is provided at `monitoring/alert-rule.yaml` (adjust `datasourceUid` to match your Grafana datasource).

---

## 5) Evidence checklist (what to capture for submission)

### Q1
- [ ] `docker images` showing both images
- [ ] Docker Hub repo screenshots / links
- [ ] `kubectl get pods -n bookstore`
- [ ] `kubectl get svc -n bookstore`
- [ ] `kubectl get pvc -n bookstore`
- [ ] `kubectl get ingress -n bookstore` (or NodePort/port-forward proof)
- [ ] Browser screenshot: catalogue loads
- [ ] Browser screenshot / curl: demo order success

### Q2
- [ ] Screenshot of `http://<backend>/metrics`
- [ ] Prometheus Targets page showing backend `UP`
- [ ] PromQL query screenshots (all 3) with results
- [ ] Grafana dashboard screenshot showing 4 panels
- [ ] Alert rule configuration screenshot + firing/pending/normal state screenshot
- [ ] Exported dashboard JSON (`monitoring/grafana-dashboard.json`) included in repo

---

## Notes / assumptions
- The frontend uses same-origin requests (`/api/...`) so Nginx/Ingress can route API calls without rebuilding the image per environment.
- `k8s/02-secret.yaml` contains demo credentials for the exam environment. For real deployments, use a secret manager or sealed secrets and do not commit credentials.
- Ingress manifest assumes an NGINX ingress controller (`ingressClassName: nginx`). Use port-forward if ingress is not available.

## Repo layout
```
.
+-- backend/
¦   +-- Dockerfile
¦   +-- package.json
¦   +-- src/server.js
+-- frontend/
¦   +-- Dockerfile
¦   +-- nginx.conf
¦   +-- package.json
¦   +-- src/...
+-- k8s/
¦   +-- 00-namespace.yaml
¦   +-- 01-configmap.yaml
¦   +-- 02-secret.yaml
¦   +-- 03-database-pvc.yaml
¦   +-- 04-database.yaml
¦   +-- 05-backend.yaml
¦   +-- 06-frontend.yaml
¦   +-- 07-ingress.yaml
¦   +-- 08-hpa.yaml
+-- monitoring/
¦   +-- grafana-dashboard.json
¦   +-- alert-rule.yaml
¦   +-- prometheus-k8s.yaml
¦   +-- grafana-k8s.yaml
+-- prometheus/prometheus.yml
+-- docker-compose.yml
+-- README.md
```
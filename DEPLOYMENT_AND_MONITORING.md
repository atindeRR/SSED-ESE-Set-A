# Online Bookstore — Kubernetes Deployment & Monitoring Guide

## 1. Architecture & Components
- **Frontend:** React + Vite built into static assets and served by Nginx (`bookstore-frontend:latest`), proxying `/api/` and `/metrics` to `http://backend:3000`.
- **Backend:** Node.js + Express REST API (`bookstore-backend:latest`) exposing `/api/books`, `/api/orders`, `/health`, and `/metrics` (via `prom-client`).
- **Database:** PostgreSQL 16 (`postgres:16-alpine`) with a `PersistentVolumeClaim` (`postgres-pvc`), `ConfigMap` (`bookstore-config`), and `Secret` (`bookstore-secret`).
- **Monitoring:** Prometheus (`prom/prometheus:v2.54.1`) scraping `backend.bookstore.svc.cluster.local:3000/metrics`, and Grafana (`grafana/grafana:11.2.2`) provisioned with the **Online Bookstore Monitoring** dashboard and **High HTTP 5xx Error Rate** alert rule.

## 2. Build & Push Docker Images
```bash
# Build images
docker build -t <dockerhub-user>/bookstore-backend:latest ./backend
docker build -t <dockerhub-user>/bookstore-frontend:latest ./frontend

# Push to Docker Hub
docker push <dockerhub-user>/bookstore-backend:latest
docker push <dockerhub-user>/bookstore-frontend:latest
```
*(For local `kind` testing without a registry, load images directly: `kind load docker-image bookstore-backend:latest bookstore-frontend:latest --name bookstore`.)*

## 3. Deploy to Kubernetes
```bash
# 1. Create namespace
kubectl apply -f k8s/00-namespace.yaml

# 2. Provision Grafana dashboard & alert rule ConfigMaps
kubectl create configmap grafana-dashboards -n bookstore --from-file=monitoring/online-bookstore-dashboard.json --dry-run=client -o yaml | kubectl apply -f -
kubectl create configmap grafana-alerting -n bookstore --from-file=monitoring/grafana-alert-rule.yaml --dry-run=client -o yaml | kubectl apply -f -

# 3. Apply all Kubernetes & monitoring manifests
kubectl apply -f k8s/
```

## 4. Access URLs (Local `kind` Port Mappings / NodePort)
- **Frontend (Online Bookstore):** http://localhost:8080 (NodePort `30080`)
- **Prometheus:** http://localhost:9090 (NodePort `30090`)
- **Grafana:** http://localhost:3000 (NodePort `30030`, credentials: `admin` / `admin`)

## 5. PromQL Queries & Explanations (Q2 Part A)
1. **HTTP request rate:**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   Computes the total per-second rate of HTTP requests across all routes and status codes averaged over a 5-minute window.

2. **HTTP requests grouped by status code:**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   Aggregates the cumulative count of HTTP requests broken down by HTTP `status_code` (e.g., `200`, `201`, `400`, `500`).

3. **CPU usage for containers in the `bookstore` namespace:**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   Measures the total CPU cores consumed per second by all application containers in the `bookstore` namespace (excluding pause/POD sandbox containers). *(Requires cAdvisor/kubelet container metrics; `process_cpu_seconds_total` is also included as a backend process-level metric.)*

## 6. Alert Rule (Q2 Part C)
- **Rule Name:** `High HTTP 5xx Error Rate (>5% for 2m)` (defined in `monitoring/grafana-alert-rule.yaml`)
- **Condition:**
  - `A`: `(sum(rate(http_requests_total{status_code=~"5.."}[5m])) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100`
  - `B`: `sum(rate(http_requests_total[5m]))`
  - `C`: `$A > 5 && $B > 0.01` for `2m` (evaluation interval `30s`)
- **False-Alert Prevention:** The `$B > 0.01` minimum-traffic guard ensures the alert does not fire when no requests are being served.

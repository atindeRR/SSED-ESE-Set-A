# Online Bookstore — Full-Stack Kubernetes Deployment & Monitoring (Set A — AI316B)

A full-stack Online Bookstore application (React/Vite frontend, Node.js/Express backend, PostgreSQL database) containerized with Docker, deployed on a local Kubernetes (Kind) cluster, and monitored using Prometheus and Grafana.

## Architecture & Images
- **Frontend:** React + Vite + Nginx (`priyanka555gautam/bookstore-frontend:1.0`, port `80`, NodePort `30080`)
- **Backend:** Node.js + Express + `prom-client` (`priyanka555gautam/bookstore-backend:1.0`, port `3000`, `/metrics` endpoint)
- **Database:** PostgreSQL (`postgres:15-alpine`, port `5432`) with persistent storage (`postgres-pvc`, `1Gi`)
- **Kubernetes Namespaces:** `bookstore` (application) and `monitoring` (Prometheus & Grafana)

## Q1: Kubernetes Deployment
All manifests are located under `k8s/`:
- `01-namespace.yaml` — `bookstore` namespace
- `02-configmap-secret.yaml` — ConfigMap (`bookstore-config`) and Secret (`bookstore-secret`)
- `03-pvc.yaml` — PersistentVolumeClaim (`postgres-pvc`, `1Gi`, `RWO`)
- `04-database.yaml` — PostgreSQL Deployment (1 replica) & ClusterIP Service
- `05-backend.yaml` — Backend Deployment (2 replicas, readiness/liveness probes, Prometheus annotations) & ClusterIP Service
- `06-frontend.yaml` — Frontend Deployment (2 replicas) & NodePort Service (`30080`)

### Deploy & Verify
```powershell
kubectl apply -f k8s/
kubectl get all -n bookstore
kubectl get pvc -n bookstore
kubectl port-forward svc/frontend -n bookstore 8080:80
```
Open `http://localhost:8080` to verify the book catalogue (*The Kubernetes Book*, *Designing Data-Intensive Applications*) and place a demo order.

### Frontend Proxy Fix
Updated `frontend/src/main.jsx` to use a relative API base path (`import.meta.env.VITE_API_URL || ''`) so browser requests route cleanly through Nginx to `http://backend:3000/api/` inside the cluster.

## Q2: Monitoring with Prometheus & Grafana
All monitoring manifests and exported assets are located under `prometheus/`:
- `prometheus.yml` — Prometheus scrape config targeting `backend.bookstore.svc.cluster.local:3000/metrics`
- `monitoring.yaml` — Namespace, ConfigMap, Deployments, and Services for Prometheus & Grafana
- `online-bookstore-dashboard.json` — Exported Grafana dashboard JSON

### Deploy & Access
```powershell
kubectl apply -f prometheus/monitoring.yaml
kubectl port-forward svc/prometheus -n monitoring 9090:9090
kubectl port-forward svc/grafana -n monitoring 3000:3000
```
- **Prometheus Targets:** `http://localhost:9090/targets` (`bookstore-backend` is **UP**)
- **Grafana:** `http://localhost:3000` (default `admin` / `admin`), data source `http://prometheus.monitoring.svc.cluster.local:9090`

### Key PromQL Queries
1. **HTTP Request Rate:**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
2. **HTTP Requests by Status Code:**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
3. **Container CPU Usage (`bookstore` namespace):**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   *(Note: In a standalone Prometheus deployment without cAdvisor/kubelet scraping, `rate(process_cpu_seconds_total{job="bookstore-backend"}[5m])` is used directly from `prom-client`.)*

### Grafana Dashboard: `Online Bookstore Monitoring`
1. **HTTP Request Rate** (Time series)
2. **HTTP Requests by Status Code** (Time series)
3. **Backend CPU Usage** (Time series)
4. **Backend Pod Availability** (Stat — `up{job="bookstore-backend"}`)

### Grafana Alert Rule: `High HTTP 5xx Error Rate`
- **Folder / Group:** `Bookstore Alerts` / `bookstore-5xx`
- **Query:**
  ```promql
  (sum(rate(http_requests_total{status_code=~"5.."}[5m])) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100
  ```
- **Condition:** `IS ABOVE 5`
- **Pending period (`For`):** `2m`
- **Contact point:** `empty` (no external SMTP configured)

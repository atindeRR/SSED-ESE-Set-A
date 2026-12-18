# Online Bookstore — Kubernetes Deployment & Monitoring (SSED AI316B - Set A)

## Overview

Fullstack **Online Bookstore** application containerized with Docker, deployed on Kubernetes (`bookstore` namespace), and monitored using **Prometheus**, **kube-state-metrics**, and **Grafana** (`monitoring` namespace).

- **Frontend:** React + Vite served via Nginx (`krishnasingh421/bookstore-frontend:1.0`)
- **Backend:** Node.js + Express REST API with `prom-client` metrics (`krishnasingh421/bookstore-backend:1.0`)
- **Database:** PostgreSQL 16 (`postgres:16-alpine`) with PersistentVolumeClaim (`postgres-pvc`)

---

## Q1: Containerization & Kubernetes Deployment

### 1. Docker Images

- **Backend:** [`backend/Dockerfile`](backend/Dockerfile) — `node:20-alpine` image, non-root `node` user, production dependencies only (`npm install --omit=dev`).
- **Frontend:** [`frontend/Dockerfile`](frontend/Dockerfile) — Multi-stage build (`node:20-alpine` builder -> `nginx:1.27-alpine` runtime) with Nginx reverse proxy (`/api/` and `/metrics` -> `http://backend:3000`).

Docker Hub Registry Links:
- Backend: `https://hub.docker.com/r/krishnasingh421/bookstore-backend` (`krishnasingh421/bookstore-backend:1.0`, `:latest`)
- Frontend: `https://hub.docker.com/r/krishnasingh421/bookstore-frontend` (`krishnasingh421/bookstore-frontend:1.0`, `:latest`)

Build & Push commands:
```powershell
docker build -t krishnasingh421/bookstore-backend:1.0 -t krishnasingh421/bookstore-backend:latest ./backend
docker build -t krishnasingh421/bookstore-frontend:1.0 -t krishnasingh421/bookstore-frontend:latest ./frontend
docker push krishnasingh421/bookstore-backend:1.0
docker push krishnasingh421/bookstore-frontend:1.0
```

### 2. Kubernetes Manifests (`k8s/`)

| Manifest | Resource(s) | Purpose |
|---|---|---|
| `k8s/00-namespace.yaml` | `Namespace/bookstore` | Isolates bookstore application resources |
| `k8s/01-configmap.yaml` | `ConfigMap/bookstore-config` | `DB_HOST`, `DB_PORT`, `POSTGRES_DB`, `PORT` |
| `k8s/02-secret.yaml` | `Secret/bookstore-secret` | `POSTGRES_USER`, `POSTGRES_PASSWORD`, `DATABASE_URL` |
| `k8s/03-database-pvc.yaml` | `PersistentVolumeClaim/postgres-pvc` | `1Gi` `ReadWriteOnce` storage for PostgreSQL |
| `k8s/04-database.yaml` | `Deployment/postgres`, `Service/postgres` | PostgreSQL 16 + ClusterIP service on port `5432` |
| `k8s/05-backend.yaml` | `Deployment/backend`, `Service/backend` | 2 replicas, resource requests/limits, `/health` probes, ClusterIP on `3000` |
| `k8s/06-frontend.yaml` | `Deployment/frontend`, `Service/frontend` | 2 replicas, resource requests/limits, NodePort on `80` |
| `k8s/07-ingress.yaml` | `Ingress/bookstore-ingress` | Routes `/` to `frontend:80` |

### 3. Deploy & Verify Q1

```powershell
kubectl apply -f k8s/00-namespace.yaml
kubectl apply -f k8s/
kubectl get pods,svc,pvc,cm,secret,ingress -n bookstore
```

Access the application:
```powershell
kubectl port-forward -n bookstore svc/frontend 8080:80
```
- **Application URL:** `http://localhost:8080` (or NodePort `30530`)
- **API Endpoints:**
  - `GET http://localhost:8080/api/books` — Lists book catalogue from PostgreSQL
  - `POST http://localhost:8080/api/orders` — Places a demo order
  - `GET http://localhost:8080/metrics` — Prometheus metrics endpoint
  - `GET /health` — Backend liveness/readiness probe endpoint

---

## Q2: Monitoring, Dashboarding & Alerting

### 1. Prometheus & Grafana Setup (`monitoring/` & `prometheus/`)

- [`prometheus/prometheus.yml`](prometheus/prometheus.yml) configures scrape jobs for:
  - `bookstore-backend` (`backend.bookstore.svc.cluster.local:3000/metrics`)
  - `kube-state-metrics` (`kube-state-metrics.monitoring.svc.cluster.local:8080`)
  - `kubernetes-cadvisor` (node cAdvisor metrics for `container_cpu_usage_seconds_total`)
- [`monitoring/00-monitoring-ns.yaml`](monitoring/00-monitoring-ns.yaml) — `monitoring` Namespace
- [`monitoring/01-prometheus.yaml`](monitoring/01-prometheus.yaml) — Prometheus RBAC, Deployment, and Service
- [`monitoring/02-kube-state-metrics.yaml`](monitoring/02-kube-state-metrics.yaml) — kube-state-metrics Deployment and Service
- [`monitoring/03-grafana.yaml`](monitoring/03-grafana.yaml) — Grafana Deployment, Service, and Prometheus Datasource provisioning

Deploy monitoring stack:
```powershell
kubectl apply -f monitoring/00-monitoring-ns.yaml
kubectl create configmap prometheus-config -n monitoring --from-file=prometheus.yml=prometheus/prometheus.yml --dry-run=client -o yaml | kubectl apply -f -
kubectl apply -f monitoring/
kubectl port-forward -n monitoring svc/prometheus 9091:9090
kubectl port-forward -n monitoring svc/grafana 3001:3000
```
- **Prometheus URL:** `http://localhost:9091`
- **Grafana URL:** `http://localhost:3001` (credentials: `admin` / `admin`)

### 2. PromQL Queries & Explanations

1. **HTTP request rate (requests/sec over 5m):**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   Computes the aggregate per-second rate of all HTTP requests handled by the backend pods over a 5-minute sliding window.

2. **HTTP requests grouped by status code:**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   Aggregates total HTTP request counts grouped by `status_code` (`200`, `201`, `500`, etc.) to track successful responses vs. errors.

3. **CPU usage for containers in the `bookstore` namespace:**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   Measures total CPU cores/sec consumed by application containers in the `bookstore` namespace, excluding pause (`POD`) and cgroup-summary entries.

### 3. Grafana Dashboard & Alert Rule

- **Dashboard Export:** [`monitoring/grafana-dashboard.json`](monitoring/grafana-dashboard.json) (`Online Bookstore Monitoring`)
  - Panel 1: *HTTP Request Rate Over Time*
  - Panel 2: *HTTP Requests Grouped by Status Code*
  - Panel 3: *Backend CPU Usage (Bookstore Namespace)*
  - Panel 4: *Backend Pod Availability / Readiness* (`kube_deployment_status_replicas_available{namespace="bookstore", deployment="backend"}`)
- **Alert Rule Export:** [`monitoring/grafana-alert-rule.json`](monitoring/grafana-alert-rule.json) (`High HTTP 5xx Error Rate`)
  - **Condition:** `(sum(rate(http_requests_total{status_code=~"5.."}[5m])) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100 > 5` **AND** minimum traffic guard `sum(rate(http_requests_total[5m])) > 0.01` for `2m` consecutive minutes.
  - **False-Alert Prevention:** `clamp_min(..., 0.001)` prevents division by zero, and the minimum-traffic condition (`$B > 0.01`) ensures the alert does not fire during zero/negligible traffic periods.
  - **Testing:** Triggered via controlled `GET /api/simulate-error` requests returning HTTP 500.

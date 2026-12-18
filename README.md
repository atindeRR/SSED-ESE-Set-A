# Online Bookstore — Kubernetes Deployment & Monitoring (SSED ESE Set A)

| Field | Details |
|---|---|
| **Student Name** | Manish Kumar |
| **University Roll No.** | 2400291520148 |
| **Course / Exam** | SSED (AI316B) — End Semester Examination (Set A) |
| **Forked Repository** | `https://github.com/Manish-Kumar148/SSED-ESE-Set-A` |
| **Upstream Starter Repo** | `https://github.com/atindeRR/SSED-ESE-Set-A` |

---

## Architecture Overview

The **Online Bookstore** is a 3-tier fullstack application deployed on Kubernetes (`bookstore` namespace) and monitored with Prometheus, `kube-state-metrics`, cAdvisor, and Grafana (`monitoring` namespace):

```
Browser ──► Frontend (Nginx + React/Vite, NodePort 30080 / Ingress)
                │
                ├── /         ──► Static React bundle
                ├── /api/*    ──► Backend Service (ClusterIP :3000) ──► PostgreSQL (ClusterIP :5432 + PVC 1Gi)
                └── /metrics  ──► Backend Prometheus metrics (/metrics)
                                        ▲
                                        │ scrape (15s)
                        Prometheus (NodePort 30090) ◄── kube-state-metrics + kubelet/cAdvisor
                                        │
                                        ▼
                        Grafana (NodePort 30300) — Dashboard + 5xx Alert Rule
```

---

## Project Structure

- `backend/` — Node.js/Express REST API (`/api/books`, `/api/orders`, `/api/simulate-error`, `/health`, `/metrics`) + optimized `Dockerfile` (`node:20-alpine`, production deps, non-root `node` user)
- `frontend/` — React + Vite SPA + Nginx reverse proxy (`nginx.conf`) + multi-stage `Dockerfile` (`node:20-alpine` builder → `nginx:1.27-alpine`)
- `docker-compose.yml` — Local multi-container Compose stack (`db`, `backend`, `frontend`)
- `k8s/` — Kubernetes manifests for the `bookstore` namespace:
  - `00-namespace.yaml` — `bookstore` Namespace
  - `01-configmap.yaml` — Non-sensitive DB host (`db.bookstore.svc.cluster.local`), DB name, DB port, app port
  - `02-secret.yaml` — PostgreSQL credentials (`POSTGRES_USER`, `POSTGRES_PASSWORD`)
  - `03-database-pvc.yaml` — `1Gi` `ReadWriteOnce` PersistentVolumeClaim (`postgres-pvc`)
  - `04-database.yaml` — PostgreSQL 16 Deployment (with `pg_isready` probes and PVC mount) & `ClusterIP` Service `db`
  - `05-backend.yaml` — Backend Deployment (with `wait-for-db` initContainer, resource requests/limits, `/health` liveness & readiness probes, `DATABASE_URL` assembled from ConfigMap & Secret) & `ClusterIP` Service `backend`
  - `06-frontend.yaml` — Frontend Deployment (resource requests/limits, HTTP `/` probes) & `NodePort` Service `frontend` (`30080`)
  - `07-ingress.yaml` — Nginx Ingress (`bookstore.local`)
  - `08-hpa.yaml` — HorizontalPodAutoscaler (`backend-hpa`, 1–3 replicas at 70% CPU)
- `prometheus/prometheus.yml` — Prometheus scrape configuration (`bookstore-backend`, `kube-state-metrics`, `kubernetes-cadvisor`, `prometheus`)
- `monitoring/` — Monitoring stack manifests & exports:
  - `01-prometheus.yaml` — `monitoring` Namespace, RBAC, Prometheus Deployment & `NodePort` Service (`30090`)
  - `02-kube-state-metrics.yaml` — `kube-state-metrics` RBAC, Deployment & `ClusterIP` Service
  - `03-grafana.yaml` — Grafana Deployment (`NodePort` `30300`) with provisioned Prometheus datasource, dashboard, and alert rule
  - `grafana-dashboard.json` — Exported **Online Bookstore Monitoring** Grafana dashboard JSON
- `screenshots/` — Verification screenshots for Q1 & Q2

---

## Q1: Containerization & Kubernetes Deployment

### 1. Build, Push & Run Docker Images

```bash
docker build -t manish1289/bookstore-backend:1.0 -t manish1289/bookstore-backend:latest ./backend
docker build -t manish1289/bookstore-frontend:1.0 -t manish1289/bookstore-frontend:latest ./frontend
docker push manish1289/bookstore-backend:1.0
docker push manish1289/bookstore-frontend:1.0
docker compose up -d
```

- **Backend Registry:** `https://hub.docker.com/r/manish1289/bookstore-backend` (`manish1289/bookstore-backend:1.0`)
- **Frontend Registry:** `https://hub.docker.com/r/manish1289/bookstore-frontend` (`manish1289/bookstore-frontend:1.0`)

Verify Docker containers (`db`, `backend`, `frontend`):

```bash
docker compose ps
curl http://127.0.0.1:8080/api/books
curl -X POST http://127.0.0.1:8080/api/orders -H "Content-Type: application/json" -d '{"bookIds":[1]}'
```

Load into Minikube (optional for local offline pulls):

```bash
minikube image load manish1289/bookstore-backend:1.0
minikube image load manish1289/bookstore-frontend:1.0
```

### 2. Deploy to Kubernetes

```bash
kubectl apply -f k8s/00-namespace.yaml \
  -f k8s/01-configmap.yaml \
  -f k8s/02-secret.yaml \
  -f k8s/03-database-pvc.yaml \
  -f k8s/04-database.yaml \
  -f k8s/05-backend.yaml \
  -f k8s/06-frontend.yaml \
  -f k8s/08-hpa.yaml
# If Nginx Ingress controller is installed:
# kubectl apply -f k8s/07-ingress.yaml
```

### 3. Access & Verify Q1

```bash
kubectl get pods,svc,pvc,hpa -n bookstore
kubectl port-forward -n bookstore svc/frontend 8080:80
```

- **Frontend URL:** `http://127.0.0.1:8080/` (or `http://<minikube-ip>:30080`)
- **API Catalogue (`GET /api/books`):** Returns seeded & persisted books from PostgreSQL.
- **Demo Order (`POST /api/orders`):** Returns `201 Created` with generated `orderId`.
- **PVC Persistence Verified:** Added `"Site Reliability Engineering"` via `POST /api/books`, deleted the `db` Pod (`kubectl delete pod -n bookstore -l app=db`), waited for recreation, and confirmed all 3 books remained intact.

![Bookstore UI](screenshots/01-bookstore-ui.png)

---

## Q2: Monitoring, Dashboarding & Alerting

### 1. Deploy Monitoring Stack (Prometheus + kube-state-metrics + Grafana)

```bash
kubectl apply -f monitoring/01-prometheus.yaml
kubectl create configmap prometheus-config \
  --from-file=prometheus.yml=prometheus/prometheus.yml \
  -n monitoring --dry-run=client -o yaml | kubectl apply -f -
kubectl create configmap grafana-dashboard-json \
  --from-file=bookstore-dashboard.json=monitoring/grafana-dashboard.json \
  -n monitoring --dry-run=client -o yaml | kubectl apply -f -
kubectl apply -f monitoring/02-kube-state-metrics.yaml -f monitoring/03-grafana.yaml
```

Access URLs (via `kubectl port-forward` or Minikube NodePorts):

- **Prometheus:** `kubectl port-forward -n monitoring svc/prometheus 9090:9090` → `http://127.0.0.1:9090` (NodePort `30090`)
- **Grafana:** `kubectl port-forward -n monitoring svc/grafana 3000:3000` → `http://127.0.0.1:3000` (NodePort `30300`, login: `admin` / `admin`)

### 2. Prometheus Scrape Targets

All 4 scrape jobs (`bookstore-backend`, `kube-state-metrics`, `kubernetes-cadvisor`, `prometheus`) report **`UP`**:

![Prometheus Targets](screenshots/02-prometheus-targets.png)

### 3. PromQL Queries & Interpretation

1. **HTTP Request Rate:**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   Computes the per-second HTTP request rate across all endpoints and status codes averaged over a 5-minute window.

   ![PromQL Query 1](screenshots/03-promql-query1-rate.png)

2. **HTTP Requests Grouped by Status Code:**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   Breaks down total cumulative requests by HTTP response code (`200`, `201`, `500`), making error spikes immediately visible.

   ![PromQL Query 2](screenshots/04-promql-query2-status.png)

3. **Container CPU Usage in `bookstore` Namespace:**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   Sums CPU cores consumed by all application containers (`db`, `backend`, `frontend`) in the `bookstore` namespace while excluding pause (`POD`) containers.

   ![PromQL Query 3](screenshots/05-promql-query3-cpu.png)

### 4. Grafana Dashboard — *Online Bookstore Monitoring*

Exported at [`monitoring/grafana-dashboard.json`](monitoring/grafana-dashboard.json) and auto-provisioned in Grafana with panels for:
1. HTTP Request Rate Over Time
2. HTTP Requests Grouped by Status Code
3. Backend & Bookstore Container CPU Usage
4. Backend Pod Readiness (`kube_pod_status_ready`)
5. HTTP 5xx Error Rate (%)

![Grafana Dashboard](screenshots/06-grafana-dashboard.png)

### 5. Alerting Rule — *High HTTP 5xx Error Rate (>5% for 2m)*

Provisioned in [`monitoring/03-grafana.yaml`](monitoring/03-grafana.yaml) (evaluation interval `30s`, pending duration `for: 2m`):

- **Query A (5xx Error Rate %):**
  ```promql
  ((sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100
  ```
- **Query B (Minimum-Traffic Guard):**
  ```promql
  sum(rate(http_requests_total[5m])) or vector(0)
  ```
- **Condition C (Math):** `$A > 5 && $B > 0.05`
  Requiring traffic `> 0.05 req/s` prevents false alerts during idle periods when zero or very few requests are served, and `or vector(0)` prevents `NoData` when no 5xx responses have occurred yet.
- **Controlled Verification:** Sent mixed normal traffic (`/api/books`, `/api/orders`) and `/api/simulate-error` (`500`) requests for >2 minutes; the alert transitioned `Normal` → `Pending` → **`Firing`**.

![Grafana Alerting List](screenshots/07-grafana-alerting.png)
![Grafana Alert Rule Detail](screenshots/08-grafana-alert-rule-detail.png)

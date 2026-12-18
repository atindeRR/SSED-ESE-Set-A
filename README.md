# Online Bookstore — Kubernetes Deployment, Prometheus Monitoring & Grafana Alerting (SSED ESE Set A)

- **Student:** Shreya Mittal
- **Roll Number:** 240
- **University:** KIET
- **Forked Repository:** https://github.com/Shreya-82/SSED-ESE-Set-A
- **Official Starter Repository:** https://github.com/atindeRR/SSED-ESE-Set-A

---

## 1. Project Title
**Containerization, Kubernetes Deployment, Prometheus Monitoring, and Grafana Alerting for an Online Bookstore**

## 2. Project Overview
The **Online Bookstore (Campus Bookstore)** is a three-tier full-stack web application that lets students browse a seeded book catalogue, inspect book details, and place persistent demo orders stored in PostgreSQL.

This project implements:
- **Q1 (50 Marks):** Production multi-stage Docker containerization, Kubernetes deployment across `bookstore` namespace (Namespace, ConfigMap, Secret, PVC, PostgreSQL, Backend, Frontend NodePort, resource limits, and health probes), and verified database persistence across Pod restarts.
- **Q2 (50 Marks):** Backend Prometheus instrumentation (`/metrics`), Prometheus scraping of the backend and kubelet cAdvisor container metrics, three verified PromQL queries, a 4-panel **Online Bookstore Monitoring** Grafana dashboard, and a provisioned **Online Bookstore - High HTTP 5xx Error Rate** Grafana alert rule verified through Normal -> Pending -> Firing -> Recovery.

## 3. Technology Stack
- **Frontend:** React 18, Vite 5, Nginx unprivileged (`nginxinc/nginx-unprivileged:1.27-alpine`)
- **Backend:** Node.js 22 (`node:22-alpine`), Express 4, `pg`, `prom-client`
- **Database:** PostgreSQL 16 (`postgres:16-alpine`) with PersistentVolumeClaim (`standard` StorageClass)
- **Containerization & Orchestration:** Docker, Kubernetes / Minikube (`v1.39.0`, Kubernetes `v1.37.0`)
- **Monitoring & Alerting:** Prometheus (`prom/prometheus:v3.2.1`), kubelet cAdvisor, Grafana (`grafana/grafana:11.5.2`)

## 4. Architecture
```text
+-----------------------------------------------------------------------------+
|                              Minikube Cluster                               |
|                                                                             |
|  Namespace: bookstore                                                       |
|  +---------------------------+    /api/, /health     +-------------------+  |
|  | Frontend Service          | --------------------> | Backend Service   |  |
|  | NodePort (80:30085)       |                       | ClusterIP (3000)  |  |
|  | nginx-unprivileged :8080  |                       | Node/Express :3000|  |
|  +---------------------------+                       +---------+---------+  |
|                                                                |            |
|                                                      Service DNS:           |
|                                                      postgres:5432          |
|                                                                v            |
|                                                      +-------------------+  |
|                                                      | Postgres Service  |  |
|                                                      | ClusterIP (5432)  |  |
|                                                      | PVC: postgres-pvc |  |
|                                                      +-------------------+  |
|                                                                             |
|  Namespace: monitoring                                                      |
|  +---------------------------+  backend.bookstore.svc.cluster.local:3000    |
|  | Prometheus Service        | ------------------------------------------>  |
|  | NodePort (9090:30090)     |  + kubelet /metrics/cadvisor via K8s RBAC    |
|  +-------------+-------------+                                              |
|                ^                                                            |
|                | http://prometheus.monitoring.svc.cluster.local:9090        |
|  +-------------+-------------+                                              |
|  | Grafana Service           |  4-Panel Dashboard + 5xx Alert Rule          |
|  | NodePort (3000:30300)     |                                              |
|  +---------------------------+                                              |
+-----------------------------------------------------------------------------+
```

## 5. Repository Structure
```text
.
├── .env.example
├── .gitignore
├── PROJECT_PROGRESS.md
├── README.md
├── backend/
│   ├── .dockerignore
│   ├── Dockerfile
│   ├── package.json
│   ├── package-lock.json
│   └── src/
│       ├── metrics.js
│       └── server.js
├── frontend/
│   ├── .dockerignore
│   ├── Dockerfile
│   ├── index.html
│   ├── nginx.conf
│   ├── package.json
│   ├── package-lock.json
│   ├── vite.config.js
│   └── src/
│       ├── main.jsx
│       └── style.css
├── k8s/
│   ├── namespace.yaml
│   ├── configmap.yaml
│   ├── secret.env.example
│   ├── postgres-pvc.yaml
│   ├── postgres-deployment.yaml
│   ├── postgres-service.yaml
│   ├── backend-deployment.yaml
│   ├── backend-service.yaml
│   ├── frontend-deployment.yaml
│   └── frontend-nodeport.yaml
├── monitoring/
│   ├── prometheus/
│   │   ├── namespace.yaml
│   │   ├── rbac.yaml
│   │   ├── prometheus.yml
│   │   ├── configmap.yaml
│   │   ├── deployment.yaml
│   │   ├── service.yaml
│   │   └── promql-queries.md
│   └── grafana/
│       ├── secret.env.example
│       ├── datasource-configmap.yaml
│       ├── dashboard-provider-configmap.yaml
│       ├── alerting-configmap.yaml
│       ├── deployment.yaml
│       ├── service.yaml
│       └── dashboards/
│           └── online-bookstore-monitoring.json
└── evidence/
    ├── README.md
    ├── q1-verification.md
    ├── metrics-verification.md
    ├── alerting-verification.md
    ├── q2-verification.md
    ├── command-outputs.md
    └── screenshots/
```

## 6. Prerequisites
- Docker Desktop (or Docker Engine)
- Minikube (`v1.39.0` tested in WSL2 Ubuntu 24.04)
- `kubectl` (`v1.36+` / cluster `v1.37.0`)
- Node.js 22+ & npm (for local runs/builds)
- `curl` (for verification)

## 7. Docker Build Commands
Build both images from the repository root:
```bash
docker build -t shreyamittal28/bookstore-backend:v1 ./backend
docker build -t shreyamittal28/bookstore-frontend:v1 ./frontend
```

## 8. Docker Image Names
- **Frontend:** `shreyamittal28/bookstore-frontend:v1` (multi-stage `node:22-alpine` -> `nginxinc/nginx-unprivileged:1.27-alpine`, port `8080`, non-root `USER 101`)
- **Backend:** `shreyamittal28/bookstore-backend:v1` (`node:22-alpine`, production `npm ci --omit=dev`, port `3000`, non-root `USER node`)
- **Database:** `postgres:16-alpine`
- **Prometheus:** `prom/prometheus:v3.2.1`
- **Grafana:** `grafana/grafana:11.5.2`

## 9. Registry Information
- **Docker Hub Account:** `shreyamittal28`
- **Frontend Image (Pushed & Verified):** `docker.io/shreyamittal28/bookstore-frontend:v1` (manifest digest: `sha256:f55200199e57f28604c7dfec66194981dab7c7263a1ba80d3cbaa6c7c40510f3`)
- **Backend Image (Pushed & Verified):** `docker.io/shreyamittal28/bookstore-backend:v1` (index digest: `sha256:f3eaeb2ceb7a8bac7b089ffc0d5fe50bfaf0e3391d1896321343b014cdc03a48`, `linux/amd64` manifest digest: `sha256:a03b86f1fa5f5c0e53f9954cf316e7d1c0aa0036e6493f9ac0047319e8b6c93d`)

Load local images into Minikube:
```bash
minikube image load shreyamittal28/bookstore-backend:v1
minikube image load shreyamittal28/bookstore-frontend:v1
minikube image load postgres:16-alpine
minikube image load prom/prometheus:v3.2.1
minikube image load grafana/grafana:11.5.2
```

## 10. Kubernetes Deployment Steps
```bash
# 1. Start Minikube
minikube start

# 2. Apply Namespace, ConfigMap, Secret, and PVC
kubectl apply -f k8s/namespace.yaml
kubectl apply -f k8s/configmap.yaml
cp k8s/secret.env.example .env.k8s   # Edit .env.k8s with strong credentials (gitignored)
kubectl create secret generic bookstore-db-secret -n bookstore --from-env-file=.env.k8s --dry-run=client -o yaml | kubectl apply -f -
kubectl apply -f k8s/postgres-pvc.yaml

# 3. Deploy PostgreSQL, Backend, and Frontend in dependency order
kubectl apply -f k8s/postgres-deployment.yaml -f k8s/postgres-service.yaml
kubectl rollout status deployment/postgres -n bookstore --timeout=120s

kubectl apply -f k8s/backend-deployment.yaml -f k8s/backend-service.yaml
kubectl rollout status deployment/backend -n bookstore --timeout=120s

kubectl apply -f k8s/frontend-deployment.yaml -f k8s/frontend-nodeport.yaml
kubectl rollout status deployment/frontend -n bookstore --timeout=120s

# 4. Deploy Prometheus (monitoring namespace)
kubectl apply -f monitoring/prometheus/namespace.yaml
kubectl apply -f monitoring/prometheus/rbac.yaml
kubectl apply -f monitoring/prometheus/configmap.yaml
kubectl apply -f monitoring/prometheus/deployment.yaml
kubectl apply -f monitoring/prometheus/service.yaml
kubectl rollout status deployment/prometheus -n monitoring --timeout=120s

# 5. Deploy Grafana (monitoring namespace)
cp monitoring/grafana/secret.env.example .env.grafana   # Edit .env.grafana with strong admin password (gitignored)
kubectl create secret generic grafana-admin-secret -n monitoring --from-env-file=.env.grafana --dry-run=client -o yaml | kubectl apply -f -
kubectl create configmap grafana-dashboard-json -n monitoring --from-file=monitoring/grafana/dashboards/online-bookstore-monitoring.json --dry-run=client -o yaml | kubectl apply -f -
kubectl apply -f monitoring/grafana/datasource-configmap.yaml
kubectl apply -f monitoring/grafana/dashboard-provider-configmap.yaml
kubectl apply -f monitoring/grafana/alerting-configmap.yaml
kubectl apply -f monitoring/grafana/deployment.yaml
kubectl apply -f monitoring/grafana/service.yaml
kubectl rollout status deployment/grafana -n monitoring --timeout=120s
```

## 11. Namespace Details
- `bookstore`: Hosts the Online Bookstore stack (`postgres`, `backend`, `frontend`).
- `monitoring`: Hosts the observability stack (`prometheus`, `grafana`).

## 12. ConfigMap and Secret Setup
- **App ConfigMap (`k8s/configmap.yaml`):** `bookstore-config` provides `DB_HOST=postgres`, `DB_PORT=5432`, `DB_NAME=bookstore`, `POSTGRES_DB=bookstore`, `PORT=3000`, `NODE_ENV=production`.
- **App Secret (`k8s/secret.env.example`):** Template for gitignored `.env.k8s` (`POSTGRES_USER`, `POSTGRES_PASSWORD`), applied as `bookstore-db-secret`.
- **Grafana Secret (`monitoring/grafana/secret.env.example`):** Template for gitignored `.env.grafana` (`GF_SECURITY_ADMIN_USER`, `GF_SECURITY_ADMIN_PASSWORD`), applied as `grafana-admin-secret`.
- Neither `.env.k8s` nor `.env.grafana` is committed to Git (`.gitignore` excludes `.env.*`).

## 13. PVC Details
- **Manifest:** `k8s/postgres-pvc.yaml`
- **Name:** `postgres-pvc` (Namespace: `bookstore`)
- **StorageClass:** `standard` (`k8s.io/minikube-hostpath`)
- **Access Mode:** `ReadWriteOnce`
- **Capacity:** `1Gi`
- **Mount:** `/var/lib/postgresql/data` with `PGDATA=/var/lib/postgresql/data/pgdata`

## 14. Frontend Application URL
- **Kubernetes NodePort Service:** `frontend` (`80:30085/TCP` in `bookstore`)
- **Minikube URL:** `minikube service frontend -n bookstore --url`
- **Port-Forward URL (works reliably with WSL2 + Docker Desktop):**
  ```bash
  kubectl port-forward -n bookstore svc/frontend 18085:80
  # Open http://localhost:18085
  ```

## 15. Backend API Endpoints
Internal Service DNS: `http://backend.bookstore.svc.cluster.local:3000` (also proxied through Frontend Nginx at `/api/`, `/health`, `/metrics`):
- `GET /health` — Verifies Express process and live PostgreSQL `SELECT 1` connectivity (`200` / `503`).
- `GET /api/books` — Returns all books ordered by `id`.
- `GET /api/books/:id` — Returns full details for a book (`400` invalid ID, `404` not found).
- `POST /api/books` — Creates a new book (`title`, `author`, optional `price`, `description`, `category`, `isbn`, `stock`).
- `GET /api/orders` — Returns persisted orders joined with `order_items` and `books`.
- `POST /api/orders` — Transactional order creation (`{"bookIds":[1,2]}`) persisted to `orders` and `order_items`.
- `GET /api/debug/error` — Controlled `500` endpoint used for Prometheus/Grafana alerting verification.
- `GET /metrics` — Prometheus exposition metrics (`prom-client`).

## 16. Prometheus Access Instructions
- **NodePort:** `9090:30090/TCP` in `monitoring`
- **Port-Forward:**
  ```bash
  kubectl port-forward -n monitoring svc/prometheus 19090:9090
  # Open http://localhost:19090
  ```

## 17. Prometheus Target Verification
Open `http://localhost:19090/targets` (or query `/api/v1/targets`) and verify all 3 targets show **`UP`**:
1. `bookstore-backend` — `http://backend.bookstore.svc.cluster.local:3000/metrics`
2. `kubernetes-cadvisor` — `https://kubernetes.default.svc:443/api/v1/nodes/minikube/proxy/metrics/cadvisor`
3. `prometheus` — `http://localhost:9090/metrics`

## 18. PromQL Queries and Explanations
Full documentation and recorded JSON results are in [`monitoring/prometheus/promql-queries.md`](monitoring/prometheus/promql-queries.md):

1. **HTTP Request Rate**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   Computes aggregate requests/second across all HTTP methods, routes, and status codes over a 5-minute rate window.

2. **HTTP Requests by Status Code**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   Groups cumulative request totals by `status_code` (`200`, `400`, `404`, `500`, etc.) for traffic and error breakdown.

3. **Container CPU Usage in `bookstore` Namespace**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   Aggregates CPU cores/sec consumed by all workload containers (`backend`, `frontend`, `postgres`) in `bookstore`, excluding Pod cgroups and `POD` pause containers.

## 19. Grafana Access Instructions
- **NodePort:** `3000:30300/TCP` in `monitoring`
- **Port-Forward:**
  ```bash
  kubectl port-forward -n monitoring svc/grafana 13001:3000
  # Open http://localhost:13001
  ```
- **Login:** Use credentials configured in `.env.grafana` (`grafana-admin-secret`).
- **Provisioned Data Source:** `Prometheus` (`uid: prometheus`, `http://prometheus.monitoring.svc.cluster.local:9090`).

## 20. Dashboard Panel Descriptions
Dashboard title: **`Online Bookstore Monitoring`** (JSON export: [`monitoring/grafana/dashboards/online-bookstore-monitoring.json`](monitoring/grafana/dashboards/online-bookstore-monitoring.json)):
1. **HTTP Request Rate** (`timeseries`): `sum(rate(http_requests_total[5m]))` — Tracks requests/sec over time.
2. **HTTP Requests by Status Code** (`timeseries`): `sum by (status_code) (http_requests_total)` — Displays cumulative request counts per HTTP status code.
3. **Backend CPU Usage** (`timeseries`): `sum by (container) (rate(container_cpu_usage_seconds_total{namespace="bookstore", container="backend"}[5m]))` — Monitors backend container CPU cores/sec.
4. **Backend Pod Availability / Readiness** (`stat`): `up{job="bookstore-backend"}` — Monitors backend availability/readiness via Prometheus scrape health (`1` = `UP / READY`, `0` = `DOWN`; used because `kube-state-metrics` is not installed).

## 21. Alert Rule Details
Provisioned in [`monitoring/grafana/alerting-configmap.yaml`](monitoring/grafana/alerting-configmap.yaml):
- **Rule Name:** `Online Bookstore - High HTTP 5xx Error Rate`
- **Folder / Group:** `Online Bookstore` / `Online Bookstore Alerts`
- **Evaluation Interval:** `30s`
- **Pending Period (`for`):** `2m`
- **Condition (`C`):** `$A > 5 && $B > 0.05`
  - `A`: `((sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100`
  - `B`: `sum(rate(http_requests_total[5m])) or vector(0)`
- **No-Traffic & Error Handling:** `or vector(0)` prevents empty `NoData` when zero 5xx requests exist; `$B > 0.05` enforces minimum traffic before alerting; `noDataState: OK` prevents false alerts on missing data; `execErrState: Error`.

## 22. Alert Testing Procedure
```bash
# Port-forward backend locally
kubectl port-forward -n bookstore svc/backend 13002:3000

# 1. Trigger controlled 500 spike (> 5% of total traffic)
for i in $(seq 1 60); do curl -s -o /dev/null http://127.0.0.1:13002/api/debug/error; done

# 2. Keep light 500s across 2m pending window so Grafana transitions Pending -> Firing
for round in 1 2 3 4 5; do
  for j in $(seq 1 5); do curl -s -o /dev/null http://127.0.0.1:13002/api/debug/error; done
  sleep 25
done

# 3. Stop 500s and send normal 200 traffic to recover back to Normal (inactive)
for round in 1 2 3 4 5; do
  for j in $(seq 1 250); do curl -s -o /dev/null http://127.0.0.1:13002/api/books; done
  sleep 16
done
```
Verified transitions are documented in [`evidence/alerting-verification.md`](evidence/alerting-verification.md).

## 23. Troubleshooting
- **Pod stuck in `ImagePullBackOff`:** Load local images into Minikube (`minikube image load shreyamittal28/bookstore-backend:v1`) when `imagePullPolicy: IfNotPresent` is set.
- **NodePort unreachable directly via `minikube ip` on Windows/WSL2 Docker driver:** Use `kubectl port-forward` or `minikube service <svc> -n <ns> --url`.
- **`container_cpu_usage_seconds_total` missing in Prometheus:** Verify `monitoring/prometheus/rbac.yaml` is applied and `kubernetes-cadvisor` target shows `UP` under Status -> Targets.
- **Backend crashes on DB restart:** Ensure `pool.on('error', ...)` is present in `backend/src/server.js`.

## 24. Cleanup Instructions
```bash
kubectl delete namespace bookstore
kubectl delete namespace monitoring
kubectl delete clusterrolebinding prometheus-bookstore
kubectl delete clusterrole prometheus-bookstore
```

## 25. Complete Verification Procedure
```bash
# Check Pods, Services, PVCs, and Endpoints
kubectl get pods,deployments,svc,pvc,endpoints -n bookstore
kubectl get pods,deployments,svc,endpoints -n monitoring

# Test application via frontend port-forward
kubectl port-forward -n bookstore svc/frontend 18085:80 &
curl -s http://127.0.0.1:18085/health
curl -s http://127.0.0.1:18085/api/books
curl -s -X POST http://127.0.0.1:18085/api/orders -H "Content-Type: application/json" -d '{"bookIds":[1]}'
curl -s http://127.0.0.1:18085/api/orders

# Verify persistence across Postgres Pod restart
kubectl delete pod -n bookstore -l app=postgres
kubectl rollout status deployment/postgres -n bookstore --timeout=120s
curl -s http://127.0.0.1:18085/api/orders

# Verify Prometheus targets & metrics
kubectl exec -n monitoring deployment/prometheus -- promtool check config /etc/prometheus/prometheus.yml
kubectl port-forward -n monitoring svc/prometheus 19090:9090 &
curl -s http://127.0.0.1:19090/api/v1/targets
```

# Online Bookstore — Containerization, Kubernetes Deployment, Prometheus Monitoring & Grafana Alerting

> **Implementation & Verification Report:** See [`EXAM_IMPLEMENTATION_REPORT.md`](./EXAM_IMPLEMENTATION_REPORT.md).

---

## 1. Project Overview

This repository contains the complete Q1 and Q2 implementation for the **Online Bookstore** full-stack application (`React + Vite` frontend served via `Nginx`, `Node.js / Express` REST API backend, and `PostgreSQL 16` database), deployed on **Kubernetes (Minikube)** with full **Prometheus** metrics collection, a provisioned **Grafana** monitoring dashboard (**Online Bookstore Monitoring**), and a **Grafana-managed HTTP 5xx alert rule**.

---

## 2. Architecture

```text
User / Browser (Windows Host)
  │
  ├─► http://localhost:8081  ──(port-forward)──► svc/frontend (NodePort 30080) [namespace: bookstore]
  │                                                  └─ Nginx (:80)
  │                                                      ├─ /         ─► Static React SPA
  │                                                      ├─ /api/*    ─► http://backend:3000/api/*
  │                                                      ├─ /health   ─► http://backend:3000/health
  │                                                      └─ /metrics  ─► http://backend:3000/metrics
  │                                                                        └─ svc/backend (ClusterIP :3000)
  │                                                                             └─ Express API (Node 20 Alpine)
  │                                                                                  └─ svc/postgres (ClusterIP :5432)
  │                                                                                       └─ PostgreSQL 16 + postgres-pvc (1Gi RWO)
  │
  ├─► http://localhost:9090  ──(port-forward)──► svc/prometheus (NodePort 30090) [namespace: monitoring]
  │                                                  ├─ Scrapes backend.bookstore.svc.cluster.local:3000/metrics
  │                                                  └─ Scrapes Kubernetes kubelet cAdvisor (/api/v1/nodes/<node>/proxy/metrics/cadvisor)
  │
  └─► http://localhost:3000  ──(port-forward)──► svc/grafana (NodePort 30030) [namespace: monitoring]
                                                     ├─ Datasource: Prometheus (http://prometheus.monitoring.svc.cluster.local:9090)
                                                     ├─ Dashboard: "Online Bookstore Monitoring"
                                                     └─ Alert Rule: "High HTTP 5xx Error Rate (>5% for 2m)"
```

---

## 3. Docker Hub Images & Links

| Component | Image Name & Tags | Docker Hub Link | Base / Notes |
| :--- | :--- | :--- | :--- |
| **Backend API** | `techshashank7/bookstore-backend:1.0.1`, `1.0.0`, `latest` | https://hub.docker.com/r/techshashank7/bookstore-backend | `node:20-alpine`, non-root `appuser`, `npm ci --omit=dev`, `prom-client` metrics |
| **Frontend UI** | `techshashank7/bookstore-frontend:1.0.0`, `latest` | https://hub.docker.com/r/techshashank7/bookstore-frontend | Multi-stage `node:20-alpine` Vite build → `nginx:alpine` reverse proxy |

Published digests (verified via Docker Hub v2 API):
- `techshashank7/bookstore-backend:1.0.1` (`latest`): `sha256:0b78b1a714a8d817bf2de44f7c1864dd6a7326349dada39fe41dcfd499fc7d97`
- `techshashank7/bookstore-frontend:1.0.0` (`latest`): `sha256:9173d384de7fc7fb34bcd748e8c7aed88b4dd0b1cc46d4496b884a1c0baefc20`

---

## 4. Source Code & Containerization Changes

- **`frontend/src/main.jsx` & `frontend/vite.config.js`**: Switched default API calls from `http://localhost:3000` to relative paths (`import.meta.env.VITE_API_URL ?? ''`) so production requests route through Nginx's `/api/` reverse proxy, while keeping Vite dev proxy compatibility for local development. Added `#order-status` confirmation banner alongside the alert dialog.
- **`frontend/nginx.conf`**: Added `/healthz` endpoint for Kubernetes probes and reverse proxy rules for `/api/`, `/health`, and `/metrics` targeting `http://backend:3000`.
- **`backend/src/server.js`**: Added startup `initDbWithRetry()` loop and `pool.on('error', ...)` handler so the backend tolerates PostgreSQL startup delay and Pod recreation without crashing. Added `/health` database connectivity check (`SELECT 1`) and an env-gated demo fault endpoint (`ENABLE_DEMO_ERROR === 'true'`, disabled by default).
- **`backend/Dockerfile`, `frontend/Dockerfile`, `.dockerignore`, `package-lock.json`**: Generated npm lockfiles for reproducible `npm ci` installs and added optimized Alpine Dockerfiles.

---

## 5. Reproduction Instructions

### 5.1 Build & Push Docker Images (Optional — Already Published)

```bash
docker build -t techshashank7/bookstore-backend:1.0.1 -t techshashank7/bookstore-backend:latest ./backend
docker build -t techshashank7/bookstore-frontend:1.0.0 -t techshashank7/bookstore-frontend:latest ./frontend
docker push techshashank7/bookstore-backend:1.0.1
docker push techshashank7/bookstore-backend:latest
docker push techshashank7/bookstore-frontend:1.0.0
docker push techshashank7/bookstore-frontend:latest
```

### 5.2 Start Minikube & Deploy Application (Q1)

```bash
minikube start --driver=docker --cpus=2 --memory=2200

kubectl apply -f k8s/00-namespace.yaml
kubectl apply -f k8s/01-configmap.yaml
kubectl apply -f k8s/02-secret.yaml
kubectl apply -f k8s/03-database-pvc.yaml
kubectl apply -f k8s/04-database.yaml
kubectl apply -f k8s/05-backend.yaml
kubectl apply -f k8s/06-frontend.yaml

kubectl wait --for=condition=Ready pod --all -n bookstore --timeout=180s
```

### 5.3 ConfigMap & Secret Setup

- **ConfigMap (`k8s/01-configmap.yaml`)**: Stores non-sensitive settings (`PORT: "3000"`, `POSTGRES_HOST: "postgres"`, `POSTGRES_PORT: "5432"`, `POSTGRES_DB: "bookstore"`, `ENABLE_DEMO_ERROR: "false"`).
- **Secret (`k8s/02-secret.yaml`)**: Stores disposable examination-only credentials (`POSTGRES_USER: bookstore`, `POSTGRES_PASSWORD: bookstore-exam-pass`). To generate via CLI instead of the manifest:
  ```bash
  kubectl create secret generic bookstore-secret -n bookstore \
    --from-literal=POSTGRES_USER=bookstore \
    --from-literal=POSTGRES_PASSWORD=bookstore-exam-pass
  ```
- **Connection String Construction**: `k8s/05-backend.yaml` constructs `DATABASE_URL` dynamically using Kubernetes Service DNS:
  `postgresql://$(POSTGRES_USER):$(POSTGRES_PASSWORD)@$(POSTGRES_HOST):$(POSTGRES_PORT)/$(POSTGRES_DB)`

### 5.4 PostgreSQL Persistence

- `k8s/03-database-pvc.yaml` creates `postgres-pvc` (`ReadWriteOnce`, `1Gi`, StorageClass `standard`), mounted at `/var/lib/postgresql/data` with `PGDATA=/var/lib/postgresql/data/pgdata` and `Recreate` deployment strategy.
- Verified by adding a third book (`"Kubernetes Patterns"`), deleting the `postgres` Pod, waiting for automatic replacement, and confirming all 3 books remained intact via `GET /api/books`.

### 5.5 Deploy Prometheus & Grafana Monitoring Stack (Q2)

```bash
kubectl apply -f k8s/monitoring/00-namespace.yaml
kubectl apply -f k8s/monitoring/01-prometheus-rbac.yaml
kubectl apply -f k8s/monitoring/02-prometheus.yaml
kubectl apply -f k8s/monitoring/03a-grafana-configmaps.yaml
kubectl apply -f k8s/monitoring/03-grafana.yaml

kubectl wait --for=condition=Ready pod -l app=prometheus -n monitoring --timeout=180s
kubectl wait --for=condition=Ready pod -l app=grafana -n monitoring --timeout=240s
```

---

## 6. Local Access URLs & Port-Forwarding Instructions

> [!NOTE]
> The URLs below are **local `kubectl port-forward` endpoints** bound to `localhost` on the host machine for demonstration and evaluation; they are not publicly accessible over the internet. Port `8081` is used for the bookstore frontend because Windows `OracleXETNSListener` occupies host port `8080`.

| Service | Local Access URL (Port-Forward) | Cluster NodePort | Port-Forward Command |
| :--- | :--- | :--- | :--- |
| **Online Bookstore Frontend** | http://localhost:8081 | `30080` | `kubectl port-forward -n bookstore svc/frontend 8081:80 --address 0.0.0.0` |
| **Backend `/metrics` (via Proxy)** | http://localhost:8081/metrics | `30080` | *(served via frontend Nginx reverse proxy)* |
| **Prometheus UI** | http://localhost:9090 | `30090` | `kubectl port-forward -n monitoring svc/prometheus 9090:9090 --address 0.0.0.0` |
| **Grafana UI** | http://localhost:3000 | `30030` | `kubectl port-forward -n monitoring svc/grafana 3000:3000 --address 0.0.0.0` |

- **Grafana Credentials**: Username `admin` / Password `bookstore-exam`
- **Grafana Dashboard**: **Online Bookstore Monitoring** (`/d/online-bookstore-monitoring/online-bookstore-monitoring`)

---

## 7. Mandatory PromQL Queries & Explanations

1. **HTTP Request Rate**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   Calculates the total per-second rate of HTTP requests handled by the bookstore backend across all routes, methods, and status codes, averaged over a 5-minute sliding window.

2. **HTTP Requests Grouped by Status Code**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   Aggregates the cumulative `http_requests_total` counter grouped by `status_code` (`200`, `201`, `400`, `404`, `503`, etc.) to show overall response distribution.

3. **CPU Usage for Containers in the `bookstore` Namespace**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   Computes the combined CPU core utilization (CPU seconds consumed per second over 5 minutes) across all application containers (`backend`, `frontend`, `postgres`) in the `bookstore` namespace, excluding empty container labels and Kubernetes pause (`POD`) containers.

---

## 8. Grafana Dashboard & Alert Rule Reproduction

### Dashboard (`grafana/dashboards/online-bookstore-monitoring.json`)
Automatically provisioned under title **`Online Bookstore Monitoring`** with 4 panels:
1. **HTTP Request Rate Over Time** (`timeseries`, `reqps`): `sum(rate(http_requests_total[5m]))` and per-route `sum by (route) (rate(http_requests_total[5m]))`.
2. **HTTP Requests Grouped by Status Code** (`timeseries` bars, `short`): `sum by (status_code) (http_requests_total)`.
3. **Backend CPU Usage (bookstore/backend)** (`timeseries`, `cores`): `sum by (pod, container) (rate(container_cpu_usage_seconds_total{namespace="bookstore", container="backend"}[5m]))`.
4. **Backend Scrape Availability (Prometheus up)** (`stat`, `UP`/`DOWN`): `up{job="bookstore-backend"}` (measures Prometheus target reachability; `kube-state-metrics` is not deployed).

### Grafana-Managed Alert Rule (`grafana/provisioning/alerting/bookstore-alerts.yaml`)
- **Rule Name**: `High HTTP 5xx Error Rate (>5% for 2m)` (UID: `bookstore-high-5xx-rate`)
- **Folder / Group**: `Bookstore Alerts` / `Bookstore HTTP Error Alerts`
- **Evaluation Interval**: `10s` | **Pending Period (`for`)**: `2m`
- **NoData / ExecErr State**: `OK` / `Error`
- **Query A (5xx error percentage)**:
  ```promql
  ((sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100
  ```
- **Query B (Minimum-traffic guard)**:
  ```promql
  sum(rate(http_requests_total[5m])) or vector(0)
  ```
- **Condition C (Math)**: `$A > 5 && $B > 0.05` (requires both >5% error rate AND total traffic >0.05 req/s to prevent false positives during zero or negligible traffic).

### Controlled Alert Demonstration
Temporarily enable the gated demo endpoint, drive traffic (~33% HTTP 500s at ~6 req/s) for >2 minutes, observe `inactive -> pending -> firing`, then disable the demo endpoint:
```bash
kubectl set env deployment/backend -n bookstore ENABLE_DEMO_ERROR=true
kubectl rollout status deployment/backend -n bookstore
# Send ~33% 500s + 200s for >2 minutes until state transitions to firing, then revert:
kubectl set env deployment/backend -n bookstore ENABLE_DEMO_ERROR-
kubectl replace -f k8s/05-backend.yaml
```

---

## 9. Verification Results & Evidence

All genuine screenshots and command/API outputs are stored in [`screenshots/`](./screenshots) and [`evidence/`](./evidence):

- **Q1 Verification**:
  - `3/3` Pods (`backend`, `frontend`, `postgres`) Running & Ready (`0` restarts)
  - Services (`backend` ClusterIP `:3000`, `postgres` ClusterIP `:5432`, `frontend` NodePort `30080`) with active Endpoints
  - `postgres-pvc` `Bound` (`1Gi`) and data persisted across Pod recreation
  - Frontend loaded 3 books in browser and placed demo order (`ORD-1797568638719`)
- **Q2 Verification**:
  - Prometheus targets `bookstore-backend`, `kubernetes-cadvisor`, and `prometheus` all `UP`
  - All 3 mandatory PromQL queries returned real collected data
  - Grafana dashboard **Online Bookstore Monitoring** rendered all 4 panels with live metrics
  - Alert rule transitioned `inactive` → `pending` (`t+41s`) → `firing` (`t+163s`) → `inactive` (recovered after reverting `ENABLE_DEMO_ERROR`)

---

## 10. Known Limitations

1. Access URLs (`localhost:8081`, `localhost:9090`, `localhost:3000`) use `kubectl port-forward` for local browser access on Windows; Minikube NodePorts (`30080`, `30090`, `30030`) are cluster-internal on the Docker network.
2. `kube-state-metrics` was omitted to stay within Minikube's `2200 MiB` memory envelope; Panel 4 accurately uses `up{job="bookstore-backend"}` for scrape availability rather than Kubernetes Pod `readinessCondition`.
3. Prometheus and Grafana use `emptyDir` storage for lightweight exam deployment (`postgres-pvc` provides full persistence for application data).

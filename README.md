# Online Bookstore — Kubernetes Deployment & Observability (SSED AI316B, Set A)

- **Student Name:** AMRENDRA SINGH
- **Roll Number:** 202401100300035
- **Fork Repository:** https://github.com/Amrendra21/SSED-ESE-Set-A

---

## 1. Project Overview

This project containerizes and deploys a 3-tier **Online Bookstore** fullstack application on Kubernetes (Minikube) and sets up end-to-end observability with Prometheus (`kube-prometheus-stack`), Grafana dashboards, and Grafana Unified Alerting.

- **Frontend:** React 18 + Vite 5 SPA served by Nginx (`80`), proxying `/api/`, `/health`, and `/metrics` to the backend Kubernetes Service (`backend:3000`).
- **Backend:** Node.js 20 (Express) REST API (`3000`) exposing `/api/books`, `/api/orders`, `/health`, `/metrics` (`prom-client`), and a **demo-only** `GET /api/debug/error` endpoint for controlled 5xx alert testing.
- **Database:** PostgreSQL 16 (`5432`) backed by a `PersistentVolumeClaim` (`postgres-pvc`, `1Gi`) using `PGDATA` + `subPath: pgdata` to avoid `lost+found` initialization conflicts.

---

## 2. Architecture

```text
Browser / curl
   │
   ▼  (Ingress bookstore.local | NodePort :30088 | port-forward :8080)
┌───────────────────────────────────────────┐
│  frontend (Nginx + React SPA)             │  Namespace: bookstore
│  /api/* ──► http://backend:3000/api/*     │
└───────────────────┬───────────────────────┘
                    │ ClusterIP (backend.bookstore.svc.cluster.local:3000)
                    ▼
┌───────────────────────────────────────────┐
│  backend (Node.js / Express + prom-client)│  ◄── Scraped every 15s by Prometheus
│  wait-for-postgres initContainer + retry  │      via ServiceMonitor (port: http)
└───────────────────┬───────────────────────┘
                    │ ClusterIP (postgres.bookstore.svc.cluster.local:5432)
                    ▼
┌───────────────────────────────────────────┐
│  postgres (PostgreSQL 16 + PVC 1Gi)       │
└───────────────────────────────────────────┘

Namespace: monitoring (kube-prometheus-stack via Helm)
  Prometheus ──► scrapes bookstore/backend:3000/metrics + kube-state-metrics + cAdvisor
  Grafana    ──► "Online Bookstore Monitoring" dashboard + "Bookstore High 5xx Error Rate" alert
```

---

## 3. Container Images & Docker Hub Links

| Component | Tag | Docker Hub Link | Notes |
|---|---|---|---|
| Frontend | `amrendra21/bookstore-frontend:v1` | https://hub.docker.com/r/amrendra21/bookstore-frontend | Multi-stage `node:20-alpine` build -> `nginx:1.27-alpine` SPA + `/api` reverse proxy |
| Backend (Q1) | `amrendra21/bookstore-backend:v1` | https://hub.docker.com/r/amrendra21/bookstore-backend | Optimized `node:20-alpine`, `npm ci --omit=dev`, non-root `node` user, env-based DB config + retry |
| Backend (Q2) | `amrendra21/bookstore-backend:v2` | https://hub.docker.com/r/amrendra21/bookstore-backend | Adds demo-only `GET /api/debug/error` for controlled 5xx alert testing |

---

## 4. Prerequisites

- Docker Desktop (`docker login` authenticated)
- `minikube` (`v1.39.0`)
- `kubectl` (`v1.37.4`)
- `helm` (`v3.22.2`)
- `gh` CLI (for submitting the Pull Request)

---

## 5. Step-by-Step Setup & Reproduction Commands

### Step 0: Start Minikube & Enable Addons
```bash
minikube start --driver=docker
minikube addons enable ingress
minikube addons enable metrics-server
```

### Q1: Build, Push, and Deploy the Online Bookstore

1. **Build and push images (v1):**
   ```bash
   docker build -t amrendra21/bookstore-backend:v1 ./backend
   docker build -t amrendra21/bookstore-frontend:v1 ./frontend
   docker push amrendra21/bookstore-backend:v1
   docker push amrendra21/bookstore-frontend:v1
   ```
   *(If Minikube hits Docker Hub anonymous pull rate limits, load local images directly: `minikube image load amrendra21/bookstore-backend:v1` and `minikube image load amrendra21/bookstore-frontend:v1`.)*

2. **Apply Kubernetes manifests:**
   > **Security Note:** [k8s/02-secret.yaml](k8s/02-secret.yaml) uses `stringData` with **demo-only** PostgreSQL credentials (`bookstore` / `change-me-demo`) for local academic evaluation. Do not use these credentials in production.
   ```bash
   kubectl apply -f k8s/
   kubectl rollout status deployment/postgres -n bookstore
   kubectl rollout status deployment/backend -n bookstore
   kubectl rollout status deployment/frontend -n bookstore
   ```

3. **Verify Q1 resources & API endpoints:**
   ```bash
   kubectl get pods,svc,pvc,ingress,hpa -n bookstore
   kubectl port-forward -n bookstore svc/frontend 8080:80
   # In another terminal:
   curl -s http://127.0.0.1:8080/health
   curl -s http://127.0.0.1:8080/api/books
   curl -s -X POST -H "Content-Type: application/json" -d '{"bookIds":[1]}' http://127.0.0.1:8080/api/orders
   ```

### Application URL & Access Options

- **Port-forward (recommended on Docker Desktop / Windows):**
  ```bash
  kubectl port-forward -n bookstore svc/frontend 8080:80
  ```
  Open: `http://localhost:8080`
- **Ingress (`bookstore.local`):**
  1. Run `minikube tunnel` in an elevated terminal (or port-forward the Ingress controller: `kubectl port-forward -n ingress-nginx svc/ingress-nginx-controller 8081:80`).
  2. Add `127.0.0.1 bookstore.local` to `/etc/hosts` (Linux/WSL) or `C:\Windows\System32\drivers\etc\hosts` (Windows).
  3. Open `http://bookstore.local` (or `curl -H "Host: bookstore.local" http://127.0.0.1:8081/`).
- **NodePort fallback (`frontend-nodeport` on port `30088`):**
  ```bash
  minikube service frontend-nodeport -n bookstore --url
  ```

---

### Q2: Monitoring, Dashboard, and Alerting

1. **Build and deploy backend `v2` (with demo-only `/api/debug/error`):**
   ```bash
   docker build -t amrendra21/bookstore-backend:v2 ./backend
   docker push amrendra21/bookstore-backend:v2
   kubectl apply -f k8s/05-backend.yaml
   kubectl rollout status deployment/backend -n bookstore
   ```

2. **Install `kube-prometheus-stack` via Helm into `monitoring` namespace:**
   ```bash
   helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
   helm repo update
   helm upgrade --install monitoring prometheus-community/kube-prometheus-stack \
     --namespace monitoring --create-namespace \
     -f monitoring/values-kube-prometheus-stack.yaml --wait
   ```

3. **Apply the `ServiceMonitor`:**
   ```bash
   kubectl apply -f monitoring/servicemonitor.yaml
   kubectl get servicemonitor -n monitoring
   ```

4. **Generate mixed traffic (200/201/404/500):**
   ```bash
   kubectl port-forward -n bookstore svc/frontend 18080:80 &
   ./scripts/generate-traffic.sh http://127.0.0.1:18080 20 mixed
   ```

---

## 6. Grafana & Prometheus Access URLs and Credentials

- **Prometheus UI:**
  ```bash
  kubectl port-forward -n monitoring svc/monitoring-kube-prometheus-prometheus 9090:9090
  ```
  - URL: `http://localhost:9090`
  - Targets page: `http://localhost:9090/targets` (verify `serviceMonitor/monitoring/bookstore-backend/0` is **UP**)
  - API check: `curl -s http://localhost:9090/api/v1/targets`

- **Grafana UI:**
  ```bash
  kubectl port-forward -n monitoring svc/monitoring-grafana 3001:80
  ```
  - URL: `http://localhost:3001`
  - Dashboard URL: `http://localhost:3001/d/online-bookstore-monitoring/online-bookstore-monitoring`
  - Username: `admin`
  - Retrieve Password from Kubernetes Secret:
    ```bash
    kubectl get secret -n monitoring monitoring-grafana -o jsonpath="{.data.admin-password}" | base64 -d ; echo
    ```
  - Dashboard JSON export: [monitoring/grafana-dashboard.json](monitoring/grafana-dashboard.json)
  - Alert rule JSON export: [monitoring/alert-rule.json](monitoring/alert-rule.json)

---

## 7. PromQL Queries & Explanations

1. **HTTP Request Rate**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   Computes the aggregate per-second rate of all HTTP requests handled by the backend across every route, method, and status code over a 5-minute sliding window. Because `http_requests_total` is a monotonically increasing counter, `rate()` automatically handles pod restarts/counter resets and converts cumulative counts into requests/second.

2. **HTTP Requests Grouped by Status Code**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   Aggregates the cumulative total number of HTTP requests grouped by `status_code` (`200`, `201`, `404`, `500`, etc.) while dropping high-cardinality labels like `instance` and `pod`. This lets operators quickly see the distribution of successful responses versus client (`4xx`) and server (`5xx`) errors.

3. **Container CPU Usage in the `bookstore` Namespace**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   Calculates the total CPU time consumed per second (in CPU cores) across all active application containers in the `bookstore` namespace over a 5-minute window. Filtering `container!=""` and `container!="POD"` excludes cgroup root slices and pause/sandbox containers so only real workload CPU usage is measured.

---

## 8. Alert Rule: `Bookstore High 5xx Error Rate`

### How It Works & False-Alert Prevention
The Grafana alert rule (exported in [monitoring/alert-rule.json](monitoring/alert-rule.json)) evaluates every **1 minute (`1m`)** with a **2-minute (`2m`)** pending period before firing:

- **Query A (5xx Error Percentage):**
  ```promql
  (sum(rate(http_requests_total{status_code=~"5.."}[2m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[2m])), 0.001) * 100
  ```
- **Query B (Total Request Rate):**
  ```promql
  sum(rate(http_requests_total[2m]))
  ```
- **Condition C (Math Expression):**
  ```text
  $A > 5 && $B > 0.05
  ```

**Why `clamp_min` and the minimum-traffic guard prevent false alerts:**
1. When there is zero traffic, `sum(rate(http_requests_total[2m]))` evaluates to `0`, which would cause division-by-zero (`NaN`) or extreme ratio spikes from a single stray scrape; `clamp_min(..., 0.001)` guarantees a safe positive denominator at all times.
2. Requiring `$B > 0.05` (more than 0.05 req/s, i.e., >3 requests/minute) ensures that idle periods or a single isolated 500 error during near-zero traffic do not page operators—the alert only fires when genuine traffic experiences >5% 5xx failures sustained for 2 minutes.

### How to Trigger and Observe Recovery (Demo-Only Endpoint)
> `GET /api/debug/error` is a **demo-only** endpoint returning HTTP `500` for controlled alerting tests.

1. **Trigger sustained 5xx traffic (`Normal` -> `Pending` -> `Firing`):**
   ```bash
   ./scripts/generate-traffic.sh http://127.0.0.1:18080 180 error-burst
   ```
   After ~1 minute the rule transitions to `Pending`, and after 2 consecutive minutes above 5% it transitions to `Firing`.
2. **Stop 5xx traffic and send healthy traffic (`Firing` -> `Normal`):**
   Stop the `error-burst` loop (or run mixed/healthy requests to `/health` and `/api/books`). Once the 2-minute rate window drops below 5%, the alert resolves back to `Normal` (`inactive`).

---

## 9. Verification & Marking Scheme Checklist

### Q1 (50 Marks)
- [x] Multi-stage frontend Dockerfile ([frontend/Dockerfile](frontend/Dockerfile)) + Nginx `/api` proxy ([frontend/nginx.conf](frontend/nginx.conf))
- [x] Optimized backend Dockerfile ([backend/Dockerfile](backend/Dockerfile)) with `node:20-alpine`, `npm ci --omit=dev`, non-root `node` user, and `.dockerignore`
- [x] Environment-driven PostgreSQL config + table creation/seeding + startup retry logic ([backend/src/server.js](backend/src/server.js))
- [x] Built and pushed `v1` images (`amrendra21/bookstore-frontend:v1`, `amrendra21/bookstore-backend:v1`)
- [x] Kubernetes manifests in [k8s/](k8s/): Namespace, ConfigMap, Secret, PVC (`subPath` + `PGDATA`), Deployments, ClusterIP + NodePort Services, Ingress (`bookstore.local`), resource requests/limits, liveness & readiness probes on `/health`, `wait-for-postgres` initContainer
- [x] Verified pods, services, PVC, Ingress ([evidence/q1/k8s-resources.txt](evidence/q1/k8s-resources.txt)) and `/api/books` + `POST /api/orders` ([evidence/q1/api-verify.txt](evidence/q1/api-verify.txt))

### Q2 (50 Marks)
- [x] Verified `/metrics` (`prom-client` default metrics + `http_requests_total` with `method`, `route`, `status_code`) ([evidence/q2/backend-metrics-sample.txt](evidence/q2/backend-metrics-sample.txt))
- [x] Added demo-only `GET /api/debug/error`, built & pushed `amrendra21/bookstore-backend:v2`, rolled out Deployment ([evidence/q2/debug-error-sample.txt](evidence/q2/debug-error-sample.txt))
- [x] Installed `kube-prometheus-stack` in `monitoring` namespace ([monitoring/values-kube-prometheus-stack.yaml](monitoring/values-kube-prometheus-stack.yaml)) and applied `ServiceMonitor` ([monitoring/servicemonitor.yaml](monitoring/servicemonitor.yaml))
- [x] Verified `bookstore-backend` target `UP` in Prometheus ([evidence/q2/prometheus-targets.json](evidence/q2/prometheus-targets.json))
- [x] Generated mixed traffic ([scripts/generate-traffic.sh](scripts/generate-traffic.sh)) and recorded all 3 PromQL query outputs ([evidence/q2/promql-queries.txt](evidence/q2/promql-queries.txt))
- [x] Provisioned **Online Bookstore Monitoring** Grafana dashboard with 4 panels & exported JSON ([monitoring/grafana-dashboard.json](monitoring/grafana-dashboard.json))
- [x] Provisioned **Bookstore High 5xx Error Rate** alert rule ([monitoring/alert-rule.json](monitoring/alert-rule.json)) and verified `Normal -> Pending -> Firing -> Resolved` ([evidence/q2/alert-state-normal.json](evidence/q2/alert-state-normal.json), [evidence/q2/alert-state-pending.json](evidence/q2/alert-state-pending.json), [evidence/q2/alert-state-firing.json](evidence/q2/alert-state-firing.json), [evidence/q2/alert-state-resolved.json](evidence/q2/alert-state-resolved.json))
- [x] Captured headless browser screenshots in [evidence/screenshots/](evidence/screenshots/) and documented manual screenshot checklist in [evidence/SCREENSHOTS_TODO.md](evidence/SCREENSHOTS_TODO.md)

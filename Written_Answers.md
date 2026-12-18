# SSED (AI316B) Set A — Written Answers & Verification Evidence

## Q1: Containerization and Kubernetes Deployment of the Online Bookstore

### 1. Container Images & Registry
- **Backend Image:** `srashtiiii/bookstore-backend:1.0.0` (Docker Hub: `https://hub.docker.com/r/srashtiiii/bookstore-backend`)
  - Built using `node:20-alpine`, production-only dependencies (`npm install --omit=dev`), and non-root `node` user.
  - Receives PostgreSQL connection string via `DATABASE_URL` environment variable constructed from Kubernetes ConfigMap and Secret.
- **Frontend Image:** `srashtiiii/bookstore-frontend:1.0.0` (Docker Hub: `https://hub.docker.com/r/srashtiiii/bookstore-frontend`)
  - Multi-stage build: `node:20-alpine` builder compiles the React + Vite bundle (`VITE_API_URL=""` so `/api/*` calls use the same-origin Nginx reverse proxy), then `nginx:1.27-alpine` serves static assets and proxies `/api/`, `/health`, and `/metrics` to `http://backend:3000`.

### 2. Kubernetes Architecture (`bookstore` namespace)
- **Namespace (`k8s/00-namespace.yaml`):** Isolates all application resources inside `bookstore`.
- **ConfigMap (`k8s/01-configmap.yaml`):** Stores non-sensitive configuration (`POSTGRES_DB=bookstore`, `DB_HOST=db.bookstore.svc.cluster.local`, `DB_PORT=5432`, `PORT=3000`).
- **Secret (`k8s/02-secret.yaml`):** Stores `POSTGRES_USER` and `POSTGRES_PASSWORD`.
- **Persistence (`k8s/03-database-pvc.yaml`, `k8s/04-database.yaml`):** 1Gi `ReadWriteOnce` PVC (`postgres-pvc`, `Bound` via Minikube `standard` storage class) mounted at `/var/lib/postgresql/data` with `PGDATA=/var/lib/postgresql/data/pgdata`, exposed internally via ClusterIP Service `db:5432`.
- **Backend (`k8s/05-backend.yaml`):** Deployment with CPU/memory requests (`100m`/`128Mi`) and limits (`300m`/`256Mi`), `readinessProbe` and `livenessProbe` on `/health:3000`, Kubernetes Service DNS (`db.bookstore.svc.cluster.local:5432`), and ClusterIP Service `backend:3000`.
- **Frontend (`k8s/06-frontend.yaml`):** Deployment (2 replicas) with CPU/memory requests (`50m`/`64Mi`) and limits (`200m`/`128Mi`), HTTP probes on `/:80`, exposed via NodePort Service `frontend` (`80:30088`).
- **Ingress & HPA (`k8s/07-ingress.yaml`, `k8s/08-hpa.yaml`):** NGINX Ingress (`bookstore-ingress`, address `192.168.49.2`) routing `/` to `frontend:80`, and `HorizontalPodAutoscaler` (`backend-hpa`) scaling `backend` between 1 and 4 replicas at 70% CPU utilization.

---

## Q2: Monitoring, Dashboarding and Alerting

### Part A — Backend Metrics & PromQL Explanations

The backend uses `prom-client` to expose Node.js runtime metrics (`client.collectDefaultMetrics()`) and an HTTP counter `http_requests_total` with labels `method`, `route`, and `status_code` at `/metrics`. Prometheus (deployed in `monitoring` namespace via `prometheus/prometheus.yml` and `prometheus/k8s-monitoring.yaml`) scrapes:
- `bookstore-backend` via Kubernetes Endpoints discovery on the `backend` Service in `bookstore`
- `kubernetes-cadvisor` via kubelet `/metrics/cadvisor`
- `kube-state-metrics` for pod readiness and deployment availability
- `prometheus` self-monitoring

#### Query 1 — HTTP Request Rate
```promql
sum(rate(http_requests_total[5m]))
```
- **Explanation:** Computes the per-second rate of increase of the `http_requests_total` counter across a 5-minute sliding window for every route/method/status label combination, then sums them into a single aggregate throughput metric (requests/sec) for the Bookstore API.
- **Observed Result:** `0.335 req/s` during initial load; peaked around `1.05 req/s` during alert verification (`screenshots/03_promql_query1_request_rate.png`).

#### Query 2 — HTTP Requests Grouped by Status Code
```promql
sum by (status_code) (http_requests_total)
```
- **Explanation:** Aggregates the cumulative `http_requests_total` counter grouped strictly by the `status_code` label (`200`, `201`, `500`, etc.), dropping `method` and `route` dimensions so operators can immediately see the total volume of successful responses versus client/server errors.
- **Observed Result:** `status_code="200": 171`, `status_code="201": 1`, `status_code="500": 35` during controlled fault injection (`screenshots/04_promql_query2_status_code.png`).

#### Query 3 — CPU Usage for Containers in the `bookstore` Namespace
```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```
- **Explanation:** Measures total CPU core consumption across all application containers inside the `bookstore` namespace over a 5-minute window. Filtering `container!=""` excludes cgroup aggregate entries, and `container!="POD"` excludes pause/sandbox containers so only real workload containers (`backend`, `frontend`, `db`) are summed.
- **Observed Result:** `~0.038 - 0.044` CPU cores (`screenshots/05_promql_query3_namespace_cpu.png`).

---

### Part B — Grafana Dashboard (`Online Bookstore Monitoring`)

Exported at `grafana/online-bookstore-dashboard.json` (screenshot: `screenshots/06_grafana_dashboard.png`):
1. **HTTP Request Rate Over Time** (Time series, `req/s`): `sum(rate(http_requests_total[5m]))` and `sum by (route) (rate(http_requests_total[5m]))`.
2. **HTTP Requests Grouped by Status Code** (Bar/Time series): `sum by (status_code) (http_requests_total)`.
3. **Backend CPU Usage (cores)** (Time series): `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container="backend"}[5m]))` and total namespace CPU.
4. **Backend Pod Readiness & Availability** (Stat): `sum(kube_pod_status_ready{namespace="bookstore", pod=~"backend-.*", condition="true"})` and `sum(kube_deployment_status_replicas_available{namespace="bookstore", deployment="backend"})`.

---

### Part C — Alerting (`High HTTP 5xx Error Rate (>5%)`)

Exported at `grafana/alert-rule.json` (screenshots: `screenshots/07_grafana_alert_firing.png`, `screenshots/08_grafana_alert_resolved.png`):
- **Rule Name:** `High HTTP 5xx Error Rate (>5%)`
- **Folder / Group:** `Bookstore Alerts` / `bookstore-5xx-alerts`
- **Evaluation Interval / Pending Period:** `30s` evaluation interval, `for: 2m` (fires after 2 consecutive minutes above threshold).
- **PromQL Expression:**
  ```promql
  (
    (sum(rate(http_requests_total{status_code=~"5.."}[2m])) or vector(0))
    /
    clamp_min(sum(rate(http_requests_total[2m])), 0.001)
  ) * 100
  * (sum(rate(http_requests_total[2m])) > bool 0.05)
  ```
- **How False Alerts Are Avoided When No Requests Are Served:**
  1. `clamp_min(..., 0.001)` prevents division-by-zero errors.
  2. `or vector(0)` ensures that if no `5xx` counter series exists yet, the numerator evaluates cleanly to `0` instead of returning `NoData`.
  3. Multiplying by `(sum(rate(http_requests_total[2m])) > bool 0.05)` acts as a minimum-traffic gate (>0.05 req/s, i.e., >3 requests/minute): during idle periods or when a single stray error occurs on near-zero traffic, the expression evaluates to `0` (`Normal`) rather than triggering false-positive alerts.
  4. `noDataState: "OK"` guarantees missing series never cause spurious alerts.
- **Controlled Demonstration:** Sending invalid numeric `price` payloads to `POST /api/books` generated controlled HTTP 500 responses alongside `GET /api/books` traffic. The alert transitioned from `Normal` -> `Pending` (at `04:27:50Z`) -> `Alerting/Firing` (at `04:29:50Z`, after 2 minutes), and automatically resolved back to `Normal` once error traffic stopped.

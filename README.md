# Online Bookstore — SSED (AI316B) End-Semester Examination (Set A)

Containerized full-stack **Online Bookstore** deployment and observability stack for **SSED (AI316B) — ESE Set A**.

## Project Overview

The project packages, deploys, and monitors the baseline Online Bookstore application using standard Kubernetes and open-source observability tooling:

- **Frontend:** React + Vite single-page application built via multi-stage Docker build and served by Nginx (proxying `/api/` and `/metrics` to the backend Service).
- **Backend:** Node.js + Express REST API (`/api/books`, `/api/orders`, `/health`, `/metrics`) instrumented with `prom-client` and connected to PostgreSQL via `DATABASE_URL`.
- **Database:** PostgreSQL (`postgres:16-alpine`) backed by a Kubernetes `PersistentVolumeClaim` (`ReadWriteOnce`).
- **Containerization:** Optimized Alpine Docker images built and published to Docker Hub (`grog68`).
- **Orchestration:** Kubernetes deployments, `ClusterIP` and `NodePort` services, `ConfigMap`, `Secret`, health probes, and CPU/memory requests and limits across `bookstore` and `monitoring` namespaces.
- **Monitoring & Visualization:** Prometheus scraping application metrics, kubelet cAdvisor metrics, and `kube-state-metrics`, visualized in a 4-panel Grafana dashboard (**Online Bookstore Monitoring**).
- **Alerting:** Grafana Unified Alerting rule (**High HTTP 5xx Error Rate (>5%)**) demonstrated through controlled HTTP 500 generation and recovery.

---

## Live URLs & Container Registry Links

> **Important:** All `localhost` URLs below use Kubernetes `NodePort` services (`30080`, `30090`, `30030`) on a local cluster (verified on Docker Desktop Kubernetes). They are **local endpoints**, not publicly hosted URLs, and are reachable only while the local cluster and services are running.

| Component | URL / Reference | Access Scope |
|---|---|---|
| **Forked GitHub Repository** | https://github.com/animesh68/SSED-ESE-Set-A | Public GitHub repository |
| **Upstream Instructor Repository** | https://github.com/atindeRR/SSED-ESE-Set-A | Public GitHub repository |
| **Pull Request** | *Pending creation against `atindeRR/SSED-ESE-Set-A` (`main`)* | Not yet created |
| **Online Bookstore Frontend (`NodePort`)** | `http://localhost:30080` | Local cluster only (`service/frontend`, `80:30080/TCP`) |
| **Backend Metrics Endpoint (via Nginx proxy)** | `http://localhost:30080/metrics` | Local cluster only (in-cluster: `http://backend.bookstore.svc.cluster.local:3000/metrics`) |
| **Prometheus UI (`NodePort`)** | `http://localhost:30090` | Local cluster only (`service/prometheus`, `9090:30090/TCP`) |
| **Grafana UI (`NodePort`)** | `http://localhost:30030` | Local cluster only (`service/grafana`, `3000:30030/TCP`) |
| **Backend Docker Hub Repository** | https://hub.docker.com/r/grog68/bookstore-backend | Public registry (`grog68/bookstore-backend:1.0.0`, `:latest`) |
| **Frontend Docker Hub Repository** | https://hub.docker.com/r/grog68/bookstore-frontend | Public registry (`grog68/bookstore-frontend:1.0.0`, `:latest`) |

---

## Implementation Summary

| Area | Implemented Configuration |
|---|---|
| **Q1 Part A — Docker** | Multi-stage `node:20-alpine` → `nginx:1.27-alpine` frontend image; production-only `node:20-alpine` backend image running as non-root `USER node`; `.dockerignore` files; images tagged `:1.0.0` and `:latest` and pushed to `grog68`. |
| **Q1 Part B — Kubernetes** | `bookstore` Namespace; `bookstore-config` ConfigMap; `bookstore-db-secret` Secret template; `1Gi` `postgres-pvc`; PostgreSQL Deployment + `ClusterIP` (`5432`); Backend Deployment (`/health` liveness & readiness probes, resource limits, Service DNS `DATABASE_URL`) + `ClusterIP` (`3000`); Frontend Deployment (resource limits) + `NodePort` (`30080`); reference Ingress manifest. |
| **Q2 Part A — Prometheus** | `monitoring` Namespace; `prometheus/prometheus.yml` scraping `backend.bookstore.svc.cluster.local:3000/metrics`, kubelet cAdvisor via Kubernetes API proxy, and `kube-state-metrics` (`8080`); RBAC `ClusterRole`/`ServiceAccount`; Prometheus `NodePort` (`30090`). |
| **Q2 Part B — Grafana** | Grafana (`11.3.0`) deployed via `NodePort` (`30030`); provisioned Prometheus data source (`http://prometheus.monitoring.svc.cluster.local:9090`); provisioned and exported 4-panel dashboard **Online Bookstore Monitoring**. |
| **Q2 Part C — Alerting** | Provisioned and exported Grafana alert rule **High HTTP 5xx Error Rate (>5%)** (`30s` evaluation interval, `for: 2m`); verified `Normal` → `Pending` → `Firing` → `Normal` lifecycle via controlled HTTP 500 requests. |

---

## Architecture & Repository Layout

```text
.
├── .env.example                                  # Sample environment variables for local development
├── .gitignore                                    # Excludes node_modules/, dist/, .env, logs, OS metadata
├── docker-compose.yml                            # Empty starter placeholder (0 bytes; Kubernetes used instead)
├── README.md                                     # Project documentation and reproduction guide
├── backend/
│   ├── .dockerignore                             # Excludes node_modules, .git, .env, logs from Docker context
│   ├── Dockerfile                                # Optimized node:20-alpine image (prod deps, USER node)
│   ├── package.json                              # Express, pg, cors, prom-client dependencies
│   └── src/server.js                             # REST API (/api/books, /api/orders, /health, /metrics) & DB retry
├── frontend/
│   ├── .dockerignore                             # Excludes node_modules, dist, .git, .env, logs
│   ├── Dockerfile                                # Multi-stage Vite build -> nginx:1.27-alpine runtime
│   ├── index.html                                # HTML entry point
│   ├── nginx.conf                                # Static SPA serving + /api/ & /metrics proxy to backend:3000
│   ├── package.json                              # React 18 + Vite 5 dependencies
│   ├── vite.config.js                            # Vite dev/build configuration
│   └── src/
│       ├── main.jsx                              # React UI using container-safe VITE_API_URL handling
│       └── style.css                             # Application styles
├── k8s/
│   ├── 00-namespace.yaml                         # Namespace: bookstore
│   ├── 01-configmap.yaml                         # ConfigMap: NODE_ENV, PORT, POSTGRES_HOST/PORT/DB
│   ├── 02-secret.yaml                            # Secret template: POSTGRES_USER, POSTGRES_PASSWORD ("change-me")
│   ├── 03-database-pvc.yaml                      # PersistentVolumeClaim: postgres-pvc (1Gi, ReadWriteOnce)
│   ├── 04-database.yaml                          # PostgreSQL Deployment (postgres:16-alpine) + ClusterIP (5432)
│   ├── 05-backend.yaml                           # Backend Deployment (probes, limits, Service DNS) + ClusterIP (3000)
│   ├── 06-frontend.yaml                          # Frontend Deployment (limits) + NodePort Service (80:30080)
│   ├── 07-ingress.yaml                           # Reference Ingress (bookstore.local -> frontend:80)
│   ├── 08-hpa.yaml                               # Empty starter placeholder (0 bytes; HPA not deployed)
│   └── monitoring/
│       ├── 00-namespace.yaml                     # Namespace: monitoring
│       ├── 01-prometheus-rbac.yaml               # ServiceAccount & ClusterRole for node/cAdvisor scraping
│       ├── 02-prometheus.yaml                    # Prometheus Deployment (v2.55.1) + NodePort (30090)
│       ├── 03-kube-state-metrics.yaml            # kube-state-metrics (v2.13.0) + ClusterIP (8080)
│       └── 04-grafana.yaml                       # Grafana admin Secret template, Deployment (11.3.0) + NodePort (30030)
├── prometheus/
│   └── prometheus.yml                            # Scrape config for bookstore-backend, cAdvisor, kube-state-metrics
├── grafana/
│   ├── provisioning/
│   │   ├── datasources/prometheus.yaml           # Provisioned Prometheus data source (uid: prometheus)
│   │   ├── dashboards/dashboards.yaml            # Provisioned dashboard provider (/etc/grafana/dashboards)
│   │   └── alerting/bookstore-alerts.yaml        # Provisioned HTTP 5xx Grafana alert rule
│   ├── dashboards/
│   │   └── online-bookstore-monitoring.json      # Provisioned dashboard JSON (4 panels)
│   ├── online-bookstore-monitoring-export.json   # Exported dashboard JSON from live Grafana API
│   └── alerting-rule-export.json                 # Exported alert rule JSON from live Grafana API
└── evidence/
    ├── Q1/
    │   ├── Part-A-Docker/                        # Docker Desktop image & container screenshots (2 files)
    │   └── Part-B-Kubernetes/                    # Kubernetes resources, probes, catalogue & order screenshots (4 files)
    └── Q2/
        ├── Part-A-Prometheus/                    # /metrics, Targets UP, PromQL query screenshots (5 files)
        ├── Part-B-Grafana/                       # Datasource & 4-panel dashboard screenshots (2 files)
        ├── Part-C-Alerting/                      # Alert Firing, 5xx spike & Normal recovery screenshots (3 files)
        └── Part-D-Final/                         # Final 15-minute dashboard summary screenshot (1 file)
```

---

## Reproduction Guide

### 1. Build and Push Docker Images (Q1 Part A)

Ensure Docker Engine is running and you are authenticated to Docker Hub (`docker login`).

**PowerShell:**

```powershell
docker build -t grog68/bookstore-backend:latest -t grog68/bookstore-backend:1.0.0 .\backend
docker build -t grog68/bookstore-frontend:latest -t grog68/bookstore-frontend:1.0.0 .\frontend

docker push grog68/bookstore-backend:latest
docker push grog68/bookstore-backend:1.0.0
docker push grog68/bookstore-frontend:latest
docker push grog68/bookstore-frontend:1.0.0
```

**Bash / WSL:**

```bash
docker build -t grog68/bookstore-backend:latest -t grog68/bookstore-backend:1.0.0 ./backend
docker build -t grog68/bookstore-frontend:latest -t grog68/bookstore-frontend:1.0.0 ./frontend

docker push grog68/bookstore-backend:latest
docker push grog68/bookstore-backend:1.0.0
docker push grog68/bookstore-frontend:latest
docker push grog68/bookstore-frontend:1.0.0
```

> **Note on `frontend/src/main.jsx`:** The container image is built with `ARG VITE_API_URL=""` so browser requests resolve to `/api/books` and `/api/orders` through Nginx (`frontend/nginx.conf`), which proxies `/api/` to `http://backend:3000/api/` inside the `bookstore` namespace.

---

### 2. Deploy the Application on Kubernetes (Q1 Part B)

> **Security Warning:** `k8s/02-secret.yaml` and `k8s/monitoring/04-grafana.yaml` use `"change-me"` placeholder passwords in Git. **Never commit real passwords to Git.** Before applying, either replace `"change-me"` locally in your working copy (without committing) or create the Secrets directly via `kubectl create secret generic`:
>
> **PowerShell / Bash:**
> ```bash
> # Option A: Create Secrets imperatively (skip applying 02-secret.yaml if created here)
> kubectl apply -f k8s/00-namespace.yaml
> kubectl create secret generic bookstore-db-secret -n bookstore \
>   --from-literal=POSTGRES_USER=bookstore \
>   --from-literal=POSTGRES_PASSWORD='<your-db-password>'
> ```

**Apply manifests in order (PowerShell and Bash/WSL):**

1. Create namespace, non-sensitive ConfigMap, and database Secret:
   ```bash
   kubectl apply -f k8s/00-namespace.yaml
   kubectl apply -f k8s/01-configmap.yaml
   kubectl apply -f k8s/02-secret.yaml   # Ensure password was updated locally first
   ```
2. Create PostgreSQL PVC (`1Gi`, `ReadWriteOnce`) and deploy PostgreSQL (`ClusterIP` `postgres:5432`):
   ```bash
   kubectl apply -f k8s/03-database-pvc.yaml
   kubectl apply -f k8s/04-database.yaml
   ```
3. Deploy Backend (`grog68/bookstore-backend:1.0.0`, `/health` liveness & readiness probes, CPU/memory requests & limits, `ClusterIP` `backend:3000`) and Frontend (`grog68/bookstore-frontend:1.0.0`, `NodePort` `30080`):
   ```bash
   kubectl apply -f k8s/05-backend.yaml
   kubectl apply -f k8s/06-frontend.yaml
   kubectl apply -f k8s/07-ingress.yaml   # Reference Ingress (NodePort 30080 is used when no Ingress controller is installed)
   ```

**Verify backend-to-database Service DNS & API functionality:**

- `k8s/05-backend.yaml` sets `POSTGRES_HOST=postgres.bookstore.svc.cluster.local` from `bookstore-config` and composes `DATABASE_URL` using Kubernetes environment variable interpolation.
- Open `http://localhost:30080` in a browser to load the book catalogue and click **Place demo order**, or test via CLI:

**PowerShell:**

```powershell
curl.exe -sS http://localhost:30080/api/books
curl.exe -sS -X POST http://localhost:30080/api/orders -H "Content-Type: application/json" -d '{\"bookIds\":[1]}'
```

**Bash / WSL:**

```bash
curl -sS http://localhost:30080/api/books
curl -sS -X POST http://localhost:30080/api/orders -H "Content-Type: application/json" -d '{"bookIds":[1]}'
```

---

### 3. Deploy Prometheus, kube-state-metrics, and Grafana (Q2 Parts A–C)

Create the `monitoring` namespace, load ConfigMaps directly from `prometheus/` and `grafana/`, and deploy the monitoring stack.

**PowerShell:**

```powershell
kubectl apply -f k8s/monitoring/00-namespace.yaml

kubectl create configmap prometheus-config -n monitoring `
  --from-file=prometheus.yml=prometheus/prometheus.yml `
  --dry-run=client -o yaml | kubectl apply -f -

kubectl apply -f k8s/monitoring/01-prometheus-rbac.yaml
kubectl apply -f k8s/monitoring/02-prometheus.yaml
kubectl apply -f k8s/monitoring/03-kube-state-metrics.yaml

kubectl create configmap grafana-datasources -n monitoring `
  --from-file=prometheus.yaml=grafana/provisioning/datasources/prometheus.yaml `
  --dry-run=client -o yaml | kubectl apply -f -

kubectl create configmap grafana-dashboards-provider -n monitoring `
  --from-file=dashboards.yaml=grafana/provisioning/dashboards/dashboards.yaml `
  --dry-run=client -o yaml | kubectl apply -f -

kubectl create configmap grafana-dashboards -n monitoring `
  --from-file=online-bookstore-monitoring.json=grafana/dashboards/online-bookstore-monitoring.json `
  --dry-run=client -o yaml | kubectl apply -f -

kubectl create configmap grafana-alerting -n monitoring `
  --from-file=bookstore-alerts.yaml=grafana/provisioning/alerting/bookstore-alerts.yaml `
  --dry-run=client -o yaml | kubectl apply -f -

# Update GF_SECURITY_ADMIN_PASSWORD locally in k8s/monitoring/04-grafana.yaml before applying
kubectl apply -f k8s/monitoring/04-grafana.yaml
```

**Bash / WSL:**

```bash
kubectl apply -f k8s/monitoring/00-namespace.yaml

kubectl create configmap prometheus-config -n monitoring \
  --from-file=prometheus.yml=prometheus/prometheus.yml \
  --dry-run=client -o yaml | kubectl apply -f -

kubectl apply -f k8s/monitoring/01-prometheus-rbac.yaml
kubectl apply -f k8s/monitoring/02-prometheus.yaml
kubectl apply -f k8s/monitoring/03-kube-state-metrics.yaml

kubectl create configmap grafana-datasources -n monitoring \
  --from-file=prometheus.yaml=grafana/provisioning/datasources/prometheus.yaml \
  --dry-run=client -o yaml | kubectl apply -f -

kubectl create configmap grafana-dashboards-provider -n monitoring \
  --from-file=dashboards.yaml=grafana/provisioning/dashboards/dashboards.yaml \
  --dry-run=client -o yaml | kubectl apply -f -

kubectl create configmap grafana-dashboards -n monitoring \
  --from-file=online-bookstore-monitoring.json=grafana/dashboards/online-bookstore-monitoring.json \
  --dry-run=client -o yaml | kubectl apply -f -

kubectl create configmap grafana-alerting -n monitoring \
  --from-file=bookstore-alerts.yaml=grafana/provisioning/alerting/bookstore-alerts.yaml \
  --dry-run=client -o yaml | kubectl apply -f -

# Update GF_SECURITY_ADMIN_PASSWORD locally in k8s/monitoring/04-grafana.yaml before applying
kubectl apply -f k8s/monitoring/04-grafana.yaml
```

---

## PromQL Queries & Technical Explanations

All metric names and labels below are verified against `backend/src/server.js` (`prom-client`) and the live Prometheus scrape targets (`bookstore-backend`, `kubernetes-cadvisor`, `kube-state-metrics`).

1. **HTTP Request Rate**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   - `http_requests_total` is a cumulative counter emitted by `prom-client` with labels `method`, `route`, and `status_code`.
   - `rate(...[5m])` calculates the per-second average increase of each counter series over the past 5 minutes, automatically handling pod restarts/counter resets.
   - `sum(...)` aggregates those per-route/per-status rates into the total HTTP requests per second served by the backend.

2. **HTTP Requests Grouped by Status Code**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   - Aggregates the cumulative `http_requests_total` counter across all `method` and `route` combinations while preserving only the `status_code` label (`200`, `201`, `500`, etc.).
   - Shows total requests per HTTP response class (e.g., `200` for `/health`, `/api/books`, `/metrics`; `201` for `POST /api/orders`; `500` during error testing).

3. **Container CPU Usage in the `bookstore` Namespace**
   - **Examination Query:**
     ```promql
     sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
     ```
   - **Environment Adjustment (Docker Desktop Kubernetes):** On Docker Desktop (`docker://29.8.1` with WSL2), kubelet's cAdvisor endpoint reports pod-level CPU usage series with `container=""` (`pod="postgres-..."`, `pod="backend-..."`, `pod="frontend-..."`) and does not emit separate `container="<name>"` series. Because `container!=""` filters out all series in this runtime, the exact examination query returns an empty result (`[]`).
   - **Adapted Query Used in This Environment:**
     ```promql
     sum(rate(container_cpu_usage_seconds_total{namespace="bookstore"}[5m]))
     ```
     and per-pod breakdown:
     ```promql
     sum by (pod) (rate(container_cpu_usage_seconds_total{namespace="bookstore"}[5m]))
     ```
   - `rate(...[5m])` converts cumulative CPU seconds into CPU cores/second (e.g., `0.011` cores = 11 millicores), and `sum` / `sum by (pod)` aggregates usage across `bookstore`.

---

## Grafana Dashboard & HTTP 5xx Alerting

### Dashboard: Online Bookstore Monitoring

- **Provisioned JSON:** `grafana/dashboards/online-bookstore-monitoring.json`
- **Exported Live JSON:** `grafana/online-bookstore-monitoring-export.json`
- **Data Source:** `Prometheus` (`uid: prometheus`, `http://prometheus.monitoring.svc.cluster.local:9090`)
- **Panels:**
  1. **HTTP Request Rate Over Time** (`timeseries`): `sum(rate(http_requests_total[5m]))`
  2. **HTTP Requests Grouped by Status Code** (`timeseries`): `sum by (status_code) (http_requests_total)`
  3. **Backend CPU Usage** (`timeseries`): `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", pod=~"backend-.*"}[5m]))` and `rate(process_cpu_seconds_total{job="bookstore-backend"}[5m])`
  4. **Backend Pod Readiness** (`stat`): `sum(kube_pod_status_ready{namespace="bookstore", pod=~"backend-.*", condition="true"})`

### Alert Rule: High HTTP 5xx Error Rate (>5%)

- **Provisioned File:** `grafana/provisioning/alerting/bookstore-alerts.yaml`
- **Exported Rule JSON:** `grafana/alerting-rule-export.json`
- **Evaluation Interval & Pending Duration:** `interval: 30s`, `for: 2m` (must stay above 5% for 2 consecutive minutes before entering `Firing`). `noDataState: OK`, `execErrState: Error`.
- **Actual Configured PromQL Expression (Query `A`, threshold `> 5` in `C`):**
  ```promql
  ((sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.1)) * 100
  ```
- **Important Technical Note on Minimum-Traffic Protection:**
  - `or vector(0)` ensures `0%` (instead of `NoData`) when no `status_code=~"5.."` counter series exists yet.
  - `clamp_min(..., 0.1)` sets a **minimum denominator of `0.1` req/s** rather than strictly gating out low-traffic periods. For example, a single stray `500` over 5 minutes (`~0.0033` req/s) evaluates to `~3.3%` (`< 5%`), **but** 2+ `500` errors during zero other traffic (`>= 0.0067` req/s) would still exceed `5%`.
  - To strictly require total traffic to exceed `0.1` req/s before alerting, use an explicit traffic-gating expression such as:
    ```promql
    (
      (
        (sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0))
        /
        clamp_min(sum(rate(http_requests_total[5m])), 0.1)
      ) * 100 > 5
    )
    and
    (
      sum(rate(http_requests_total[5m])) > 0.1
    )
    ```
  - *(In the deployed cluster, `/health` readiness/liveness probes keep baseline traffic above `0.3` req/s, and the controlled test was run against active traffic.)*

**Controlled 5xx Alert Test (without modifying `books` data):**

Sending an invalid non-numeric `price` to `POST /api/books` triggers a PostgreSQL numeric-cast error, returning real HTTP `500` responses without inserting rows into the `books` table:

**PowerShell:**

```powershell
for ($i=1; $i -le 35; $i++) {
  curl.exe -s -o NUL -X POST http://localhost:30080/api/books `
    -H "Content-Type: application/json" `
    -d '{\"title\":\"AlertTest\",\"author\":\"Test\",\"price\":\"invalid\"}'
}
```

**Bash / WSL:**

```bash
for i in $(seq 1 35); do
  curl -s -o /dev/null -X POST http://localhost:30080/api/books \
    -H "Content-Type: application/json" \
    -d '{"title":"AlertTest","author":"Test","price":"invalid"}'
done
```

---

## Verification Checklist

Run the following commands to verify the deployed cluster state:

```bash
kubectl get pods -n bookstore
kubectl get svc -n bookstore
kubectl get pvc -n bookstore
kubectl get pods -n monitoring
kubectl get svc -n monitoring
```

| Check | Expected Result | Verified Result During Audit |
|---|---|---|
| `kubectl get pods -n bookstore` | `postgres`, `backend`, and `frontend` Pods `1/1 Running` | Verified `1/1 Running`, `0` restarts for all 3 Pods |
| `kubectl get svc -n bookstore` | `postgres` (`ClusterIP:5432`), `backend` (`ClusterIP:3000`), `frontend` (`NodePort:30080`) | Verified (`10.102.78.201:5432`, `10.103.98.118:3000`, `10.101.80.231:80:30080/TCP`) |
| `kubectl get pvc -n bookstore` | `postgres-pvc` status `Bound` (`1Gi`) | Verified `Bound` on `hostpath` StorageClass |
| `kubectl get pods -n monitoring` | `prometheus`, `kube-state-metrics`, and `grafana` Pods `1/1 Running` | Verified `1/1 Running`, `0` restarts for all 3 Pods |
| `kubectl get svc -n monitoring` | `prometheus` (`NodePort:30090`), `kube-state-metrics` (`ClusterIP:8080`), `grafana` (`NodePort:30030`) | Verified (`30090/TCP`, `8080/TCP`, `30030/TCP`) |
| Application endpoints | `GET /` (`200`), `GET /api/books` returns JSON catalogue, `POST /api/orders` returns `201` | Verified against `http://localhost:30080` |
| Prometheus config & targets | `promtool check config` succeeds; targets `UP` at `http://localhost:30090/targets` | Verified `promtool` `SUCCESS` and all 4 targets `up` |
| Grafana dashboard & alert | Data source `OK`, 4 panels populated, alert transitions `Pending` → `Firing` under 5xx load | Verified (`24.65%` peak 5xx rate → `Firing` → auto-recovered to `Normal`) |

---

## Evidence & Screenshots

All captured verification screenshots are stored in `evidence/` (17 files total):

### Q1 — Docker Containerization & Kubernetes Deployment

| Deliverable | Description | Screenshot |
|---|---|---|
| Docker Images | Docker Desktop showing built backend image (`206.03 MB`, in use) | [01-docker-desktop-image-layers.png](evidence/Q1/Part-A-Docker/01-docker-desktop-image-layers.png) |
| Docker Containers | Docker Desktop showing running frontend, backend, and PostgreSQL containers | [02-docker-desktop-running-containers.png](evidence/Q1/Part-A-Docker/02-docker-desktop-running-containers.png) |
| K8s Pods, Services & PVC | `kubectl get pods,svc,deploy,pvc,cm,secret -n bookstore` (`Bound` PVC, `Running` Pods) | [01-k8s-resources-bookstore.png](evidence/Q1/Part-B-Kubernetes/01-k8s-resources-bookstore.png) |
| Probes & Resource Limits | `kubectl describe deploy/backend -n bookstore` (`/health` probes, limits, Service DNS env) | [02-k8s-probes-and-resources.png](evidence/Q1/Part-B-Kubernetes/02-k8s-probes-and-resources.png) |
| Book Catalogue | Live React frontend at `http://localhost:30080` displaying seeded books | [03-frontend-book-catalogue.png](evidence/Q1/Part-B-Kubernetes/03-frontend-book-catalogue.png) |
| Demo Order | Browser confirmation dialog (`Demo order accepted`) from `POST /api/orders` | [04-demo-order-confirmation.png](evidence/Q1/Part-B-Kubernetes/04-demo-order-confirmation.png) |

![Online Bookstore Book Catalogue](evidence/Q1/Part-B-Kubernetes/03-frontend-book-catalogue.png)

### Q2 — Prometheus, Grafana Dashboard & Alerting

| Deliverable | Description | Screenshot |
|---|---|---|
| Backend `/metrics` | Prometheus metrics output at `http://localhost:30080/metrics` | [01-backend-metrics-endpoint.png](evidence/Q2/Part-A-Prometheus/01-backend-metrics-endpoint.png) |
| Prometheus Targets | `http://localhost:30090/targets` showing `bookstore-backend`, `kube-state-metrics`, and `kubernetes-cadvisor` `UP` | [02-prometheus-targets-up.png](evidence/Q2/Part-A-Prometheus/02-prometheus-targets-up.png) |
| PromQL Query 1 | `sum(rate(http_requests_total[5m]))` | [03-promql-query1-request-rate.png](evidence/Q2/Part-A-Prometheus/03-promql-query1-request-rate.png) |
| PromQL Query 2 | `sum by (status_code) (http_requests_total)` | [04-promql-query2-status-codes.png](evidence/Q2/Part-A-Prometheus/04-promql-query2-status-codes.png) |
| PromQL Query 3 (Adapted) | `sum by (pod) (rate(container_cpu_usage_seconds_total{namespace="bookstore"}[5m]))` | [05-promql-query3-cpu-usage.png](evidence/Q2/Part-A-Prometheus/05-promql-query3-cpu-usage.png) |
| Grafana Data Source | Configured Prometheus data source (`http://prometheus.monitoring.svc.cluster.local:9090`, `default`) | [01-grafana-prometheus-datasource.png](evidence/Q2/Part-B-Grafana/01-grafana-prometheus-datasource.png) |
| Grafana Dashboard | **Online Bookstore Monitoring** with all 4 panels populated | [02-grafana-dashboard-full.png](evidence/Q2/Part-B-Grafana/02-grafana-dashboard-full.png) |
| Alert Rule Firing | **High HTTP 5xx Error Rate (>5%)** in `Firing` state (`30s` interval, `for 2m`) | [01-grafana-alert-rule-firing.png](evidence/Q2/Part-C-Alerting/01-grafana-alert-rule-firing.png) |
| 5xx Spike Evidence | Dashboard showing `HTTP 500 = 70` and request/CPU spike during controlled test | [02-controlled-5xx-dashboard-spike.png](evidence/Q2/Part-C-Alerting/02-controlled-5xx-dashboard-spike.png) |
| Alert Recovery | Alert rule auto-recovered to `Normal` after error window cleared | [03-grafana-alert-rule-recovered.png](evidence/Q2/Part-C-Alerting/03-grafana-alert-rule-recovered.png) |
| Final Summary | 15-minute dashboard view summarizing traffic, 5xx spike, CPU, and Pod readiness | [01-grafana-monitoring-summary.png](evidence/Q2/Part-D-Final/01-grafana-monitoring-summary.png) |

![Online Bookstore Monitoring Dashboard](evidence/Q2/Part-B-Grafana/02-grafana-dashboard-full.png)

![Grafana HTTP 5xx Alert Firing](evidence/Q2/Part-C-Alerting/01-grafana-alert-rule-firing.png)

---

## Deliverables & Known Limitations

### Deliverables
- Dockerfiles: [frontend/Dockerfile](frontend/Dockerfile), [backend/Dockerfile](backend/Dockerfile)
- Kubernetes Manifests: `k8s/` and `k8s/monitoring/`
- Prometheus Config: [prometheus/prometheus.yml](prometheus/prometheus.yml)
- Grafana Exports: [grafana/online-bookstore-monitoring-export.json](grafana/online-bookstore-monitoring-export.json), [grafana/alerting-rule-export.json](grafana/alerting-rule-export.json)
- Evidence Screenshots: [evidence/](evidence/)

### Known Limitations
1. **Local NodePort Exposure vs. Ingress:** Docker Desktop Kubernetes has no Ingress controller installed by default; `k8s/07-ingress.yaml` is included as a reference manifest while `frontend` (`30080`), `prometheus` (`30090`), and `grafana` (`30030`) are exposed locally via `NodePort`.
2. **cAdvisor `container=""` Label on Docker Desktop:** Kubelet cAdvisor on Docker Desktop emits pod-level CPU metrics with `container=""`, requiring `container!=""` to be omitted when querying `container_cpu_usage_seconds_total` in this runtime.
3. **Alert Rule Traffic Gating:** The deployed alert rule uses `clamp_min(..., 0.1)` as a denominator floor rather than an explicit `and (sum(rate(http_requests_total[5m])) > 0.1)` traffic gate (see [Alert Rule section](#alert-rule-high-http-5xx-error-rate-5)).
4. **Placeholder Secrets in Git:** `k8s/02-secret.yaml` and `k8s/monitoring/04-grafana.yaml` store `"change-me"` templates and must be populated locally before deployment.
5. **Unused Starter Placeholders:** `docker-compose.yml` and `k8s/08-hpa.yaml` remain 0-byte starter files.

---

## Submission Information

- **Fork Repository URL:** https://github.com/animesh68/SSED-ESE-Set-A
- **Upstream Repository URL:** https://github.com/atindeRR/SSED-ESE-Set-A
- **Backend Image (Docker Hub):** https://hub.docker.com/r/grog68/bookstore-backend
- **Frontend Image (Docker Hub):** https://hub.docker.com/r/grog68/bookstore-frontend
- **Evidence Directory:** [evidence/](evidence/)
- **Pull Request Status:** Not yet created; ready to open from `animesh68/SSED-ESE-Set-A` (`main`) against `atindeRR/SSED-ESE-Set-A` (`main`).

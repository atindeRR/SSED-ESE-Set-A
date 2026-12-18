# Online Bookstore on Kubernetes: Deployment and Monitoring (SSED AI316B, ESE Set A)

| | |
|---|---|
| Student | Ayaan Vashu |
| Roll No. | 202401100300082 |
| Branch / Section | CSE (AI), Section B |
| Cluster | Kind v0.29 (Kubernetes v1.33.1), single node, on WSL2 Ubuntu 24.04 |
| Application | http://localhost:30080 |
| Prometheus | http://localhost:30090 |
| Grafana | http://localhost:30300 (admin / admin), dashboard **Online Bookstore Monitoring** |
| Images | `docker.io/ayaanvashu/bookstore-backend:1.0.1`, `docker.io/ayaanvashu/bookstore-frontend:1.0.0` |

The original question paper is in [docs/question-paper.md](docs/question-paper.md).

## Repository layout

```
backend/                 Express API (+ Dockerfile, .dockerignore)
frontend/                React/Vite app, nginx.conf (+ multi-stage Dockerfile)
k8s/                     Q1 manifests: namespace, ConfigMap, Secret, PVC, Deployments, Services, Ingress, HPA
prometheus/prometheus.yml   Q2 Prometheus scrape configuration
monitoring/              Q2 in-cluster Prometheus, kube-state-metrics, Grafana manifests
monitoring/grafana/      Grafana provisioning: data source, dashboard JSON, alert rule
monitoring/grafana/exports/  Dashboard JSON and alert rule exported from the running Grafana
scripts/                 deploy-monitoring.sh, simulate-5xx.sh, collect-evidence.sh
docs/evidence/           Command output captured from the running cluster
docs/screenshots/        Screenshots (browser)
kind-config.yaml         Kind cluster with host ports 30080 / 30090 / 30300
docker-compose.yml       Optional local run without Kubernetes
```

## Changes made to the starter code

| File | Change | Why |
|---|---|---|
| `frontend/src/main.jsx` | `VITE_API_URL \|\| 'http://localhost:3000'` became `VITE_API_URL ?? ''` | With `\|\|` an empty value fell back to `localhost:3000`, which the browser cannot reach in Kubernetes. Now the app calls `/api/...` on its own origin and nginx proxies it to the backend Service. |
| `frontend/nginx.conf` | proxy headers, `/health` route | Forward the client details; health check through the frontend URL. |
| `backend/src/server.js` | `pool.on('error', ...)`, 3s connect timeout | Without it, a dropped PostgreSQL connection crashed the API process. Now the API stays up and returns HTTP 500, which is counted in `http_requests_total` (needed for the 5xx alert). Released as image **1.0.1**. |

---

## Q1: Containerization and Kubernetes deployment

### Part A: Docker images

* **Backend** (`backend/Dockerfile`): `node:22-alpine`, `npm install --omit=dev`, npm cache removed, runs as the non-root `node` user, `HEALTHCHECK` on `/health`. The connection string is **not** in the image; it is passed as the `DATABASE_URL` environment variable.
* **Frontend** (`frontend/Dockerfile`): multi-stage. Stage 1 (`node:22-alpine`) runs `vite build`; stage 2 (`nginx:1.27-alpine`) contains only the static files and `nginx.conf` (about 74 MB, no Node.js).

```bash
docker build -t ayaanvashu/bookstore-backend:1.0.1  -t ayaanvashu/bookstore-backend:latest  backend
docker build -t ayaanvashu/bookstore-frontend:1.0.0 -t ayaanvashu/bookstore-frontend:latest frontend
docker login -u ayaanvashu
docker push --all-tags ayaanvashu/bookstore-backend
docker push --all-tags ayaanvashu/bookstore-frontend
```

Registry links: https://hub.docker.com/r/ayaanvashu/bookstore-backend and https://hub.docker.com/r/ayaanvashu/bookstore-frontend

### Part B: Kubernetes resources (`k8s/`)

| Requirement | Implementation |
|---|---|
| Namespace | `bookstore` (`00-namespace.yaml`) |
| Deployments | `postgres` (1, `Recreate` strategy), `backend` (2), `frontend` (2) |
| ClusterIP Services | `postgres:5432`, `backend:3000` (named `backend` because nginx proxies to `http://backend:3000`) |
| Frontend exposure | `frontend` **NodePort 30080**; `07-ingress.yaml` (host `bookstore.local`) for clusters with an ingress controller |
| ConfigMap | `bookstore-config`: `DB_HOST`, `DB_PORT`, `DB_NAME`, `PORT`, `NODE_ENV` |
| Secret | `bookstore-db-secret`: `POSTGRES_USER`, `POSTGRES_PASSWORD` (throwaway demo values; in production they would be created outside git) |
| PVC | `postgres-data`, 1Gi RWO, default StorageClass (Kind `standard`, local-path), mounted at `/var/lib/postgresql/data` with `PGDATA` in a sub-directory |
| Requests and limits | backend 50m/64Mi to 300m/192Mi, frontend 20m/32Mi to 200m/64Mi, postgres 50m/128Mi to 500m/256Mi |
| Probes | backend readiness and liveness `httpGet /health`; frontend `httpGet /`; postgres `pg_isready` |
| Service DNS | backend `DATABASE_URL = postgresql://$(DB_USER):$(DB_PASSWORD)@$(DB_HOST):$(DB_PORT)/$(DB_NAME)` with `DB_HOST=postgres.bookstore.svc.cluster.local`; an init container waits for PostgreSQL on that name |
| Extra | `08-hpa.yaml`: backend HPA 2 to 4 replicas at 70% CPU (metrics-server installed by `scripts/deploy-monitoring.sh`) |

### Deploy

```bash
kind create cluster --config kind-config.yaml --image kindest/node:v1.33.1
# images from Docker Hub are pulled by the cluster; for local builds instead:
#   kind load docker-image bookstore-backend:1.0.1 bookstore-frontend:1.0.0 --name bookstore
kubectl apply -f k8s/
kubectl -n bookstore rollout status deploy/postgres deploy/backend deploy/frontend
```

### Verification

```bash
kubectl get pods -n bookstore        # postgres 1/1, backend 2/2, frontend 2/2 Running
kubectl get svc -n bookstore         # backend, postgres ClusterIP; frontend NodePort 80:30080
kubectl get pvc -n bookstore         # postgres-data Bound
curl http://localhost:30080/api/books
curl -X POST -H 'Content-Type: application/json' -d '{"bookIds":[1]}' http://localhost:30080/api/orders
#  -> {"message":"Demo order accepted","bookIds":[1],"orderId":"ORD-..."}  HTTP 201
```

Captured output: [docs/evidence/q1-kubectl.txt](docs/evidence/q1-kubectl.txt) and [docs/evidence/q1-app-tests.txt](docs/evidence/q1-app-tests.txt).
**Persistence test:** a book added through `POST /api/books` was still listed after the PostgreSQL pod was deleted and recreated, because the data lives on the PVC.

---

## Q2: Monitoring, dashboard and alerting

### Setup

```bash
bash scripts/deploy-monitoring.sh
```

This creates namespace `monitoring` with Prometheus v2.55.1 (NodePort 30090), kube-state-metrics v2.13.0 and Grafana 11.3.0 (NodePort 30300), and installs metrics-server. ConfigMaps are generated from the files in git, so `prometheus/prometheus.yml` and `monitoring/grafana/**` are the single source of truth. Grafana's data source, dashboard and alert rule are **provisioned from files**, so they come back identical after any restart.

### Part A: Metrics and Prometheus

* The backend already uses `prom-client`. `/metrics` exposes the custom counter `http_requests_total{method,route,status_code}` plus default process metrics (`process_cpu_seconds_total`, `process_resident_memory_bytes`, Node.js heap and event loop). Container metrics come from the kubelet's cAdvisor. See [docs/evidence/q2-prometheus.txt](docs/evidence/q2-prometheus.txt).
* Scrape jobs (`prometheus/prometheus.yml`):
  * `bookstore-backend`: Kubernetes service discovery (`role: endpoints`, namespace `bookstore`), keeps Service `backend` port `http`, so **every backend pod behind the Service** is a target (2 targets, both `UP`).
  * `kubernetes-cadvisor`: kubelet `/metrics/cadvisor` over HTTPS with the ServiceAccount token (ClusterRole with `nodes/metrics`); only the CPU and memory series are kept to save memory.
  * `kube-state-metrics`, `prometheus`.

**PromQL queries and interpretation** (values from the screenshots `docs/screenshots/q2-04*`, taken just after the alert test):

| # | Query | Meaning | Observed |
|---|---|---|---|
| 1 | `sum(rate(http_requests_total[5m]))` | Requests per second handled by all backend pods, averaged over the last 5 minutes. `rate()` turns the ever-increasing counter into a per-second rate and handles counter resets on pod restarts; `sum()` adds the pods together. | 0.85 req/s. The graph shows a steady baseline of about 0.75 req/s (probes, scrapes, test traffic) rising to about 1.75 req/s during the alert test (extra 1 req/s generator), then falling back as the 5-minute window moves past it. |
| 2 | `sum by (status_code) (http_requests_total)` | Total requests since the backend pods started, grouped by HTTP status: how many succeeded (200, 201) or failed on the server (500). It is a raw counter, so the graph only goes up, and it restarts from 0 when a pod restarts. | 200: 2325, 201: 3, 500: 495. The 500 series starts at 11:05 when PostgreSQL was scaled to 0, climbs for the duration of the test and goes flat once the database was restored. |
| 3 | `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))` | CPU cores used by all containers in the `bookstore` namespace. `container!=""` drops the pod-level cgroup totals and `container!="POD"` the pause container, so nothing is counted twice. | 0.0215 cores (about 21 millicores) for 5 containers, which is very light load and far below the configured limits. |

Note: query 1 also counts kubelet probe calls to `/health` and Prometheus scrapes of `/metrics`, so it is never exactly zero. The alert below excludes those routes.

### Part B: Grafana dashboard **Online Bookstore Monitoring**

Folder *Online Bookstore*, uid `online-bookstore`, refresh 10s. Source: `monitoring/grafana/dashboards/online-bookstore-monitoring.json`; export from the running Grafana: `monitoring/grafana/exports/online-bookstore-monitoring.dashboard-export.json`.

| Panel | Query | Visualization |
|---|---|---|
| HTTP request rate over time (req/s) | `sum(rate(http_requests_total[5m]))` + split `by (route)` | Time series |
| HTTP request rate by status code | `sum by (status_code) (rate(http_requests_total[5m]))` (5xx red, 4xx orange) | Stacked time series |
| HTTP requests grouped by status code (total) | `sum by (status_code) (http_requests_total)` | Bar gauge |
| Backend CPU usage per pod (cores) | `sum by (pod) (rate(container_cpu_usage_seconds_total{namespace="bookstore",container="backend"}[5m]))` | Time series |
| CPU usage, all bookstore containers | query 3 + split `by (container)` | Time series |
| Backend pods available / desired | `kube_deployment_status_replicas_available` / `kube_deployment_spec_replicas` | Stat |
| Backend pod availability and readiness over time | the above + `kube_pod_status_ready{condition="true"}` | Step time series |
| Backend scrape targets UP | `sum(up{job="bookstore-backend"})` | Stat |
| HTTP 5xx error rate (%), stat and time series | alert expression, threshold line at 5% | Stat + time series |
| Total HTTP requests served | `sum(http_requests_total{job="bookstore-backend"})` | Stat |

### Part C: Grafana alert rule

Rule **"Bookstore backend HTTP 5xx error rate above 5%"**: Grafana-managed, folder *Online Bookstore*, group `bookstore-backend-errors`, **evaluation interval 30s**, **pending period (for) 2m**, labels `severity=critical`, `service=bookstore-backend`. Source: `monitoring/grafana/provisioning/alerting/bookstore-alerts.yaml`; export: `monitoring/grafana/exports/alert-rules-export.yaml`.

```promql
# A: 5xx error rate in %
((sum(rate(http_requests_total{job="bookstore-backend", status_code=~"5..", route!~"/health|/metrics"}[5m])) or vector(0))
 / clamp_min(sum(rate(http_requests_total{job="bookstore-backend", route!~"/health|/metrics"}[5m])), 0.001)) * 100
# B: application traffic in req/s
sum(rate(http_requests_total{job="bookstore-backend", route!~"/health|/metrics"}[5m])) or vector(0)
# C (condition, Math expression)
$A > 5 && $B > 0.05
```

**How false alerts are avoided:**
1. **Minimum traffic:** condition B requires more than 0.05 req/s (about 15 requests in 5 minutes), so one failed request on an idle system, which would be a 100% error rate, cannot fire the alert.
2. **Probe and scrape noise removed:** `/health` (kubelet probes) and `/metrics` (Prometheus) are excluded, so they neither hide errors nor count as user traffic.
3. **No division by zero:** `clamp_min(..., 0.001)`; `or vector(0)` gives 0% instead of "no data" before any 5xx has occurred; *No data* is mapped to **OK**.
4. **Sustained, not momentary:** the condition must hold for **2 consecutive minutes** (pending period 2m, evaluated every 30s) before the state changes from Pending to Firing.

**Demonstration** (controlled test, `scripts/simulate-5xx.sh`): PostgreSQL is scaled to 0 while about 1 req/s is sent to `/api/books`. The backend stays Running/Ready (its `/health` does not need the database) but returns HTTP 500 for catalogue requests.

```
04:44:05  Normal    (start: postgres scaled to 0, traffic running)
04:45:05  Pending   error rate 100% > 5%, traffic > 0.05 req/s
04:47:02  Firing    condition held for 2 minutes
          scripts/simulate-5xx.sh stop -> postgres back to 1, data intact (PVC)
```

Full log: [docs/evidence/alert-demo.txt](docs/evidence/alert-demo.txt). Email or other notification delivery is not configured (not required).

```bash
bash scripts/simulate-5xx.sh start    # begin the test
bash scripts/simulate-5xx.sh status   # Normal -> Pending -> Firing (about 3 min)
bash scripts/simulate-5xx.sh stop     # recover
```

### Part D: Evidence

| Evidence | Where |
|---|---|
| Metrics endpoint, targets, 3 PromQL results | `docs/evidence/q2-prometheus.txt`, screenshots |
| Dashboard with all panels | `docs/screenshots/`, dashboard export JSON |
| Alert rule and evaluation status | `docs/evidence/alert-demo.txt`, `docs/evidence/q2-alert-status.txt`, screenshots |

Regenerate all command evidence with `bash scripts/collect-evidence.sh`.

## Teardown

```bash
kind delete cluster --name bookstore
```

# Online Bookstore: Kubernetes Deployment and Monitoring (SSED AI316B, Set A)

**Student name:** Arnav Bhardwaj
**Roll number:** 202401100300062
**Fork repository:** https://github.com/ArnavBhardwaj123/SSED-ESE-Set-A

---

## 1. Project overview

This project containerizes the 3-tier Online Bookstore application and deploys it on Kubernetes (Docker Desktop). It then adds monitoring with Prometheus, a Grafana dashboard and a Grafana alert rule.

- **Frontend:** React 18 + Vite app served by Nginx on port 80. Nginx forwards `/api/*` and `/metrics` to the backend Service (`backend:3000`).
- **Backend:** Node.js / Express REST API on port 3000:
  - `/api/books`, `/api/orders`, `/health` and `/metrics` (prom-client)
  - `GET /api/simulate-error`, a demo-only endpoint that returns HTTP 500 so the 5xx alert can be tested in a controlled way
- **Database:** PostgreSQL 16 on port 5432, with its data on a PersistentVolumeClaim (`postgres-pvc`, 1Gi). `PGDATA` points to a sub-directory to avoid the `lost+found` problem.
- **Monitoring:** Prometheus, kube-state-metrics and Grafana in the `monitoring` namespace. Grafana's data source, dashboard and alert rule are all provisioned from files in this repository.

## 2. Architecture

```
Browser / curl
   │
   ▼  (port-forward :30080  |  NodePort 30080  |  Ingress bookstore-ingress)
┌──────────────────────────────────────────────┐
│ frontend (Nginx + React build), 2 replicas   │   Namespace: bookstore
│ /api/* ──► http://backend:3000/api/*         │
└──────────────────────┬───────────────────────┘
                       │ ClusterIP  backend.bookstore.svc.cluster.local:3000
                       ▼
┌──────────────────────────────────────────────┐
│ backend (Node.js / Express + prom-client)    │ ◄── scraped every 15s by Prometheus
│ 2 replicas, /health liveness + readiness     │
└──────────────────────┬───────────────────────┘
                       │ ClusterIP  postgres.bookstore.svc.cluster.local:5432
                       ▼
┌──────────────────────────────────────────────┐
│ postgres (PostgreSQL 16) + PVC 1Gi           │
└──────────────────────────────────────────────┘

Namespace: monitoring
  Prometheus ──► backend Pods (/metrics) + kubelet cAdvisor + kube-state-metrics
  Grafana    ──► "Online Bookstore Monitoring" dashboard + "HTTP 5xx error rate above 5%" alert
```

## 3. Container images and Docker Hub links

| Component | Image | Docker Hub link | Notes |
|---|---|---|---|
| Frontend | `arnavbhardwaj123/bookstore-frontend:1.0.0` | https://hub.docker.com/r/arnavbhardwaj123/bookstore-frontend | Multi-stage: `node:22-alpine` builds, `nginx:1.27-alpine` serves the files and proxies `/api` (about 74 MB) |
| Backend | `arnavbhardwaj123/bookstore-backend:1.0.1` | https://hub.docker.com/r/arnavbhardwaj123/bookstore-backend | `node:22-alpine`, production dependencies only, non-root `node` user, HEALTHCHECK, DB config from environment variables with startup retry |

`1.0.0` was the first backend build. `1.0.1` fixes startup: the server now listens immediately, so `/health` answers the probes while PostgreSQL is still starting.

## 4. Prerequisites

| Tool | Version used |
|---|---|
| Docker Desktop (logged in to Docker Hub) | 4.99 (Engine 29.9) |
| Kubernetes (Docker Desktop, kind provisioner) | v1.36.1 |
| kubectl | v1.36.1 |
| Node.js (only for local development; images use `node:22-alpine`) | 22 or newer |

## 5. Repository structure

```
backend/                Express API, Dockerfile, .dockerignore
frontend/               React app, multi-stage Dockerfile, nginx.conf, .dockerignore
k8s/
  00-namespace.yaml     Namespace bookstore
  01-configmap.yaml     DB_HOST, DB_PORT, DB_NAME, APP_PORT, NODE_ENV
  02-secret.yaml        POSTGRES_USER, POSTGRES_PASSWORD
  03-database-pvc.yaml  postgres-pvc (1Gi, ReadWriteOnce)
  04-database.yaml      PostgreSQL Deployment + ClusterIP Service
  05-backend.yaml       Backend Deployment (2 replicas) + ClusterIP Service
  06-frontend.yaml      Frontend Deployment (2 replicas) + NodePort Service (30080)
  07-ingress.yaml       Ingress: / -> frontend, /api -> backend
  08-hpa.yaml           HPA for the backend (2-5 replicas, 70% CPU)
  monitoring/           Prometheus (with RBAC), kube-state-metrics, Grafana
prometheus/prometheus.yml               Prometheus scrape configuration
grafana/dashboards/                     Dashboard JSON export
grafana/provisioning/datasources/       Prometheus data source
grafana/provisioning/dashboards/        Dashboard provider
grafana/provisioning/alerting/          5xx alert rule
scripts/generate-traffic.sh / .ps1      Demo traffic and controlled 5xx errors
docker-compose.yml                      Optional local test
```

## 6. Step-by-step setup

### Q1: Build, push and deploy the Online Bookstore

**Build and push the images:**

```bash
docker login
docker build -t arnavbhardwaj123/bookstore-backend:1.0.1 ./backend
docker build -t arnavbhardwaj123/bookstore-frontend:1.0.0 ./frontend
docker push arnavbhardwaj123/bookstore-backend:1.0.1
docker push arnavbhardwaj123/bookstore-frontend:1.0.0
```

If the cluster hits the Docker Hub anonymous pull rate limit (HTTP 429), run `docker pull postgres:16-alpine` once with your logged-in Docker. The Docker Desktop cluster then uses the local copy.

**Apply the Kubernetes manifests:**

```bash
kubectl apply -f k8s/
kubectl rollout status deployment/postgres -n bookstore
kubectl rollout status deployment/backend -n bookstore
kubectl rollout status deployment/frontend -n bookstore
```

> **Security note:** `k8s/02-secret.yaml` uses `stringData` with demo-only PostgreSQL credentials for local academic evaluation. Do not use them in production.

How the backend gets its database connection (`k8s/05-backend.yaml`):

```yaml
- name: DATABASE_URL
  value: postgresql://$(DB_USER):$(DB_PASSWORD)@$(DB_HOST):$(DB_PORT)/$(DB_NAME)
# DB_HOST = postgres.bookstore.svc.cluster.local   (ConfigMap, Kubernetes Service DNS)
# DB_USER / DB_PASSWORD                            (Secret)
```

**Verify Q1 resources and the API:**

```bash
kubectl get pods,svc,pvc,ingress,hpa -n bookstore
kubectl port-forward -n bookstore svc/frontend 30080:80

# in another terminal
curl http://localhost:30080/api/books
curl -X POST -H "Content-Type: application/json" -d '{"bookIds":[1]}' http://localhost:30080/api/orders
# -> {"message":"Demo order accepted","bookIds":[1],"orderId":"ORD-..."}
```

**Persistence check** (data survives a database Pod restart):

```bash
kubectl delete pod -n bookstore -l app=postgres
kubectl wait --for=condition=Ready pod -l app=postgres -n bookstore --timeout=120s
curl http://localhost:30080/api/books     # same books as before
```

### Application URL and access options

- **Port-forward** (used on Docker Desktop / Windows): run `kubectl port-forward -n bookstore svc/frontend 30080:80`, then open http://localhost:30080.
- **NodePort:** the frontend Service is a NodePort on 30080 (http://<node-ip>:30080). Docker Desktop's kind provisioner does not publish NodePorts on localhost, which is why port-forward is used there.
- **Ingress:** `bookstore-ingress` (class `nginx`) sends `/` to the frontend and `/api` to the backend. It needs an ingress-nginx controller:
  ```bash
  kubectl apply -f https://raw.githubusercontent.com/kubernetes/ingress-nginx/controller-v1.11.3/deploy/static/provider/cloud/deploy.yaml
  ```

### Q2: Monitoring, dashboard and alerting

**Deploy Prometheus, kube-state-metrics and Grafana.** The config files are loaded from this repository as ConfigMaps:

```bash
kubectl apply -f k8s/monitoring/00-namespace.yaml
kubectl create configmap prometheus-config -n monitoring --from-file=prometheus/prometheus.yml
kubectl create configmap grafana-datasources -n monitoring --from-file=grafana/provisioning/datasources/
kubectl create configmap grafana-dashboard-provider -n monitoring --from-file=grafana/provisioning/dashboards/
kubectl create configmap grafana-alerting -n monitoring --from-file=grafana/provisioning/alerting/
kubectl create configmap grafana-dashboards -n monitoring --from-file=grafana/dashboards/
kubectl apply -f k8s/monitoring/
kubectl get pods -n monitoring
```

**Generate traffic** so the dashboard has data:

```bash
kubectl port-forward -n bookstore svc/frontend 30080:80
BASE_URL=http://localhost:30080 DURATION=180 sh scripts/generate-traffic.sh
# PowerShell: .\scripts\generate-traffic.ps1 -Seconds 180
```

## 7. Prometheus and Grafana access

**Prometheus**

```bash
kubectl port-forward -n monitoring svc/prometheus 30090:9090
```

- URL: http://localhost:30090
- Targets: http://localhost:30090/targets (`bookstore-backend` should show **2/2 UP**)
- Scrape configuration: [`prometheus/prometheus.yml`](prometheus/prometheus.yml)

| Job | What it scrapes |
|---|---|
| `bookstore-backend` | Kubernetes endpoints discovery in namespace `bookstore`, keeping Service `backend`, port `http`. Each backend Pod becomes a target. |
| `kubernetes-cadvisor` | Container CPU and memory metrics from the kubelet, through the API server proxy |
| `kube-state-metrics` | Pod readiness and Deployment replica counts |
| `prometheus` | Prometheus itself |

**Grafana**

```bash
kubectl port-forward -n monitoring svc/grafana 30030:3000
```

- URL: http://localhost:30030
- Username: `admin`, password: `Bookstore2026` (demo-only, in `k8s/monitoring/03-grafana.yaml`)
- Dashboard: http://localhost:30030/d/online-bookstore/online-bookstore-monitoring
- Alert rules: http://localhost:30030/alerting/list
- Dashboard JSON export: [`grafana/dashboards/online-bookstore-monitoring.json`](grafana/dashboards/online-bookstore-monitoring.json)
- Alert rule: [`grafana/provisioning/alerting/bookstore-alerts.yaml`](grafana/provisioning/alerting/bookstore-alerts.yaml)

## 8. Backend metrics

The backend uses `prom-client`:

- `collectDefaultMetrics()` exports process and Node.js metrics, such as `process_cpu_seconds_total`, `process_resident_memory_bytes` and `nodejs_eventloop_lag_seconds`.
- `http_requests_total{method, route, status_code}` is a counter that an Express middleware increments when each response finishes. Unknown paths share the route label `unmatched`, to keep cardinality low.

```bash
curl http://localhost:30080/metrics | grep http_requests_total
```

## 9. PromQL queries and explanations

**HTTP request rate**

```promql
sum(rate(http_requests_total[5m]))
```

`rate()` turns the cumulative counter into an average per-second rate over a 5-minute window, and handles counter resets when Pods restart. `sum()` adds every route, method, status code and Pod together. The result is the backend's total throughput in requests per second. It is never exactly zero, because Prometheus scrapes `/metrics` and the kubelet calls `/health` for the probes.

**HTTP requests grouped by status code**

```promql
sum by (status_code) (http_requests_total)
```

This sums the raw counter per `status_code` and drops labels such as `pod` and `route`. It shows the cumulative number of requests per code since the Pods started (200, 201, 500, …), so you can see how successes compare with client (4xx) and server (5xx) errors.

**Container CPU usage in the bookstore namespace**

```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```

This is the CPU time used per second, in cores, by all application containers in `bookstore` over 5 minutes (0.02 means 2% of one core). `container!=""` drops the Pod-level cgroup series, which would otherwise double-count, and `container!="POD"` drops the pause container.

## 10. Grafana dashboard: "Online Bookstore Monitoring"

| # | Panel | Query | Visualization |
|---|---|---|---|
| 1 | HTTP Request Rate (req/s) | `sum(rate(http_requests_total[5m]))`, plus a per-route breakdown | Time series |
| 2 | HTTP Requests by Status Code | `sum by (status_code) (http_requests_total)` | Bar gauge (2xx green, 4xx orange, 5xx red) |
| 3 | Backend CPU Usage (cores) | `sum by (pod) (rate(container_cpu_usage_seconds_total{namespace="bookstore", container="backend"}[5m]))` | Time series |
| 4 | Backend Pod Availability | `sum(kube_pod_status_ready{namespace="bookstore", pod=~"backend-.*", condition="true"})`, desired replicas, targets UP | Stat |
| 5 | Request Rate by Status Code | `sum by (status_code) (rate(http_requests_total[5m]))` | Stacked time series |
| 6 | HTTP 5xx Error Rate (%) | Same expression as the alert, with a 5% threshold line | Time series |

## 11. Alert rule: "Bookstore API - HTTP 5xx error rate above 5%"

### How it works

The rule is in folder *Online Bookstore*, group `bookstore-backend`. It is evaluated every **1m**, with a **2m** pending period before it fires.

**Query A: 5xx error percentage** (user traffic only)

```promql
(
  (sum(rate(http_requests_total{job="bookstore-backend", route!~"/metrics|/health", status_code=~"5.."}[5m])) or vector(0))
  /
  clamp_min(sum(rate(http_requests_total{job="bookstore-backend", route!~"/metrics|/health"}[5m])) or vector(0), 0.001)
) * 100
```

**Query B: user request rate**

```promql
sum(rate(http_requests_total{job="bookstore-backend", route!~"/metrics|/health"}[5m])) or vector(0)
```

**Condition C (math expression):** `$A > 5 && $B > 0.1`

Labels: `severity=critical`, `service=bookstore-backend`. No-data state is **OK**, error state is **Error**.

### How false alerts are prevented

- **Minimum-traffic guard.** `$B > 0.1` (more than 0.1 req/s, about 30 requests in 5 minutes) means one failed request on an idle service cannot fire the alert. The alert only fires when real traffic sees more than 5% 5xx responses.
- **Background requests are excluded.** `/metrics` scrapes and `/health` probes are left out of both the error rate and the traffic, so they cannot hide real errors.
- **No division by zero.** `clamp_min(..., 0.001)` and `or vector(0)` keep the expression defined (value 0) when there is no traffic or there has been no 5xx yet.
- **Pending period.** The 2m pending period ignores short spikes. The condition must hold for 2 consecutive minutes.

### How to trigger it and see it recover

`GET /api/simulate-error` is a demo-only endpoint that returns HTTP 500.

```bash
# about 30% of requests return 500, for 5.5 minutes
BASE_URL=http://localhost:30080 ERROR_PERCENT=30 DURATION=330 sh scripts/generate-traffic.sh
# PowerShell: .\scripts\generate-traffic.ps1 -ErrorPercent 30 -Seconds 330
```

1. The error rate rises to about 12–15%. After the next evaluation the rule moves **Normal → Pending**.
2. After 2 consecutive minutes above 5%, it moves to **Firing**.
3. Stop the errors and send normal traffic (`ERROR_PERCENT=0`). Once the 5-minute rate falls below 5%, the alert goes back to **Normal**.

## 12. Verification and marking scheme checklist

### Q1 (50 marks)

- [x] Multi-stage frontend Dockerfile (`frontend/Dockerfile`) with an Nginx `/api` proxy (`frontend/nginx.conf`)
- [x] Optimized backend Dockerfile (`backend/Dockerfile`): `node:22-alpine`, `--omit=dev`, non-root `node` user, HEALTHCHECK, `.dockerignore`
- [x] Database connection string from environment variables (`DATABASE_URL`), with startup retry (`backend/src/server.js`)
- [x] Images built, tagged and pushed to Docker Hub (`arnavbhardwaj123/bookstore-frontend:1.0.0`, `arnavbhardwaj123/bookstore-backend:1.0.1`)
- [x] Namespace, Deployments (frontend, backend, PostgreSQL) and ClusterIP Services (backend, postgres)
- [x] Frontend exposed with NodePort (30080) and Ingress (`bookstore-ingress`)
- [x] ConfigMap (`bookstore-config`) and Secret (`bookstore-db-secret`)
- [x] PVC `postgres-pvc` (1Gi, Bound). Data survives a PostgreSQL Pod deletion.
- [x] CPU and memory requests and limits. Backend liveness and readiness probes on `/health`.
- [x] Backend reaches the database through the Service DNS name `postgres.bookstore.svc.cluster.local`
- [x] All Pods Running and Ready, the catalogue loads in the browser, and `POST /api/orders` returns `201 Demo order accepted`

### Q2 (50 marks)

- [x] `/metrics` exposes `http_requests_total{method,route,status_code}` and default process metrics
- [x] Prometheus scrapes the backend Service in namespace `bookstore`. Target `bookstore-backend` is 2/2 **UP**.
- [x] All 3 PromQL queries executed and explained (section 9)
- [x] Grafana data source connected. Dashboard **Online Bookstore Monitoring** has 6 panels, exported as JSON.
- [x] Alert rule configured (1m evaluation, 2m pending, minimum-traffic guard) and shown going **Normal → Pending → Firing → Normal**
- [x] Prometheus configuration, dashboard JSON, alert rule and PromQL queries are in this repository. Screenshots and the full report are submitted on Moodle.

## 13. Problems faced and fixes

| Problem | Cause | Fix |
|---|---|---|
| Frontend could not reach the API in Kubernetes | The starter code called a hard-coded `http://localhost:3000` | The frontend calls `/api` on the same origin, and Nginx proxies it to the `backend` Service |
| Backend Pods kept restarting | The server only listened after the database was ready, so the liveness probe on `/health` failed | Listen immediately and retry the database connection in the background (image `1.0.1`) |
| `postgres` Pod in `ImagePullBackOff` (HTTP 429) | Docker Hub anonymous pull rate limit | Pulled the image with the logged-in Docker client, so the cluster used the local copy |
| NodePort not reachable on localhost | The Docker Desktop kind provisioner does not publish NodePorts | `kubectl port-forward` on the NodePort numbers |

## 14. Cleanup

```bash
kubectl delete namespace bookstore monitoring
kubectl delete clusterrole,clusterrolebinding prometheus kube-state-metrics
```

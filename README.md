# Online Bookstore on Kubernetes: Deployment & Monitoring

**SSED (AI316B), ESE Set A**: Deployment of Fullstack Applications in Kubernetes

| | |
|---|---|
| **Student Name** | Mayan Prajapati |
| **University Roll No.** | 2400291520150 |
| **Forked Repository** | https://github.com/Mayan-git/SSED-ESE-Set-A |
| **Original Repository** | https://github.com/atindeRR/SSED-ESE-Set-A |
| **Cluster** | Kind (Kubernetes v1.37, single node `ssed-control-plane`) |
| **Question Paper** | [docs/QUESTION.md](docs/QUESTION.md) |

---

## Table of Contents

1. [Architecture](#1-architecture)
2. [Repository Structure](#2-repository-structure)
3. [Application URLs](#3-application-urls)
4. [Prerequisites](#4-prerequisites)
5. [Q1 Part A: Docker Containerization](#5-q1-part-a--docker-containerization)
6. [Q1 Part B: Kubernetes Deployment](#6-q1-part-b--kubernetes-deployment)
7. [Q1 Verification](#7-q1-verification)
8. [Q2 Part A: Metrics & Prometheus](#8-q2-part-a--metrics--prometheus)
9. [Q2 Part B: Grafana Dashboard](#9-q2-part-b--grafana-dashboard)
10. [Q2 Part C: Alerting](#10-q2-part-c--alerting)
11. [Q2 Part D: Verification](#11-q2-part-d--verification)
12. [Screenshots](#12-screenshots)
13. [Troubleshooting](#13-troubleshooting)
14. [Cleanup](#14-cleanup)

---

## 1. Architecture

```
                         ┌──────────────────────── namespace: bookstore ────────────────────────┐
  Browser                │                                                                       │
     │  NodePort 30081   │   ┌──────────────┐   /api/*   ┌──────────────┐  postgres:5432  ┌────────────┐
     ├──────────────────►│──►│  frontend x2 │──────────► │  backend x2  │───────────────► │ postgres x1│
     │  or Ingress       │   │ nginx + React│  (Service  │ Node/Express │  (Service DNS)  │  + PVC 1Gi │
     │  bookstore.local  │   └──────────────┘    DNS)    └──────┬───────┘                 └────────────┘
                         │      Service: NodePort       Service: ClusterIP              Service: ClusterIP
                         └────────────────────────────────────┼──────────────────────────────────────────┘
                                                              │ /metrics (scraped every 15s)
                         ┌──────────────── namespace: monitoring ────────────────┐
                         │  Prometheus ◄── kubelet/cAdvisor, kube-state-metrics   │
                         │      │                                                 │
                         │      ▼                                                 │
                         │  Grafana: "Online Bookstore Monitoring" dashboard      │
                         │           + alert "Bookstore Backend High HTTP 5xx"    │
                         └────────────────────────────────────────────────────────┘
```

| Component | Technology | Kubernetes objects |
|---|---|---|
| Frontend | React 18 + Vite, served by nginx 1.27 | Deployment (2 replicas), NodePort Service, Ingress |
| Backend | Node.js 20 + Express + `prom-client` | Deployment (2 replicas), ClusterIP Service, HPA |
| Database | PostgreSQL 16 | Deployment (1 replica, `Recreate`), ClusterIP Service, PVC |
| Config | | ConfigMap `bookstore-config`, Secret `postgres-secret` |
| Monitoring | kube-prometheus-stack (Prometheus, Grafana, kube-state-metrics, node-exporter) | Helm release `monitoring` |

**How requests flow:** The browser loads the React app from nginx. The React code calls a relative `/api/...` path, and nginx proxies it to `http://backend:3000`. The name `backend` is the Kubernetes Service DNS name, so this works without hard-coding any IP addresses. The backend connects to `postgres:5432`, which is also a Service DNS name, using a `DATABASE_URL` built from the ConfigMap and the Secret.

---

## 2. Repository Structure

```
SSED-ESE-Set-A/
├── backend/
│   ├── Dockerfile               # 2-stage, prod deps only, non-root, HEALTHCHECK
│   ├── .dockerignore
│   ├── package.json
│   └── src/server.js            # Express API + Prometheus metrics (prom-client)
├── frontend/
│   ├── Dockerfile               # multi-stage: node build -> nginx runtime
│   ├── .dockerignore
│   ├── nginx.conf               # serves SPA, proxies /api, /health, /metrics -> backend Service
│   ├── index.html
│   ├── vite.config.js
│   └── src/main.jsx, style.css
├── k8s/
│   ├── 00-namespace.yaml        # Namespace "bookstore"
│   ├── 01-configmap.yaml        # DB_HOST, DB_PORT, DB_NAME, PORT
│   ├── 02-secret.yaml           # POSTGRES_USER, POSTGRES_PASSWORD
│   ├── 03-database-pvc.yaml     # 1Gi RWO PVC
│   ├── 04-database.yaml         # PostgreSQL Deployment + ClusterIP Service
│   ├── 05-backend.yaml          # Backend Deployment (probes, limits) + ClusterIP Service
│   ├── 06-frontend.yaml         # Frontend Deployment + NodePort Service (30081)
│   ├── 07-ingress.yaml          # Ingress (host bookstore.local)
│   └── 08-hpa.yaml              # HorizontalPodAutoscaler for backend (optional)
├── prometheus/
│   └── prometheus.yml           # Prometheus scrape configuration
├── monitoring/
│   └── kube-prometheus-values.yaml  # Helm values: scrape job + Grafana + alert rule
├── grafana/
│   └── online-bookstore-dashboard.json  # Grafana dashboard export
├── screenshots/                 # Deployment & monitoring evidence
├── docs/QUESTION.md             # Original question paper
├── docker-compose.yml           # Local smoke test (optional)
└── .env.example
```

---

## 3. Application URLs

| Service | URL | How it is exposed |
|---|---|---|
| **Bookstore frontend** | http://localhost:8080 | `kubectl port-forward svc/frontend 8080:80 -n bookstore` |
| Bookstore frontend (NodePort) | http://&lt;node-ip&gt;:30081 | NodePort Service (minikube: `minikube service frontend -n bookstore --url`) |
| Bookstore frontend (Ingress) | http://bookstore.local | Ingress, when an ingress-nginx controller is installed |
| Books API | http://localhost:8080/api/books | proxied by nginx → backend |
| Orders API | `POST` http://localhost:8080/api/orders | proxied by nginx → backend |
| Health check | http://localhost:8080/health | proxied by nginx → backend |
| Metrics | http://localhost:8080/metrics | proxied by nginx → backend |
| **Prometheus** | http://localhost:9090 | `kubectl port-forward svc/monitoring-kube-prometheus-prometheus 9090:9090 -n monitoring` |
| Prometheus targets | http://localhost:9090/targets | |
| **Grafana** | http://localhost:3001 (login `admin` / `admin123`) | `kubectl port-forward svc/monitoring-grafana 3001:80 -n monitoring` |

---

## 4. Prerequisites

| Tool | Version used |
|---|---|
| Docker Desktop | 29.x |
| kind | v0.33 (or Minikube) |
| kubectl | v1.36 |
| Helm | v4.3 |
| Docker Hub account | for pushing images |

Create a cluster if you don't have one:

```bash
kind create cluster --name ssed
# or:  minikube start --cpus 4 --memory 6g
```

---

## 5. Q1 Part A: Docker Containerization

### 5.1 Backend image: `backend/Dockerfile`

- **Stage 1 (`deps`):** runs `npm install --omit=dev` so that only production dependencies are installed.
- **Stage 2 (runtime):** starts from a clean `node:20-alpine` and copies in only `node_modules`, `package.json` and `src/`.
- Runs as the **non-root** `node` user, includes a `HEALTHCHECK` on `/health`, and sets `NODE_ENV=production`.
- **No credentials are baked into the image.** The PostgreSQL connection string is read from the **`DATABASE_URL` environment variable** at runtime (`new pg.Pool({ connectionString: process.env.DATABASE_URL })`).
- Starts with a retry loop: if PostgreSQL isn't ready yet, the backend retries up to 15 times instead of crash-looping.

### 5.2 Frontend image: `frontend/Dockerfile` (multi-stage)

- **Stage 1 (`build`):** `node:20-alpine` runs `npm install` and `npm run build` to produce the static `dist/` folder.
- **Stage 2 (runtime):** `nginx:1.27-alpine` serves `dist/` with the custom `nginx.conf`. Node.js and the source code are not included in the final image.
- `VITE_API_URL` defaults to empty, so the app calls the relative path `/api/...` and nginx proxies it to the `backend` Service. This means the same image works on any cluster or URL.

### 5.3 Build, tag and push

```bash
export DOCKERHUB_USER=mayan14
docker login

docker build -t $DOCKERHUB_USER/bookstore-backend:1.0.0  ./backend
docker build -t $DOCKERHUB_USER/bookstore-frontend:1.0.0 ./frontend
docker tag  $DOCKERHUB_USER/bookstore-backend:1.0.0  $DOCKERHUB_USER/bookstore-backend:latest
docker tag  $DOCKERHUB_USER/bookstore-frontend:1.0.0 $DOCKERHUB_USER/bookstore-frontend:latest

docker push $DOCKERHUB_USER/bookstore-backend:1.0.0
docker push $DOCKERHUB_USER/bookstore-backend:latest
docker push $DOCKERHUB_USER/bookstore-frontend:1.0.0
docker push $DOCKERHUB_USER/bookstore-frontend:latest
```

| Image | Size (compressed) | Registry link |
|---|---|---|
| `mayan14/bookstore-backend:1.0.0` | ~50 MB | https://hub.docker.com/r/mayan14/bookstore-backend |
| `mayan14/bookstore-frontend:1.0.0` | ~21 MB | https://hub.docker.com/r/mayan14/bookstore-frontend |

> The manifests in `k8s/05-backend.yaml` and `k8s/06-frontend.yaml` reference these image names.

*(Optional local smoke test before Kubernetes: `docker compose up --build`, then open http://localhost:8080.)*

---

## 6. Q1 Part B: Kubernetes Deployment

### 6.1 Deploy

```bash
kubectl apply -f k8s/
kubectl -n bookstore rollout status deploy/postgres
kubectl -n bookstore rollout status deploy/backend
kubectl -n bookstore rollout status deploy/frontend
```

> **kind only:** if you want to use locally built images without pulling from Docker Hub, run
> `kind load docker-image $DOCKERHUB_USER/bookstore-backend:1.0.0 $DOCKERHUB_USER/bookstore-frontend:1.0.0 --name ssed`

### 6.2 How each requirement is met

| # | Requirement | Where / how |
|---|---|---|
| 1 | Namespace `bookstore` | `k8s/00-namespace.yaml` |
| 2 | Deployments for frontend, backend, PostgreSQL | `06-frontend.yaml`, `05-backend.yaml`, `04-database.yaml` |
| 3 | ClusterIP Services for backend and PostgreSQL | `backend:3000` and `postgres:5432`, both `type: ClusterIP` |
| 4 | Frontend exposed via Ingress / NodePort | NodePort `30081` in `06-frontend.yaml` and Ingress `bookstore.local` in `07-ingress.yaml` |
| 5 | ConfigMap (DB host, DB name, app port) | `bookstore-config`: `DB_HOST=postgres`, `DB_PORT=5432`, `DB_NAME=bookstore`, `PORT=3000` |
| 6 | Secret (PostgreSQL user & password) | `postgres-secret`: `POSTGRES_USER`, `POSTGRES_PASSWORD` (type `Opaque`) |
| 7 | PVC for PostgreSQL | `postgres-pvc` (1Gi, RWO), mounted at `/var/lib/postgresql/data` and using `PGDATA` in a subfolder |
| 8 | CPU/memory requests & limits | backend `100m/128Mi` → `500m/256Mi`; frontend `50m/64Mi` → `250m/128Mi`; postgres `100m/256Mi` → `500m/512Mi` |
| 9 | Backend liveness & readiness probes on `/health` | `httpGet /health` for liveness, readiness and startup probes |
| 10 | Service DNS for backend → DB | `DATABASE_URL=postgresql://$(DB_USER):$(DB_PASSWORD)@$(DB_HOST):$(DB_PORT)/$(DB_NAME)`, where `DB_HOST=postgres` resolves to `postgres.bookstore.svc.cluster.local` |
| 11 | Frontend lists books & places order | nginx proxies `/api` to `backend` (Service DNS). See [§7](#7-q1-verification) |

**Design notes**

- **`DATABASE_URL` is built at runtime.** Kubernetes `$(VAR)` substitution combines the non-secret host, port and name from the ConfigMap with the username and password from the Secret, so the password never appears in the ConfigMap or the image.
- **PostgreSQL uses `strategy: Recreate`.** The volume is `ReadWriteOnce`, so two database pods must never run at the same time.
- **The backend has a `startupProbe`** (up to 150 s). The liveness probe can't restart the pod while it is still waiting for PostgreSQL on first boot.
- **The backend pods have `prometheus.io/*` annotations,** and the Prometheus job discovers them through the `backend` Service endpoints, so every replica is scraped.

---

## 7. Q1 Verification

```bash
kubectl get pods -n bookstore
kubectl get svc  -n bookstore
kubectl get pvc  -n bookstore
```

Actual output from the deployment:

```
NAME                           READY   STATUS    RESTARTS   AGE
pod/backend-xxxxxxxxxx-xxxxx   1/1     Running   0          5m
pod/backend-xxxxxxxxxx-xxxxx   1/1     Running   0          5m
pod/frontend-d7d97b567-jhlwq   1/1     Running   0          8m
pod/frontend-d7d97b567-nhm8d   1/1     Running   0          8m
pod/postgres-65967cb9c-2h2bz   1/1     Running   0          8m

NAME               TYPE        CLUSTER-IP      EXTERNAL-IP   PORT(S)        AGE
service/backend    ClusterIP   10.96.42.211    <none>        3000/TCP       8m
service/frontend   NodePort    10.96.239.150   <none>        80:30081/TCP   8m
service/postgres   ClusterIP   10.96.28.20     <none>        5432/TCP       8m

NAME                                 STATUS   VOLUME                                     CAPACITY   ACCESS MODES   STORAGECLASS
persistentvolumeclaim/postgres-pvc   Bound    pvc-5040b4bd-b723-4f45-937f-528cdb853d20   1Gi        RWO            standard
```

### Test the application

```bash
kubectl -n bookstore port-forward svc/frontend 8080:80
# open http://localhost:8080 and click "Place demo order"
```

**List books:** `curl http://localhost:8080/api/books`
```json
[{"id":1,"title":"The Kubernetes Book","author":"Nigel Poulton","price":"29.99", ...},
 {"id":2,"title":"Designing Data-Intensive Applications","author":"Martin Kleppmann","price":"45.00", ...}]
```

**Place demo order:** `curl -X POST -H "Content-Type: application/json" -d '{"bookIds":[1]}' http://localhost:8080/api/orders`
```json
{"message":"Demo order accepted","bookIds":[1],"orderId":"ORD-1797567809947"}
```
HTTP status: **201 Created**

**Health:** `curl http://localhost:8080/health` returns `{"status":"ok"}`

### Persistence check (PVC)

```bash
# add a book
curl -X POST -H "Content-Type: application/json" \
     -d '{"title":"Kubernetes Up & Running","author":"Burns, Beda, Hightower","price":39.99}' \
     http://localhost:8080/api/books
# delete the database pod; the Deployment recreates it on the same PVC
kubectl -n bookstore delete pod -l app=postgres
kubectl -n bookstore rollout status deploy/postgres
curl http://localhost:8080/api/books     # the new book is still there
```

---

## 8. Q2 Part A: Metrics & Prometheus

### 8.1 Backend instrumentation

The backend already uses **`prom-client`** (`backend/src/server.js`):

- `client.collectDefaultMetrics()` provides **process metrics** such as `process_cpu_seconds_total`, `process_resident_memory_bytes`, `nodejs_eventloop_lag_seconds` and `nodejs_heap_size_used_bytes`.
- A custom counter `http_requests_total{method, route, status_code}` is incremented by an Express middleware on every response.
- **Container metrics** (`container_cpu_usage_seconds_total`, `container_memory_working_set_bytes`) come from kubelet/cAdvisor, and **pod state** (`kube_pod_status_ready`, `kube_deployment_status_replicas_ready`) comes from kube-state-metrics.

Evidence: `curl http://localhost:8080/metrics`
```
# HELP http_requests_total Total HTTP requests
# TYPE http_requests_total counter
http_requests_total{method="GET",route="/health",status_code="200"} 5
http_requests_total{method="GET",route="/api/books",status_code="200"} 1
http_requests_total{method="POST",route="/api/orders",status_code="201"} 1
process_cpu_seconds_total 0.735588
...
```

### 8.2 Install Prometheus + Grafana (kube-prometheus-stack)

```bash
helm install monitoring oci://ghcr.io/prometheus-community/charts/kube-prometheus-stack \
  -n monitoring --create-namespace -f monitoring/kube-prometheus-values.yaml --wait
# (alternative: helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
#               helm install monitoring prometheus-community/kube-prometheus-stack ...)

# load the dashboard into Grafana (sidecar picks up ConfigMaps labelled grafana_dashboard=1)
kubectl -n monitoring create configmap bookstore-dashboard \
  --from-file=online-bookstore-dashboard.json=grafana/online-bookstore-dashboard.json
kubectl -n monitoring label configmap bookstore-dashboard grafana_dashboard=1
```

### 8.3 Scrape configuration

The file `prometheus/prometheus.yml` holds the scrape job. The same job is passed to the operator-managed Prometheus through `additionalScrapeConfigs` in `monitoring/kube-prometheus-values.yaml`:

```yaml
- job_name: bookstore-backend
  metrics_path: /metrics
  kubernetes_sd_configs:
    - role: endpoints
      namespaces: { names: [bookstore] }   # only the bookstore namespace
  relabel_configs:
    - source_labels: [__meta_kubernetes_service_name]
      regex: backend                        # only the "backend" Service
      action: keep
    - source_labels: [__meta_kubernetes_endpoint_port_name]
      regex: http
      action: keep
    - { source_labels: [__meta_kubernetes_namespace], target_label: namespace }
    - { source_labels: [__meta_kubernetes_pod_name],  target_label: pod }
```

Prometheus finds the backend through the endpoints of the **`backend` Service in the `bookstore` namespace**. Each backend pod (2 replicas, more if the HPA scales up) becomes its own target at `<podIP>:3000/metrics`, scraped every 15 s.

### 8.4 Verify target is UP

```bash
kubectl -n monitoring port-forward svc/monitoring-kube-prometheus-prometheus 9090:9090
```
Open http://localhost:9090/targets. The `bookstore-backend` job should show **2/2 UP**. You can also run the query `up{job="bookstore-backend"}`, which returns `1` for each pod.

### 8.5 PromQL queries & interpretation

> Note: Prometheus scrapes `/metrics` itself, and those scrape requests are counted too, so `http_requests_total` is never zero. Generate some real traffic first:
> `for i in $(seq 1 200); do curl -s localhost:8080/api/books >/dev/null; curl -s -XPOST -H 'Content-Type: application/json' -d '{"bookIds":[1]}' localhost:8080/api/orders >/dev/null; done`

**Query 1: HTTP request rate**
```promql
sum(rate(http_requests_total[5m]))
```
`rate()` takes the per-second increase of the `http_requests_total` counter for each series, averaged over the last 5 minutes. It also handles counter resets when a pod restarts. `sum()` adds up all routes, status codes and pods. The result is the **total requests per second served by the backend**, i.e. the overall traffic level. For example, a value of `0.8` means about 48 requests per minute.

**Query 2: HTTP requests grouped by status code**
```promql
sum by (status_code) (http_requests_total)
```
This adds up the raw cumulative counter for each `status_code` across all pods and routes. The result has one series per code (`200`, `201`, `400`, `500`, ...) showing the **total number of requests with that status since the pods started**. Comparing `5xx` against `2xx` shows how healthy the service is. Because the counter is cumulative, it resets when a pod restarts. For a per-second breakdown, use `sum by (status_code) (rate(http_requests_total[5m]))`, which is also on the dashboard.

**Query 3: CPU usage for containers in the bookstore namespace**
```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```
`container_cpu_usage_seconds_total` is a cAdvisor counter that measures CPU-seconds consumed. Its `rate()` is the number of **CPU cores in use**. The filter `container!=""` drops the pod-level aggregate series, and `container!="POD"` drops the pause/sandbox container, so nothing is counted twice. The result is the total CPU used by the frontend, backend and postgres containers. For example, `0.015` means 15 millicores, which is 1.5% of one core. Compare it with the requests and limits from §6.2.

| Query | Screenshot |
|---|---|
| Query 1 | `screenshots/q2-promql-1-request-rate.png` |
| Query 2 | `screenshots/q2-promql-2-status-code.png` |
| Query 3 | `screenshots/q2-promql-3-cpu.png` |

---

## 9. Q2 Part B: Grafana Dashboard

```bash
kubectl -n monitoring port-forward svc/monitoring-grafana 3001:80
```
Open http://localhost:3001 and log in with `admin` / `admin123`. Go to **Dashboards → Online Bookstore Monitoring**.

**Data source:** the Prometheus data source (UID `prometheus`, URL `http://monitoring-kube-prometheus-prometheus.monitoring:9090`) is provisioned automatically by the Helm chart. You can check it under *Connections → Data sources → Prometheus → Save & test*.

**Dashboard export:** [`grafana/online-bookstore-dashboard.json`](grafana/online-bookstore-dashboard.json). To import it manually: *Dashboards → New → Import → Upload JSON*.

| # | Panel title | Visualization | Query |
|---|---|---|---|
| 1 | **HTTP Request Rate (req/s)** | Time series | `sum(rate(http_requests_total[5m]))` (+ per route) |
| 2 | **HTTP Requests by Status Code (total)** | Bar gauge (2xx green, 4xx orange, 5xx red) | `sum by (status_code) (http_requests_total)` |
| 2b | HTTP Request Rate by Status Code | Stacked time series | `sum by (status_code) (rate(http_requests_total[5m]))` |
| 2c | HTTP 5xx Error Rate (%) | Time series with 5% threshold line | same expression as the alert rule |
| 3 | **Backend CPU Usage (cores)** | Time series, one line per pod, plus namespace total | `sum by (pod) (rate(container_cpu_usage_seconds_total{namespace="bookstore",container="backend"}[5m]))` and Query 3 |
| 4 | **Backend Pods Ready / Desired** | Stat (red if 0) | `kube_deployment_status_replicas_ready{namespace="bookstore",deployment="backend"}` and `kube_deployment_spec_replicas{...}` |
| 4b | Backend Pod Readiness | State timeline (Ready/Not Ready) | `kube_pod_status_ready{namespace="bookstore",pod=~"backend-.*",condition="true"}` |
| 5 | Backend Scrape Target (up) | Stat (UP/DOWN) | `up{job="bookstore-backend"}` |

---

## 10. Q2 Part C: Alerting

The alert rule is **provisioned as code** in `monitoring/kube-prometheus-values.yaml` (`grafana.alerting.rules.yaml`). It appears in Grafana under **Alerting → Alert rules → Online Bookstore / bookstore-alerts**.

| Setting | Value |
|---|---|
| **Rule name** | `Bookstore Backend High HTTP 5xx Error Rate` |
| Folder / group | `Online Bookstore` / `bookstore-alerts` |
| **Evaluation interval** | every **30s** (group interval) |
| **Pending period (`for`)** | **2m**, so the condition must hold for 2 consecutive minutes |
| Labels | `severity=critical`, `team=bookstore` |
| No data state | `OK` |

**Queries and condition**

```promql
# A: 5xx error percentage (user traffic only)
(
  sum(rate(http_requests_total{job="bookstore-backend", route!="/metrics", status_code=~"5.."}[5m]))
  /
  clamp_min(sum(rate(http_requests_total{job="bookstore-backend", route!="/metrics"}[5m])), 0.001)
) * 100

# B: user request rate (minimum-traffic guard)
sum(rate(http_requests_total{job="bookstore-backend", route!="/metrics"}[5m]))
```
`ERR_PCT = last(A)`, `REQ_RATE = last(B)`, **`ALERT = $ERR_PCT > 5 && $REQ_RATE > 0.05`**

**How false alerts are avoided**

1. **Minimum-traffic condition:** the alert only fires when the user request rate is above **0.05 req/s** (about 3 requests per minute). With very little traffic, a single failed request could otherwise push the percentage to 50% or 100%.
2. **`clamp_min(..., 0.001)`:** stops a division by zero (`NaN`/`+Inf`) when no requests are being served.
3. **`route!="/metrics"`:** Prometheus's own scrapes always return 200. If they were counted, they would add fake "healthy" traffic and hide real errors when there are few users.
4. **`for: 2m` plus `noDataState: OK`:** a short spike, or having no data at all, does not trigger the alert.

### Demonstrating the alert (controlled test)

The backend has a test-only endpoint, `GET /api/simulate-error`, that always returns **HTTP 500**.

```bash
kubectl -n bookstore port-forward svc/frontend 8080:80   # if not already running

# generate ~50% 5xx traffic for ~4 minutes
for i in $(seq 1 240); do
  curl -s -o /dev/null localhost:8080/api/books
  curl -s -o /dev/null localhost:8080/api/simulate-error
  sleep 1
done
```

What you will see in Grafana (*Alerting → Alert rules*):

| Time | Rule state |
|---|---|
| t = 0 | **Normal** |
| about 30-60 s | **Pending**: error % is above 5 and traffic is above 0.05 req/s |
| after 2 more minutes | **Firing** |
| a few minutes after the loop stops | back to **Normal** (the 5m rate window drains, and the traffic guard drops below the threshold) |

Over the same period, the dashboard panel *HTTP 5xx Error Rate (%)* crosses the red 5% line and the `500` bar appears in *HTTP Requests by Status Code*.

---

## 11. Q2 Part D: Verification

| Check | How | Evidence |
|---|---|---|
| Metrics endpoint | `curl localhost:8080/metrics` | `screenshots/q2-metrics-endpoint.png` |
| Prometheus target UP | http://localhost:9090/targets shows `bookstore-backend (2/2 up)` | `screenshots/q2-prometheus-targets.png` |
| PromQL queries | Prometheus → Graph/Table | `screenshots/q2-promql-*.png` |
| Dashboard panels with data | Grafana → *Online Bookstore Monitoring* | `screenshots/q2-grafana-dashboard.png` |
| Alert rule config | Grafana → Alerting → rule details | `screenshots/q2-alert-rule.png` |
| Alert evaluation (Pending/Firing) | during the simulate-error loop | `screenshots/q2-alert-firing.png` |

---

## 12. Screenshots

| File | Shows |
|---|---|
| `screenshots/q1-docker-images.png` | `docker images` + Docker Hub repositories |
| `screenshots/q1-kubectl-get-all.png` | `kubectl get pods,svc,pvc -n bookstore` |
| `screenshots/q1-frontend-catalogue.png` | Bookstore UI with books loaded |
| `screenshots/q1-demo-order.png` | "Demo order accepted" after clicking *Place demo order* |
| `screenshots/q2-metrics-endpoint.png` | `/metrics` output |
| `screenshots/q2-prometheus-targets.png` | Targets page, `bookstore-backend` UP |
| `screenshots/q2-promql-1-request-rate.png` | Query 1 result |
| `screenshots/q2-promql-2-status-code.png` | Query 2 result |
| `screenshots/q2-promql-3-cpu.png` | Query 3 result |
| `screenshots/q2-grafana-dashboard.png` | Full dashboard with data |
| `screenshots/q2-alert-rule.png` | Alert rule configuration |
| `screenshots/q2-alert-firing.png` | Alert in Pending/Firing state |

---

## 13. Troubleshooting

| Symptom | Fix |
|---|---|
| `nodePort: 30081 already allocated` | change `nodePort` in `k8s/06-frontend.yaml` or remove the line |
| Pods `ErrImagePull` | push the images to Docker Hub, or on kind run `kind load docker-image ...` |
| Backend restarting | `kubectl -n bookstore logs deploy/backend`; check `postgres` is Ready and the Secret values |
| PVC `Pending` | the cluster has no default StorageClass; `kubectl get sc` |
| UI says "Could not load books" | `kubectl -n bookstore get endpoints backend`; make sure the backend pods are Ready |
| Target missing in Prometheus | `kubectl -n monitoring get secret prometheus-monitoring-kube-prometheus-prometheus -o yaml`; check the Helm values were applied |
| Dashboard not visible | check that the ConfigMap has the label `grafana_dashboard=1`, or import the JSON manually |
| `helm repo add` times out | use the OCI chart `oci://ghcr.io/prometheus-community/charts/kube-prometheus-stack` |

---

## 14. Cleanup

```bash
helm uninstall monitoring -n monitoring
kubectl delete namespace monitoring
kubectl delete -f k8s/
```

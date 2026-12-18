# Online Bookstore — Kubernetes Deployment and Monitoring (SSED ESE Set A)

| Field | Details |
|---|---|
| **Project Title** | Deployment and Monitoring of an Online Bookstore |
| **Student Name** | HIMANI BHATT |
| **University Roll Number** | 202401100300122 |
| **Batch / Section** | CSEAI-B |
| **Course** | SSED (AI316B) |
| **Examination** | ESE Set A |
| **Forked GitHub Repository** | https://github.com/Himani-0/SSED-ESE-Set-A |
| **Implementation Branch** | `ese-set-a-submission` |
| **Pull Request URL** | https://github.com/atindeRR/SSED-ESE-Set-A/pull/158 |
| **Original Question Paper** | [QUESTION-PAPER.md](./QUESTION-PAPER.md) |

---

## 1. Project Overview

This project containerizes, deploys, and monitors the **Online Bookstore** full-stack application on Kubernetes (Minikube on macOS Apple Silicon ARM64). It completes both **Q1 (Containerization & Kubernetes Deployment)** and **Q2 (Prometheus Monitoring, Grafana Dashboarding & Alerting)** using the supplied React + Vite frontend, Node.js + Express backend, and PostgreSQL database.

Key capabilities implemented and verified:
- **Multi-stage Docker containerization** for the React/Vite frontend served via Nginx with same-origin `/api/` reverse proxying, and a lightweight production Node.js backend image.
- **Multi-architecture images** (`linux/arm64` and `linux/amd64`) published to Docker Hub.
- **Kubernetes deployment** in the `bookstore` namespace with ConfigMap, Secret, PersistentVolumeClaim (`Bound`), ClusterIP and NodePort Services, CPU/memory requests & limits, and `/health` liveness & readiness probes.
- **PostgreSQL persistence** verified across Pod deletion and recreation without data loss.
- **Prometheus monitoring** in the `monitoring` namespace scraping the backend `/metrics` endpoint, `kube-state-metrics`, and Kubernetes `cAdvisor` container metrics.
- **Grafana dashboard (`Online Bookstore Monitoring`)** with four live panels and a provisioned **Bookstore High HTTP 5xx Error Rate** alert rule (`> 5%` for `2m` with minimum-traffic safeguard), demonstrated end-to-end across `Normal` → `Pending` → `Firing` → `Normal` recovery.

---

## 2. Architecture Diagram

```text
                        ┌──────────────────────────────────────────────────────────┐
                        │                 Local Host (macOS ARM64)                 │
                        │  Browser / curl                                          │
                        │   ├─ Bookstore App : http://127.0.0.1:8088 (port-fwd)   │
                        │   ├─ Prometheus UI : http://127.0.0.1:9090 (port-fwd)   │
                        │   └─ Grafana UI    : http://127.0.0.1:3001 (port-fwd)   │
                        └───────────────┬──────────────────┬───────────────┬───────┘
                                        │                  │               │
┌───────────────────────────────────────▼──────────────────┼───────────────┼───────┐
│ Kubernetes Cluster (Minikube v1.39.0 / k8s v1.37.0)      │               │       │
│                                                          │               │       │
│  ┌────────────────────────────────────────────────────┐  │               │       │
│  │ Namespace: bookstore                               │  │               │       │
│  │                                                    │  │               │       │
│  │  User ──▶ Service: frontend (NodePort :30080 / :80)│  │               │       │
│  │              │                                     │  │               │       │
│  │              ▼                                     │  │               │       │
│  │         Deployment: frontend (Nginx + React SPA)   │  │               │       │
│  │              │ /api/* reverse proxy                │  │               │       │
│  │              ▼                                     │  │               │       │
│  │         Service: backend (ClusterIP :3000)         │  │               │       │
│  │              │                                     │  │               │       │
│  │              ▼                                     │  │               │       │
│  │         Deployment: backend (Node.js/Express) ─────┼──┼─── /metrics ──┤       │
│  │              │  ConfigMap: bookstore-config        │  │   (scraped)   │       │
│  │              │  Secret: postgres-secret            │  │               │       │
│  │              ▼                                     │  │               │       │
│  │         Service: postgres (ClusterIP :5432)        │  │               │       │
│  │              │                                     │  │               │       │
│  │              ▼                                     │  │               │       │
│  │         Deployment: postgres (postgres:16-alpine)  │  │               │       │
│  │              │                                     │  │               │       │
│  │              ▼                                     │  │               │       │
│  │         PVC: postgres-pvc (1Gi RWO, Bound)         │  │               │       │
│  └────────────────────────────────────────────────────┘  │               │       │
│                                                          ▼               ▼       │
│  ┌────────────────────────────────────────────────────────────────────────────┐  │
│  │ Namespace: monitoring                                                      │  │
│  │                                                                            │  │
│  │  Kubelet/cAdvisor ──▶ Prometheus (:9090) ──▶ Grafana (:3000)               │  │
│  │  kube-state-metrics ──┘   (15s scrape)        ├─ Dashboard (4 Panels)      │  │
│  │                                               └─ Alert Rule (5xx > 5%, 2m) │  │
│  └────────────────────────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Technology Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 18, Vite 5, Nginx 1.27 Alpine |
| **Backend** | Node.js 20 Alpine, Express 4, `pg`, `prom-client` |
| **Database** | PostgreSQL 16 Alpine (`PersistentVolumeClaim`) |
| **Containerization** | Docker, Docker Buildx (`linux/arm64`, `linux/amd64`) |
| **Container Registry** | Docker Hub (`himanibhatt07`) |
| **Orchestration** | Kubernetes `v1.37.0` (Minikube `v1.39.0`, Docker driver) |
| **Monitoring** | Prometheus `v2.55.1`, `kube-state-metrics` `v2.13.0`, Kubernetes cAdvisor |
| **Visualization & Alerting** | Grafana `11.3.0` (Unified Alerting) |

---

## 4. Prerequisites

- Docker Desktop (with Buildx enabled)
- `kubectl` CLI
- Minikube (`minikube v1.39.0+`)
- Git
- Node.js 20+ (optional, for local development)

---

## 5. Repository Structure

```text
SSED-ESE-Set-A/
├── backend/
│   ├── .dockerignore
│   ├── Dockerfile
│   ├── package.json
│   ├── package-lock.json
│   └── src/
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
│   ├── 00-namespace.yaml
│   ├── 01-configmap.yaml
│   ├── 02-secret.example.yaml
│   ├── 03-database-pvc.yaml
│   ├── 04-database.yaml
│   ├── 05-backend.yaml
│   ├── 06-frontend.yaml
│   └── 08-hpa.yaml
├── prometheus/
│   └── prometheus.yml
├── monitoring/
│   ├── kube-state-metrics.yaml
│   ├── prometheus-k8s.yaml
│   ├── grafana-k8s.yaml
│   └── grafana/
│       ├── dashboard.json
│       └── alert-rules.yaml
├── screenshots/
│   ├── Q1/
│   ├── Q2/
│   └── submission/
├── evidence/
│   └── *.log
├── docs/
│   ├── SSED-ESE-Set-A-Report.md
│   └── SSED-ESE-Set-A-Report.pdf
├── .env.example
├── .gitignore
├── docker-compose.yml
├── QUESTION-PAPER.md
└── README.md
```

---

## 6. Docker Build Instructions & Registry URLs

### Published Images

| Component | Image Name & Tag | Registry URL | Architectures |
|---|---|---|---|
| **Frontend** | `himanibhatt07/bookstore-frontend:v1.0.0` (also `:latest`) | https://hub.docker.com/r/himanibhatt07/bookstore-frontend | `linux/arm64`, `linux/amd64` |
| **Backend** | `himanibhatt07/bookstore-backend:v1.0.1` (also `:latest`) | https://hub.docker.com/r/himanibhatt07/bookstore-backend | `linux/arm64`, `linux/amd64` |

### Build & Multi-Arch Push Commands

```bash
# Local builds (for local inspection)
docker build -t himanibhatt07/bookstore-frontend:v1.0.0 -t himanibhatt07/bookstore-frontend:latest ./frontend
docker build -t himanibhatt07/bookstore-backend:v1.0.1 -t himanibhatt07/bookstore-backend:latest ./backend

# Multi-architecture build and push to Docker Hub
docker buildx build --platform linux/arm64,linux/amd64 \
  -t himanibhatt07/bookstore-frontend:v1.0.0 \
  -t himanibhatt07/bookstore-frontend:latest \
  --push ./frontend

docker buildx build --platform linux/arm64,linux/amd64 \
  -t himanibhatt07/bookstore-backend:v1.0.1 \
  -t himanibhatt07/bookstore-backend:latest \
  --push ./backend

# Verify published multi-arch manifests
docker buildx imagetools inspect himanibhatt07/bookstore-frontend:v1.0.0
docker buildx imagetools inspect himanibhatt07/bookstore-backend:v1.0.1
```

---

## 7. Kubernetes Cluster Setup & Deployment

### Cluster Verification

```bash
minikube start
kubectl cluster-info
kubectl get nodes -o wide
kubectl config current-context
```

### Configuration & Secret Setup

Non-sensitive configuration is stored in [`k8s/01-configmap.yaml`](./k8s/01-configmap.yaml) (`PORT=3000`, `POSTGRES_HOST=postgres`, `POSTGRES_PORT=5432`, `POSTGRES_DB=bookstore`). Real database credentials are **never committed to Git**. Create the Secret directly before deploying PostgreSQL or use [`k8s/02-secret.example.yaml`](./k8s/02-secret.example.yaml) as a local template:

```bash
kubectl apply -f k8s/00-namespace.yaml
kubectl apply -f k8s/01-configmap.yaml

kubectl create secret generic postgres-secret \
  --namespace bookstore \
  --from-literal=POSTGRES_USER=bookstore \
  --from-literal=POSTGRES_PASSWORD="$(openssl rand -hex 16)"
```

### Deploy Application Manifests

```bash
kubectl apply -f k8s/03-database-pvc.yaml
kubectl apply -f k8s/04-database.yaml
kubectl rollout status deployment/postgres -n bookstore

kubectl apply -f k8s/05-backend.yaml
kubectl rollout status deployment/backend -n bookstore

kubectl apply -f k8s/06-frontend.yaml
kubectl rollout status deployment/frontend -n bookstore
```

### PostgreSQL Persistence Details

- [`k8s/03-database-pvc.yaml`](./k8s/03-database-pvc.yaml) requests `1Gi` (`ReadWriteOnce`) using Minikube's default `standard` StorageClass, and binds to a PersistentVolume (`STATUS: Bound`).
- [`k8s/04-database.yaml`](./k8s/04-database.yaml) mounts `postgres-pvc` at `/var/lib/postgresql/data` with `PGDATA=/var/lib/postgresql/data/pgdata` to keep database files in a dedicated subdirectory.
- Persistence was verified by adding a test book (`Kubernetes Patterns`) and demo orders, deleting the `postgres` Pod (`kubectl delete pod -n bookstore -l app=postgres`), waiting for Kubernetes to recreate it, and confirming all books and orders remained intact while `backend` maintained `0` restarts.

---

## 8. Access URLs & Port-Forwarding

> **Note:** All `http://127.0.0.1:*` URLs below are **locally accessible** via `kubectl port-forward` from the host machine (macOS Minikube Docker driver runs inside a Docker network, so `port-forward` provides reliable host browser access alongside `NodePort`).

| Service | Local Access URL | Kubernetes Service / Port | Port-Forward Command |
|---|---|---|---|
| **Online Bookstore** | http://127.0.0.1:8088 | `bookstore/frontend` (`NodePort 30080`) | `kubectl port-forward -n bookstore svc/frontend 8088:80 --address 127.0.0.1` |
| **Prometheus UI** | http://127.0.0.1:9090 | `monitoring/prometheus` (`NodePort 30090`) | `kubectl port-forward -n monitoring svc/prometheus 9090:9090 --address 127.0.0.1` |
| **Grafana UI** | http://127.0.0.1:3001 | `monitoring/grafana` (`NodePort 30300`) | `kubectl port-forward -n monitoring svc/grafana 3001:3000 --address 127.0.0.1` |

*(Default Grafana login for local evaluation: `admin` / `admin`.)*

---

## 9. API Endpoints & Verification Commands

### Backend API Endpoints

| Method | Path | Description |
|---|---|---|
| `GET` | `/health` | Verifies PostgreSQL connectivity (`SELECT 1`), returns `200` `{"status":"ok","database":"connected"}` |
| `GET` | `/api/books` | Lists all books ordered by `id` |
| `GET` | `/api/books/:id` | Returns details of a single book |
| `POST` | `/api/books` | Inserts a new book (`title`, `author`, `price`) |
| `GET` | `/api/orders` | Lists persisted demo orders |
| `POST` | `/api/orders` | Persists a demo order (`{"bookIds":[1]}`) and returns `201` with `orderId` |
| `GET` | `/metrics` | Exposes Prometheus metrics (`http_requests_total`, `process_cpu_seconds_total`, `process_resident_memory_bytes`, etc.) |

### Verification Commands

```bash
kubectl get nodes -o wide
kubectl get all,pvc,configmap,secrets -n bookstore
kubectl describe deployments -n bookstore

curl -i http://127.0.0.1:8088/health
curl -i http://127.0.0.1:8088/api/books
curl -i -X POST http://127.0.0.1:8088/api/orders \
  -H "Content-Type: application/json" \
  -d '{"bookIds":[1]}'
curl -s http://127.0.0.1:8088/api/orders
curl -s http://127.0.0.1:8088/metrics | head -n 30
```

---

## 10. Prometheus Monitoring & Mandatory PromQL Queries

### Deploying Monitoring Stack

```bash
kubectl apply -f monitoring/prometheus-k8s.yaml
kubectl apply -f monitoring/kube-state-metrics.yaml

kubectl create configmap grafana-dashboards -n monitoring \
  --from-file=dashboard.json=monitoring/grafana/dashboard.json \
  --dry-run=client -o yaml | kubectl apply -f -

kubectl create configmap grafana-alerting -n monitoring \
  --from-file=alert-rules.yaml=monitoring/grafana/alert-rules.yaml \
  --dry-run=client -o yaml | kubectl apply -f -

kubectl apply -f monitoring/grafana-k8s.yaml
kubectl get all -n monitoring
```

Prometheus configuration ([`prometheus/prometheus.yml`](./prometheus/prometheus.yml)) scrapes at a `15s` interval across four jobs:
1. `bookstore-backend` — Kubernetes endpoints discovery in namespace `bookstore` for Service `backend` on port `http` (`:3000/metrics`).
2. `kube-state-metrics` — `kube-state-metrics.monitoring.svc.cluster.local:8080`.
3. `kubernetes-cadvisor` — Node cAdvisor metrics via Kubernetes API proxy (`/api/v1/nodes/<node>/proxy/metrics/cadvisor`).
4. `prometheus` — Self-monitoring (`localhost:9090`).

*(Note: `/health` and `/metrics` are excluded from `http_requests_total` in [`backend/src/server.js`](./backend/src/server.js) so Kubernetes probes and Prometheus scrapes do not pollute application request-rate or error-rate metrics.)*

### Mandatory PromQL Queries & Explanations

#### Query 1 — HTTP Request Rate
```promql
sum(rate(http_requests_total[5m]))
```
- **Metric:** `http_requests_total` is a Prometheus counter incremented on completed application HTTP requests.
- **Why `rate()` is used:** Counters monotonically increase; `rate()` computes the per-second average increase across the time window and automatically handles counter resets on Pod restarts.
- **Why `[5m]` is used:** A 5-minute window is at least 4× the 15-second scrape interval, smoothing short bursts while guaranteeing sufficient samples for reliable rate estimation.
- **Observed Result:** Returned `0.0603 req/s` during steady test traffic and peaked at `0.120 req/s` during sample bursts.

#### Query 2 — HTTP Requests Grouped by Status Code
```promql
sum by (status_code) (http_requests_total)
```
- **Grouping:** `sum by (status_code)` aggregates request counters across `method` and `route` labels into one series per HTTP response code.
- **Status Codes:** `200` indicates successful reads (`GET /api/books`, `GET /api/orders`), and `201` indicates successful resource creation (`POST /api/orders`, `POST /api/books`). During the controlled error drill, `500` appeared distinctly.
- **Observed Result:** Returned `{status_code="200"} = 48` and `{status_code="201"} = 4` prior to the alert drill.

#### Query 3 — CPU Usage for Containers in `bookstore` Namespace
```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```
- **Metric:** `container_cpu_usage_seconds_total` (from cAdvisor) is a cumulative counter of CPU seconds consumed per container.
- **Filtering:** `namespace="bookstore"` isolates the Bookstore application; `container!=""` excludes root cgroup aggregates and `container!="POD"` excludes pause containers.
- **Why `rate()` & Unit:** `rate(...[5m])` converts cumulative CPU-seconds into CPU cores (e.g., `0.0094` cores ≈ `9.4 millicores`).
- **Observed Result:** Returned `0.00943` CPU cores across the `bookstore` containers (`backend`, `frontend`, `postgres`).

---

## 11. Grafana Dashboard & Alerting

### Dashboard: `Online Bookstore Monitoring`

Provisioned from [`monitoring/grafana/dashboard.json`](./monitoring/grafana/dashboard.json) (editable and re-importable):

1. **HTTP Request Rate** (`timeseries`, unit `reqps`) — `sum(rate(http_requests_total[5m]))`
2. **HTTP Requests by Status Code** (`timeseries`, unit `short`) — `sum by (status_code) (http_requests_total)`
3. **Backend CPU Usage** (`timeseries`, unit `short` CPU cores) — `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container="backend"}[5m]))`
4. **Backend Pod Availability and Readiness** (`stat`, unit `short`) — `sum(kube_pod_status_ready{namespace="bookstore", pod=~"backend-.*", condition="true"})` and `kube_deployment_status_replicas_available{namespace="bookstore", deployment="backend"}`

### Alert Rule: `Bookstore High HTTP 5xx Error Rate`

Provisioned from [`monitoring/grafana/alert-rules.yaml`](./monitoring/grafana/alert-rules.yaml):
- **Evaluation interval:** `30s`
- **Pending period (`for`):** `2m` (2 consecutive minutes)
- **Threshold:** Strictly above `5` (`> 5%`)
- **PromQL Expression:**
```promql
(
  (sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0))
  /
  clamp_min((sum(rate(http_requests_total[5m])) or vector(0)), 0.001)
) * 100
* ((sum(rate(http_requests_total[5m])) or vector(0)) >= bool 0.05)
```

#### Minimum-Traffic Safeguard & Division-by-Zero Protection
- `or vector(0)` ensures the numerator never becomes `NoData` when zero `5xx` errors have occurred.
- `clamp_min(..., 0.001)` prevents division by zero when total traffic is zero.
- `* ((sum(rate(http_requests_total[5m])) or vector(0)) >= bool 0.05)` multiplies the error percentage by `0` whenever total request rate is below `0.05 req/s` (~15 requests in 5 minutes). This prevents a single stray error during low/zero-traffic periods from triggering a false alert.

#### Controlled Alert Testing & Recovery Procedure

For controlled verification, `backend/src/server.js` registers `/api/test-error` **only** when `ENABLE_TEST_ERROR_ENDPOINT=true` (disabled by default; returns `404` in production).

```bash
# 1. Temporarily enable test error endpoint
kubectl set env deployment/backend -n bookstore ENABLE_TEST_ERROR_ENDPOINT=true
kubectl rollout status deployment/backend -n bookstore

# 2. Send controlled 5xx traffic (>5% error rate and >=0.05 req/s)
for i in $(seq 1 25); do curl -s -o /dev/null http://127.0.0.1:8088/api/test-error; done

# 3. Observe Grafana Alerting UI transition: Normal -> Pending (2m) -> Firing

# 4. Disable test endpoint and restore normal application
kubectl set env deployment/backend -n bookstore ENABLE_TEST_ERROR_ENDPOINT-
kubectl rollout status deployment/backend -n bookstore

# 5. Confirm /api/test-error returns 404 and send healthy 200 traffic for recovery
curl -i http://127.0.0.1:8088/api/test-error
for i in $(seq 1 40); do curl -s -o /dev/null http://127.0.0.1:8088/api/books; done
```

---

## 12. Requirement Completion Audit (100 Marks)

| Section | Requirement | Max Marks | Implementation Path | Verification Procedure | Evidence | Result | Status |
|---|---|---:|---|---|---|---|---|
| **Q1** | Frontend & backend Dockerfiles/builds | 6 | `frontend/Dockerfile`, `backend/Dockerfile` | `docker build` & `docker images` | `evidence/q1-docker-images.log` | Multi-stage frontend (`76.1MB`), Node 20 backend (`213MB`) | **PASS** |
| **Q1** | Image tagging & registry push | 4 | Docker Hub `himanibhatt07` | `docker buildx imagetools inspect` | `screenshots/Q1/06-docker-registry-images.png`, `evidence/q1-docker-imagetools.log` | Multi-arch (`arm64` + `amd64`) verified on Docker Hub | **PASS** |
| **Q1** | Namespace, Deployments & Services | 10 | `k8s/00-namespace.yaml`, `04-database.yaml`, `05-backend.yaml`, `06-frontend.yaml` | `kubectl get all -n bookstore` | `evidence/q1-bookstore-resources.log` | `postgres`, `backend`, `frontend` `1/1 Running` | **PASS** |
| **Q1** | ConfigMap & Secret | 4 | `k8s/01-configmap.yaml`, `k8s/02-secret.example.yaml` | `kubectl describe cm,secret -n bookstore` | `evidence/q1-configmap-secret-describe.log` | ConfigMap & Secret mounted; no real creds in Git | **PASS** |
| **Q1** | PostgreSQL PVC & persistence | 4 | `k8s/03-database-pvc.yaml`, `k8s/04-database.yaml` | Delete Postgres pod & verify data | `evidence/q1-database-persistence.log` | PVC `Bound` (`1Gi`); books & orders persisted | **PASS** |
| **Q1** | NodePort & app connectivity | 4 | `k8s/06-frontend.yaml`, `frontend/nginx.conf` | Browser + `curl http://127.0.0.1:8088` | `screenshots/Q1/17-bookstore-homepage.png`, `18`, `19` | UI loads catalogue, shows details, places demo order | **PASS** |
| **Q1** | Resource requests/limits & probes | 4 | `k8s/04-database.yaml`, `05-backend.yaml`, `06-frontend.yaml` | `kubectl describe deployments -n bookstore` | `evidence/q1-requests-limits-probes.log` | Requests, limits, `/health` liveness & readiness active | **PASS** |
| **Q1** | Demonstration & deployment evidence | 4 | `screenshots/Q1/`, `evidence/` | End-to-end API + UI test | `screenshots/Q1/19-demo-order-success.png`, `evidence/q1-api-verification.log` | HTTP `200`/`201` responses verified | **PASS** |
| **Q1** | Documentation & submission quality | 4 | `README.md`, `docs/SSED-ESE-Set-A-Report.pdf` | Review repo & PR | `screenshots/submission/` | Complete docs, report & PR | **PASS** |
| **Q2** | Backend metrics & instrumentation | 6 | `backend/src/server.js` | `curl http://127.0.0.1:8088/metrics` | `screenshots/Q2/01-backend-metrics-endpoint.png`, `evidence/q2-backend-metrics.log` | `http_requests_total` + process CPU/memory exposed | **PASS** |
| **Q2** | Prometheus config & target UP | 6 | `prometheus/prometheus.yml`, `monitoring/prometheus-k8s.yaml` | Prometheus `/targets` UI | `screenshots/Q2/03-prometheus-target-up.png` | `bookstore-backend`, `kube-state-metrics`, `cadvisor` UP | **PASS** |
| **Q2** | Three PromQL queries & explanation | 8 | `README.md`, Prometheus UI | Execute all 3 queries in Prometheus | `screenshots/Q2/04..06`, `evidence/q2-promql-results.log` | All 3 queries return live data & documented | **PASS** |
| **Q2** | Grafana datasource & dashboard | 15 | `monitoring/grafana-k8s.yaml`, `monitoring/grafana/dashboard.json` | Grafana DS test & 4-panel dashboard | `screenshots/Q2/07..12` | DS `OK`; all 4 panels populated with live metrics | **PASS** |
| **Q2** | Alert config & demonstration | 10 | `monitoring/grafana/alert-rules.yaml`, `backend/src/server.js` | Controlled 5xx drill | `screenshots/Q2/13..17`, `evidence/alert-demo.log` | `Normal` → `Pending` (2m) → `Firing` → `Normal` | **PASS** |
| **Q2** | Documentation & evidence | 5 | `README.md`, `docs/`, `monitoring/` | Inspect JSON, YAML, screenshots | `monitoring/grafana/dashboard.json` | Reproducible configs & full evidence included | **PASS** |

---

## 13. Troubleshooting & Known Limitations

- **Accessing Services on macOS Minikube:** Minikube's Docker driver isolates cluster IPs inside the Docker VM network; use `kubectl port-forward` commands in Section 8 or `minikube service frontend -n bookstore --url`.
- **Ingress vs. NodePort:** Minikube's `ingress` addon image pull (`ingress-nginx-controller`) timed out during setup, so `frontend` is exposed via `NodePort` (`30080`) and `kubectl port-forward` (`8088:80`), as explicitly permitted by the question paper.
- **Terminal Screenshots vs. Verbatim Logs:** Genuine browser screenshots were captured using headless Google Chrome across all web UIs (Bookstore, GitHub, Docker Hub, Prometheus, Grafana). Terminal command outputs are preserved verbatim in [`evidence/`](./evidence/) without fabricating terminal image files.

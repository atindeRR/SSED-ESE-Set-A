# Online Bookstore — Kubernetes Deployment, Monitoring & Alerting

**ESE — Set A — Software Engineering and DevOps (AI316B)**

## Student Details

| Field | Details |
|---|---|
| Full Name | Sudeeksha Singh |
| University Roll Number | 202401100300252 |
| Section | D |
| Branch | CSEAI |
| GitHub Username | Sudeekshasingh-git |
| GitHub Fork | https://github.com/Sudeekshasingh-git/SSED-ESE-Set-A |
| Docker Hub Username | sudeekshasingh |

---

## 1. Project Overview

The starter Online Bookstore application has been containerized and deployed to Kubernetes, then instrumented and monitored with Prometheus and Grafana.

| Component | Technology | Image |
|---|---|---|
| Frontend | React + Vite, served by Nginx | `sudeekshasingh/bookstore-frontend:latest` |
| Backend | Node.js / Express REST API | `sudeekshasingh/bookstore-backend:latest` |
| Database | PostgreSQL 16 | `postgres:16-alpine` (official image) |
| Metrics | Prometheus (in-cluster) | `prom/prometheus:v2.55.1` |
| Dashboards / Alerting | Grafana (in-cluster) | `grafana/grafana:11.2.2` |

**Docker Hub links**

- Frontend: https://hub.docker.com/r/sudeekshasingh/bookstore-frontend
- Backend: https://hub.docker.com/r/sudeekshasingh/bookstore-backend

Both images are published as multi-architecture images (`linux/amd64` and `linux/arm64`).

### Repository Structure

```text
backend/                 Node.js/Express API + Dockerfile
frontend/                React/Vite frontend + Nginx config + Dockerfile
docker-compose.yml       Local multi-container setup
k8s/                     Kubernetes manifests for Q1 (namespace, config, secrets, PVC, deployments, services, ingress, HPA)
prometheus/prometheus.yml  Prometheus scrape configuration
grafana/                 Grafana dashboard JSON export and alert rule JSON export
monitoring/              Kubernetes manifests for Prometheus, kube-state-metrics and Grafana
documentation/evidence/  Screenshots and command output evidence
```

---

## 2. Q1 — Containerization and Kubernetes Deployment

### 2.1 Dockerfiles

- `frontend/Dockerfile`: multi-stage build (`node:22-alpine` builds Vite app, `nginx:1.27-alpine` serves it).
- `backend/Dockerfile`: production `node:22-alpine` image, non-root `node` user, production dependencies only, healthcheck.
- `frontend/nginx.conf`: serves the SPA and proxies `/api/` and `/metrics` to the `backend` Kubernetes Service.
- `frontend/src/main.jsx`: uses a relative `/api` path in production builds so the Ingress/frontend proxy works.

### 2.2 Build and Push Images

```bash
docker buildx build --platform linux/amd64,linux/arm64 \
  -t sudeekshasingh/bookstore-backend:latest --push ./backend

docker buildx build --platform linux/amd64,linux/arm64 \
  -t sudeekshasingh/bookstore-frontend:latest --push ./frontend
```

Published image evidence: `documentation/evidence/dockerhub-images-evidence.txt`

### 2.3 Kubernetes Deployment

Cluster used: **kind** (`kind create cluster --name bookstore`, Kubernetes v1.37.0).

```bash
kind create cluster --name bookstore
kubectl apply -f k8s/
kubectl get pods -n bookstore
kubectl get svc -n bookstore
kubectl get pvc -n bookstore
```

Manifests:

| Manifest | Resources |
|---|---|
| `k8s/00-namespace.yaml` | Namespace `bookstore` |
| `k8s/01-configmap.yaml` | ConfigMap `bookstore-config` (`DB_HOST=db.bookstore.svc.cluster.local`, `DB_NAME`, `PORT`, etc.) |
| `k8s/02-secret.yaml` | Secret `bookstore-secret` (PostgreSQL username and password) |
| `k8s/03-database-pvc.yaml` | PVC `bookstore-pgdata` (1Gi, ReadWriteOnce) |
| `k8s/04-database.yaml` | PostgreSQL Deployment + ClusterIP Service `db` |
| `k8s/05-backend.yaml` | Backend Deployment (2 replicas, probes on `/health`, requests/limits) + ClusterIP Service `backend` |
| `k8s/06-frontend.yaml` | Frontend Deployment (2 replicas, requests/limits) + NodePort Service `frontend` (30080) |
| `k8s/07-ingress.yaml` | Ingress `bookstore-ingress` (`bookstore.local`) routing `/api`, `/health`, `/metrics` to `backend` and `/` to `frontend` |
| `k8s/08-hpa.yaml` | HPAs for backend and frontend (2–5 replicas, 60% CPU target) |

Key configuration points:

- Backend builds its PostgreSQL connection from `DB_HOST`, `DB_NAME`, `POSTGRES_USER`, `POSTGRES_PASSWORD` (ConfigMap + Secret), using Kubernetes Service DNS `db.bookstore.svc.cluster.local`.
- Backend has liveness and readiness probes on `GET /health`.
- Backend and frontend both define CPU/memory requests and limits.
- PostgreSQL uses a PersistentVolumeClaim for data persistence.
- `databaseConfig` in `backend/src/server.js` falls back to individual DB environment variables when `DATABASE_URL` is not provided.

### 2.4 Application Access

**Live hosted URLs (public, backed by the running Kubernetes cluster):**

- Frontend: https://opinion-wondering-fonts-breath.trycloudflare.com
- Backend health: https://asian-oasis-talked-producing.trycloudflare.com/health
- Backend API (books): https://asian-oasis-talked-producing.trycloudflare.com/api/books

Port-forward (works in any cluster):

```bash
kubectl port-forward -n bookstore svc/frontend 8080:80
# Frontend: http://localhost:8080

kubectl port-forward -n bookstore svc/backend 3000:3000
# Backend health: http://localhost:3000/health
```

Alternative exposure:

- NodePort: `http://<node-ip>:30080`
- Ingress: `http://bookstore.local` (requires an Ingress controller, e.g. ingress-nginx)

### 2.5 Verification

```bash
curl https://asian-oasis-talked-producing.trycloudflare.com/health
curl https://asian-oasis-talked-producing.trycloudflare.com/api/books
curl -X POST https://asian-oasis-talked-producing.trycloudflare.com/api/orders \
  -H 'Content-Type: application/json' -d '{"bookIds":[1]}'
curl https://opinion-wondering-fonts-breath.trycloudflare.com/api/books
```

Verified results (see `documentation/evidence/api-test-evidence.txt`):

- `GET /health` → `{"status":"ok"}` (HTTP 200)
- `GET /api/books` → seeded catalogue returned (HTTP 200)
- `POST /api/books` → new book created (HTTP 201)
- `POST /api/orders` → `{"message":"Demo order accepted", ...}` (HTTP 201)
- Frontend loaded the catalogue through the backend Service.

Cluster evidence: `documentation/evidence/k8s-deployment-evidence.txt` and `documentation/evidence/app-frontend.png`

---

## 3. Q2 — Monitoring, Dashboarding and Alerting

### 3.1 Deploy Prometheus and Grafana

```bash
kubectl apply -f monitoring/
kubectl get pods -n monitoring
kubectl port-forward -n monitoring svc/prometheus 9090:9090
kubectl port-forward -n monitoring svc/grafana 3001:3000
```

**Live hosted monitoring URLs (public, backed by the running Kubernetes cluster):**

- Prometheus: https://col-passport-ist-myrtle.trycloudflare.com — targets: https://col-passport-ist-myrtle.trycloudflare.com/targets
- Grafana: https://earnings-ali-stockholm-telephone.trycloudflare.com — login `admin` / `admin123` (anonymous Admin is also enabled for demo/evidence access)
- Dashboard: **Online Bookstore Monitoring** — https://earnings-ali-stockholm-telephone.trycloudflare.com/d/online-bookstore-monitoring/online-bookstore-monitoring

Local port-forward URLs (when running locally): Prometheus http://localhost:9090, Grafana http://localhost:3001.

### 3.2 Backend Metrics

The backend exposes Prometheus metrics at `GET /metrics` using `prom-client`:

- `http_requests_total{method, route, status_code}` — HTTP request counter
- default process/runtime metrics (`process_cpu_user_seconds_total`, `process_resident_memory_bytes`, Node.js GC/event-loop metrics, etc.)

The `POST /api/orders` and other routes are counted by the middleware in `backend/src/server.js`.

### 3.3 Prometheus Scrape Configuration

Implementation: `prometheus/prometheus.yml` (and mounted in-cluster via `monitoring/02-prometheus.yaml`).

Scrape jobs:

| Job | Target | Purpose |
|---|---|---|
| `bookstore-backend` | Kubernetes `endpoints` discovery (service `backend`, port `http`, namespace `bookstore`) | Scrapes every backend Pod's `/metrics` |
| `kubernetes-cadvisor` | Kubernetes node proxy `/api/v1/nodes/<node>/proxy/metrics/cadvisor` | Container CPU/memory metrics |
| `kube-state-metrics` | `kube-state-metrics.monitoring.svc.cluster.local:8080` | Deployment/Pod availability metrics |
| `prometheus` | `localhost:9090` | Prometheus self-monitoring |

All targets are **UP** — see `documentation/evidence/prometheus-targets.png`.

### 3.4 PromQL Queries and Results

1. **HTTP request rate (requests/sec)**

```promql
sum(rate(http_requests_total[5m]))
```

Interpretation: average HTTP request rate per second across all backend instances over the last 5 minutes.

2. **HTTP requests grouped by status code**

```promql
sum by (status_code) (http_requests_total)
```

Interpretation: total requests per HTTP status code (`200`, `201`, `500`, etc.) — used to spot client/server errors.

3. **CPU usage for containers in the `bookstore` namespace**

```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```

Interpretation: CPU cores consumed by all application containers in the `bookstore` namespace (from cAdvisor).

Additional alert query (5xx error percentage with minimum traffic guard):

```promql
(
  sum(rate(http_requests_total{status_code=~"5.."}[5m]))
  /
  clamp_min(sum(rate(http_requests_total[5m])), 0.001)
) * 100
and
sum(rate(http_requests_total[5m])) > 0.01
```

Evidence: `documentation/evidence/promql-query1.png`, `promql-query2.png`, `promql-query3.png`, and raw API output in `documentation/evidence/promql-query-outputs.txt`.

### 3.5 Grafana Dashboard

Dashboard name: **Online Bookstore Monitoring** (UID `online-bookstore-monitoring`).

Panels:

1. **HTTP Request Rate** — `sum(rate(http_requests_total[5m]))` (time series)
2. **HTTP Requests Grouped by Status Code** — `sum by (status_code) (http_requests_total)` (time series)
3. **Backend CPU Usage** — `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", pod=~"backend-.*", container!="", container!="POD"}[5m]))` (time series)
4. **Backend Pod Availability** — `sum(kube_deployment_status_replicas_available{namespace="bookstore", deployment="backend"})` (stat)
5. **HTTP 5xx Error Rate (%)** — the alert expression above (time series)

Dashboard JSON export: `grafana/bookstore-dashboard.json`
Dashboard screenshot: `documentation/evidence/grafana-dashboard.png`

### 3.6 Alert Rule

- **Rule name:** Bookstore HTTP 5xx Error Rate > 5%
- **Alert condition:** 5xx error rate > 5% for 2 consecutive minutes.
- **Minimum-traffic guard:** the denominator uses `clamp_min(..., 0.001)` and the query requires `sum(rate(http_requests_total[5m])) > 0.01`, so the rule does not fire when no/low traffic is being served. `noDataState: OK` and `execErrState: OK` further avoid false alerts.
- **Evaluation:** Grafana evaluates the rule every 10s/1m; `for: 2m`. Labels: `severity=warning`, `service=bookstore`.
- **Rule JSON export:** `grafana/alert-rule.json`

**Controlled demonstration:** the backend includes a test route `GET /api/simulate-error` returning HTTP 500. A script sent normal `/api/books` traffic plus `/api/simulate-error` requests for a few minutes. The 5xx error rate rose to ~9–10% while request rate was ~6–7 req/s, the rule transitioned to `pending`, and after 2 minutes to `firing`.

Alert rule screenshot: `documentation/evidence/grafana-alert-rule.png`

---

## 4. Evidence Index

| Evidence | File |
|---|---|
| Kubernetes deployment (pods, services, PVC, ingress, HPA, monitoring) | `documentation/evidence/k8s-deployment-evidence.txt` |
| API/health/list/create/order tests and metrics sample | `documentation/evidence/api-test-evidence.txt` |
| Backend `/metrics` endpoint output | `documentation/evidence/backend-metrics-endpoint.txt` |
| PostgreSQL PVC persistence (books retained after DB pod restart) | `documentation/evidence/persistence-evidence.txt` |
| Docker Hub images (tags, digests, architectures, sizes) | `documentation/evidence/dockerhub-images-evidence.txt` |
| Frontend UI | `documentation/evidence/app-frontend.png` |
| Prometheus targets UP | `documentation/evidence/prometheus-targets.png` |
| PromQL query screenshots | `documentation/evidence/promql-query1.png`, `promql-query2.png`, `promql-query3.png` |
| PromQL raw API outputs | `documentation/evidence/promql-query-outputs.txt` |
| Grafana dashboard | `documentation/evidence/grafana-dashboard.png` |
| Grafana alert rule screenshot | `documentation/evidence/grafana-alert-rule.png` |
| Grafana alert state API output (firing) | `documentation/evidence/grafana-alert-rule-state.txt` |
| Live hosted URLs | `documentation/hosted-urls.txt` |

## 5. Cleanup

```bash
kind delete cluster --name bookstore
```

## 6. Declaration

This submission is my own work. I have containerized the application, deployed it on Kubernetes, configured monitoring with Prometheus and Grafana, demonstrated the required PromQL queries, and configured and tested the 5xx error-rate alert rule.

**Sudeeksha Singh**  
University Roll No. 202401100300252 | Section D | CSEAI

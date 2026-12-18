# Online Bookstore — Kubernetes Deployment & Monitoring (SSED Set A)

| Particular | Details |
|---|---|
| Student | Paras Jain |
| University Roll Number | 2400291520166 |
| GitHub Repository (fork) | https://github.com/Parasjain1234/SSED-ESE-Set-A |
| Upstream Repository | https://github.com/atindeRR/SSED-ESE-Set-A |
| Task | Deployment and Monitoring of an Online Bookstore |
| Stack | React + Vite frontend, Node.js/Express backend, PostgreSQL, Prometheus, Grafana |

The original question paper is kept in [`QUESTION_PAPER.md`](QUESTION_PAPER.md).

A complete project report with all screenshots is available as [`SSED-Set-A-Report-Paras-Jain.pdf`](SSED-Set-A-Report-Paras-Jain.pdf) (source: [`REPORT.html`](REPORT.html)).

---

## 1. Overview

This repository contains the complete solution for both questions:

- **Q1** — Docker containerization of the React frontend and Node.js backend, and deployment of the Online Bookstore on a Kubernetes (Kind) cluster.
- **Q2** — Prometheus metrics scraping, a Grafana dashboard, and a Grafana alert rule for elevated HTTP 5xx errors.

### Architecture

```
                    ┌──────────────────────────────────────────────┐
  Browser / curl ──▶│ Ingress (bookstore.local)  or  NodePort 30080 │
                    │            Service: frontend                  │
                    └───────────────────────┬──────────────────────┘
                                            │ (nginx reverse proxy /api/ → backend:3000)
                                            ▼
                              ┌───────────────────────────┐
                              │ Deployment: frontend      │
                              │ (nginx + React build)     │
                              └───────────────────────────┘
                                            │
                                            ▼
                              ┌───────────────────────────┐         ┌──────────────────────┐
                              │ Service: backend          │────────▶│ Service: db          │
                              │ (ClusterIP, port 3000)    │  DNS    │ (ClusterIP, 5432)    │
                              └─────────────┬─────────────┘         └──────────┬───────────┘
                                            │                                  │
                                            ▼                                  ▼
                              ┌───────────────────────────┐         ┌──────────────────────┐
                              │ Deployment: backend (x2)  │         │ Deployment: db       │
                              │ Node.js/Express + prom-   │         │ PostgreSQL 16 + PVC  │
                              │ client /metrics           │         │ postgres-pvc (1Gi)   │
                              └───────────────────────────┘         └──────────────────────┘

  Monitoring namespace:
  Prometheus (NodePort 30090) ── discovers the endpoints of Service backend in namespace
                                 bookstore and scrapes each backend Pod /metrics
                               ── scraps kube-state-metrics
                               ── scraps kubelet cAdvisor (container_cpu_usage_seconds_total)
  Grafana    (NodePort 30300) ── datasource Prometheus (uid: prometheus)
                               ── dashboard "Online Bookstore Monitoring"
                               ── alert rule "High HTTP 5xx Error Rate"
```

### Application URLs

| Component | URL / Access |
|---|---|
| Frontend via Ingress | http://bookstore.local/ (add `127.0.0.1 bookstore.local` to hosts, or run `curl --resolve bookstore.local:80:127.0.0.1 http://bookstore.local/`) |
| Frontend via NodePort | http://localhost:30080/ |
| Backend API (ClusterIP, port-forward) | `kubectl port-forward -n bookstore svc/backend 3000:3000` → http://localhost:3000/api/books |
| Backend health | http://localhost:30080/health |
| Backend metrics | http://localhost:30080/metrics (proxied) and `http://backend.bookstore.svc.cluster.local:3000/metrics` in-cluster |
| Prometheus | http://localhost:30090 |
| Grafana | http://localhost:30300 (user `admin`, password `admin`) |
| Grafana dashboard | http://localhost:30300/d/online-bookstore/online-bookstore-monitoring |

### Docker Hub images

| Image | Tag | Link |
|---|---|---|
| Frontend (multi-stage build → nginx) | `1.0.0` | https://hub.docker.com/r/paras0201/bookstore-frontend |
| Backend (optimized Node.js image, non-root) | `1.0.0` | https://hub.docker.com/r/paras0201/bookstore-backend |

```
docker.io/paras0201/bookstore-frontend:1.0.0
docker.io/paras0201/bookstore-backend:1.0.0
```

---

## 2. Repository Structure

```
backend/                 Node.js/Express API (modified to build DATABASE_URL from env)
  Dockerfile             Optimized multi-stage image, non-root user, healthcheck
frontend/                React + Vite frontend (same-origin /api calls by default)
  Dockerfile             Multi-stage build: node build stage → nginx runtime
  nginx.conf             Serves SPA and proxies /api/, /health, /metrics to backend:3000
k8s/
  kind-config.yaml       Kind cluster with port mappings for Ingress, NodePorts
  00-namespace.yaml      Namespace bookstore
  01-configmap.yaml      ConfigMap bookstore-config
  02-secret.yaml         Secret bookstore-secret
  03-database-pvc.yaml   PVC postgres-pvc
  04-database.yaml       PostgreSQL Deployment + ClusterIP Service db
  05-backend.yaml        Backend Deployment + ClusterIP Service backend
  06-frontend.yaml       Frontend Deployment + NodePort Service frontend
  07-ingress.yaml        Ingress bookstore-ingress (class nginx, host bookstore.local)
  08-hpa.yaml            HPAs for backend and frontend
monitoring/
  00-namespace.yaml      Namespace monitoring
  01-prometheus.yaml     Prometheus RBAC, ConfigMap, Deployment, NodePort Service
  02-kube-state-metrics.yaml  kube-state-metrics RBAC, Deployment, Service
  03-grafana.yaml        Grafana datasource/dashboard/alert provisioning + Deployment
  grafana-dashboard.json Dashboard export "Online Bookstore Monitoring"
  grafana-alert-rule.yaml Grafana alert provisioning file
  grafana-datasource.yaml / grafana-dashboard-provider.yaml
prometheus/
  prometheus.yml         Prometheus scrape configuration (also mounted inside ConfigMap)
docker-compose.yml       Optional local development stack
docs/evidence/           Captured command output for verification
screenshots/             UI screenshots (frontend, Prometheus targets, Grafana dashboard, firing alert)
```

---

## 3. Q1 — Containerization and Kubernetes Deployment (50 Marks)

### Part A — Docker Containerization

**Backend** (`backend/Dockerfile`):
- Multi-stage build: a `deps` stage installs production dependencies only (`npm install --omit=dev`), and a slim `node:20-alpine` runtime stage copies only `node_modules`, `package.json` and `src/`.
- Runs as a non-root user (`app`) and defines a `HEALTHCHECK` on `/health`.
- `backend/src/server.js` reads `DATABASE_URL` from the environment. If it is not set, it builds the PostgreSQL connection string from `POSTGRES_USER`, `POSTGRES_PASSWORD`, `DB_HOST`, `DB_PORT` and `POSTGRES_DB`.

**Frontend** (`frontend/Dockerfile`):
- Multi-stage build: Node 20 builds the Vite production bundle (`npm run build`), then the static `dist/` is copied into `nginx:1.27-alpine`.
- `nginx.conf` serves the SPA and proxies `/api/`, `/health` and `/metrics` to `http://backend:3000` (Kubernetes Service DNS name).
- `frontend/src/main.jsx` calls the API with a relative base URL by default (same origin through nginx).

Build and push commands that were used:

```bash
docker build -t paras0201/bookstore-backend:1.0.0 ./backend
docker build -t paras0201/bookstore-frontend:1.0.0 ./frontend
docker push paras0201/bookstore-backend:1.0.0
docker push paras0201/bookstore-frontend:1.0.0
```

### Part B — Kubernetes Deployment

| Requirement | Implementation |
|---|---|
| Namespace `bookstore` | `k8s/00-namespace.yaml` |
| Deployments for frontend, backend, PostgreSQL | `k8s/04-database.yaml` (`db`, 1 replica), `k8s/05-backend.yaml` (`backend`, 2 replicas), `k8s/06-frontend.yaml` (`frontend`, 2 replicas) |
| ClusterIP Services for backend and PostgreSQL | Service `backend:3000` and Service `db:5432` (`ClusterIP`) |
| Expose frontend using Ingress or NodePort | Service `frontend` type `NodePort` (`30080`) **and** Ingress `bookstore-ingress` (class `nginx`, host `bookstore.local`) |
| ConfigMap for non-sensitive config | `bookstore-config`: `DB_HOST=db.bookstore.svc.cluster.local`, `DB_PORT=5432`, `POSTGRES_DB=bookstore`, `APP_PORT=3000`, `PORT=3000` |
| Secret for PostgreSQL username and password | `bookstore-secret` (`stringData` with `POSTGRES_USER` and `POSTGRES_PASSWORD`) |
| PVC for PostgreSQL data | `postgres-pvc` (1Gi, default `standard` StorageClass), mounted at `/var/lib/postgresql/data` |
| CPU/memory requests and limits for frontend and backend | Backend: requests `100m/128Mi`, limits `500m/256Mi`; Frontend: requests `50m/64Mi`, limits `250m/128Mi` |
| Liveness and readiness probes for backend on `/health` | Both `httpGet /health` on port `http` (3000) |
| Kubernetes Service DNS for backend → database | `DB_HOST=db.bookstore.svc.cluster.local` from the ConfigMap; `DATABASE_URL` is assembled from it and the Secret using Kubernetes env variable expansion |
| Verify catalogue and demo order | Tested via NodePort and Ingress (see below) |
| Extra: autoscaling | `backend-hpa` (2–6 replicas) and `frontend-hpa` (2–5 replicas), CPU target 70%; metrics-server installed in Kind |

### Verification (observed)

```bash
kubectl get pods -n bookstore
# backend x2 Running 1/1, db Running 1/1, frontend x2 Running 1/1

kubectl get svc -n bookstore
# backend ClusterIP 3000/TCP, db ClusterIP 5432/TCP, frontend NodePort 80:30080/TCP

kubectl get pvc -n bookstore
# postgres-pvc Bound 1Gi

kubectl get ingress -n bookstore
# bookstore-ingress nginx bookstore.local localhost 80
```

Application tests (full output in [`docs/evidence/q1-app-test.txt`](docs/evidence/q1-app-test.txt)):

```bash
curl -s http://localhost:30080/api/books
# [{"id":1,"title":"The Kubernetes Book",...},{"id":2,"title":"Designing Data-Intensive Applications",...}]

curl -s -X POST http://localhost:30080/api/orders \
  -H "Content-Type: application/json" -d '{"bookIds":[1]}'
# {"message":"Demo order accepted","bookIds":[1],"orderId":"ORD-..."}

curl -I http://localhost:30080/                         # HTTP/1.1 200 OK
curl -I -H "Host: bookstore.local" http://localhost/   # HTTP/1.1 200 OK
```

Backend metrics at `/metrics` include the custom Prometheus counter `http_requests_total` plus default process metrics:

```
http_requests_total{method="GET",route="/api/books",status_code="200"} 954
http_requests_total{method="GET",route="/api/books",status_code="500"} 421
```

Resource/probe details are captured in [`docs/evidence/q1-resources-probes.txt`](docs/evidence/q1-resources-probes.txt), and resource listings in [`docs/evidence/q1-kubectl-resources.txt`](docs/evidence/q1-kubectl-resources.txt).

Screenshots:
- Frontend UI: [`screenshots/01-frontend.png`](screenshots/01-frontend.png)

---

## 4. Q2 — Monitoring, Dashboarding and Alerting (50 Marks)

### Part A — Application Metrics and Prometheus

- The backend is instrumented with `prom-client`: it exposes `http_requests_total{method, route, status_code}` (custom counter) and default Node.js process metrics at `/metrics`.
- Prometheus runs inside the cluster in the `monitoring` namespace (`monitoring/01-prometheus.yaml`) and scrapes:
  1. `bookstore-backend` → Kubernetes endpoints discovery for the `backend` Service in the `bookstore` namespace; scrapes each backend Pod (`:3000/metrics`) directly so per-Pod counters are not mixed
  2. `kube-state-metrics` → `kube-state-metrics.monitoring.svc.cluster.local:8080`
  3. `kubelet-cadvisor` → kubelet `/metrics/cadvisor` via the Kubernetes API proxy (for `container_cpu_usage_seconds_total`)
  4. `prometheus` → itself
- Scrape configuration: [`prometheus/prometheus.yml`](prometheus/prometheus.yml) (same content mounted in the `prometheus-config` ConfigMap).

Target verification (`docs/evidence/q2-prometheus-targets.txt`):

```
bookstore-backend    http://10.244.0.21:3000/metrics   up   (pod backend-79d8677556-vfg26)
bookstore-backend    http://10.244.0.22:3000/metrics   up   (pod backend-79d8677556-phvst)
kube-state-metrics   http://kube-state-metrics.monitoring.svc.cluster.local:8080/metrics   up
kubelet-cadvisor     https://kubernetes.default.svc:443/api/v1/nodes/bookstore-control-plane/proxy/metrics/cadvisor   up
prometheus           http://localhost:9090/metrics   up
```

Screenshot: [`screenshots/02-prometheus-targets.png`](screenshots/02-prometheus-targets.png)

#### PromQL queries and interpretation

**Query 1 — HTTP request rate**

```promql
sum(rate(http_requests_total[5m]))
```

Total HTTP requests per second handled by the bookstore backend over the last 5 minutes. Observed: `1.33 req/s`.

**Query 2 — HTTP requests grouped by status code**

```promql
sum by (status_code) (http_requests_total)
```

Total requests grouped by response status code. Observed: `status_code="200"` = 2782 (normal browsing), `status_code="201"` = 2 (demo orders), `status_code="500"` = 881 (the controlled database outage test).

**Query 3 — CPU usage for containers in the bookstore namespace**

```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```

CPU cores used by all containers in the `bookstore` namespace. Observed: `0.026` cores while traffic was running. The query uses cAdvisor metrics scraped from kubelet.

Full JSON results: [`docs/evidence/q2-promql-results.txt`](docs/evidence/q2-promql-results.txt).

### Part B — Grafana Dashboard

- Grafana runs in the `monitoring` namespace (`monitoring/03-grafana.yaml`) with Prometheus provisioned as the default data source (`uid: prometheus`, URL `http://prometheus.monitoring.svc.cluster.local:9090`).
- Dashboard **Online Bookstore Monitoring** (`uid: online-bookstore`) is provisioned from [`monitoring/grafana-dashboard.json`](monitoring/grafana-dashboard.json).

| Panel | Visualization | Query |
|---|---|---|
| HTTP Request Rate | Time series | `sum(rate(http_requests_total[5m]))` |
| HTTP Requests by Status Code | Time series + legend table | `sum by (status_code) (http_requests_total)` |
| Backend CPU Usage | Time series (total + per pod) | `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))` |
| Backend Pod Availability | Stat | `kube_deployment_status_replicas_ready{namespace="bookstore", deployment="backend"}` |
| HTTP 5xx Error Rate (%) | Time series with 5% threshold | error-rate expression used by the alert rule |

Screenshot with collected data: [`screenshots/03-grafana-dashboard.png`](screenshots/03-grafana-dashboard.png)

### Part C — Alerting

Grafana alert rule (`monitoring/grafana-alert-rule.yaml`, provisioned in folder **Online Bookstore**, group **bookstore-alerts**):

- **Rule name:** `High HTTP 5xx Error Rate`
- **Evaluation interval:** `30s`
- **Pending period (`for`):** `2m`
- **Alert condition:** HTTP 5xx error rate > 5% for 2 consecutive minutes
- **No-data state:** `OK` (no alert when no traffic is served)

```promql
(
  sum(rate(http_requests_total{status_code=~"5.."}[5m]))
  /
  clamp_min(sum(rate(http_requests_total[5m])), 0.001)
) * 100
and on()
(sum(rate(http_requests_total[5m])) > 0.05)
```

**Minimum-traffic guard:** the `and on()` clause only returns a value when total traffic is above `0.05 req/s` (about 15 requests per 5 minutes). With no traffic, the numerator is 0 and the query returns an empty result; combined with `noDataState: OK`, this avoids false alerts when the bookstore is idle.

#### Controlled alert demonstration (actually executed)

1. Normal traffic was sent to the app; the rule evaluated to `inactive` (normal) with health `ok`.
2. To simulate backend errors, the PostgreSQL Deployment was scaled to `0` (`kubectl scale deployment/db -n bookstore --replicas=0`); `/api/books` then returned HTTP `500`.
3. A traffic loop sent 1200 requests to `/api/books` at ~5 requests/second.
4. Grafana rule state transitions observed through the Grafana API:
   - `04:55:26 UTC` — `inactive` (normal)
   - `04:56:31 UTC` — `pending`
   - `04:58:33 UTC` — `firing` (alert active at `04:58:20 UTC`)
   - 5xx error rate during the test: **52.18%** (at `05:00:39 UTC`)
5. PostgreSQL was scaled back to `1` replica; `/api/books` returned `200` again, and normal traffic was resumed. The rule returned to `inactive` (normal) with health `ok` at `05:09:36 UTC`.

Evidence:
- Alert list showing **Firing**: [`screenshots/04-grafana-alert-firing.png`](screenshots/04-grafana-alert-firing.png)
- Recorded state transitions and observation values: [`docs/evidence/q2-alert-demo.txt`](docs/evidence/q2-alert-demo.txt)
- Provisioned rule configuration and evaluation output: [`docs/evidence/q2-grafana-provisioning.txt`](docs/evidence/q2-grafana-provisioning.txt)
- Screenshot of the 5xx error-rate panel during the test: [`screenshots/05-grafana-5xx-error-rate.png`](screenshots/05-grafana-5xx-error-rate.png)

External email delivery was not configured (not required by the task).

### Part D — Verification and Documentation

- Prometheus target status: `screenshots/02-prometheus-targets.png` and `docs/evidence/q2-prometheus-targets.txt`
- Dashboard with collected data: `screenshots/03-grafana-dashboard.png`
- Alert rule and evaluation: `screenshots/04-grafana-alert-firing.png` and `docs/evidence/q2-grafana-provisioning.txt`
- Prometheus config: `prometheus/prometheus.yml`
- Grafana dashboard JSON export: `monitoring/grafana-dashboard.json`
- PromQL queries and results: `docs/evidence/q2-promql-results.txt`

---

## 5. Reproduce from Scratch

### Prerequisites

Docker, Kind, kubectl, and a Kubernetes cluster created with Kind. The manifests were tested with Kind v1.31.0, ingress-nginx v1.15.1, Prometheus v2.55.1, Grafana 11.3.0, kube-state-metrics v2.13.0 and metrics-server.

### Steps

```bash
# 1. Build and push images (replace Docker Hub user if needed)
docker build -t paras0201/bookstore-backend:1.0.0 ./backend
docker build -t paras0201/bookstore-frontend:1.0.0 ./frontend
docker push paras0201/bookstore-backend:1.0.0
docker push paras0201/bookstore-frontend:1.0.0

# 2. Create the Kind cluster (maps ports 80/443, 30080, 30090, 30300)
kind create cluster --name bookstore --config k8s/kind-config.yaml
kubectl label node bookstore-control-plane ingress-ready=true --overwrite

# 3. Install ingress-nginx (Kind provider manifest)
kubectl apply -f https://raw.githubusercontent.com/kubernetes/ingress-nginx/main/deploy/static/provider/kind/deploy.yaml

# 4. Install metrics-server (needed for HPA CPU metrics in Kind)
kubectl apply -f https://github.com/kubernetes-sigs/metrics-server/releases/latest/download/components.yaml
kubectl patch deployment metrics-server -n kube-system --type=json \
  -p='[{"op":"add","path":"/spec/template/spec/containers/0/args/-","value":"--kubelet-insecure-tls"}]'

# 5. Deploy the Online Bookstore (Q1)
kubectl apply -f k8s/00-namespace.yaml -f k8s/01-configmap.yaml -f k8s/02-secret.yaml \
  -f k8s/03-database-pvc.yaml -f k8s/04-database.yaml -f k8s/05-backend.yaml \
  -f k8s/06-frontend.yaml -f k8s/08-hpa.yaml
# Wait for ingress-nginx webhook to be ready, then:
kubectl wait --for=condition=Available deployment/ingress-nginx-controller -n ingress-nginx --timeout=180s
kubectl apply -f k8s/07-ingress.yaml

# 6. Deploy monitoring stack (Q2)
kubectl apply -f monitoring/00-namespace.yaml -f monitoring/01-prometheus.yaml \
  -f monitoring/02-kube-state-metrics.yaml -f monitoring/03-grafana.yaml
```

> Note: if the Kind nodes cannot pull the external images because of Docker Hub rate limits, load local images into Kind before applying the manifests. The images used are `postgres:16-alpine`, `prom/prometheus:v2.55.1`, `grafana/grafana:11.3.0`, `registry.k8s.io/kube-state-metrics/kube-state-metrics:v2.13.0`, `paras0201/bookstore-backend:1.0.0` and `paras0201/bookstore-frontend:1.0.0`.

### Verification Steps

```bash
kubectl get pods -n bookstore
kubectl get svc -n bookstore
kubectl get pvc -n bookstore
kubectl get ingress -n bookstore
kubectl get pods -n monitoring

# Q1 checks
curl -s http://localhost:30080/api/books
curl -s -X POST http://localhost:30080/api/orders -H "Content-Type: application/json" -d '{"bookIds":[1]}'
curl -s -o /dev/null -w "%{http_code}\n" -H "Host: bookstore.local" http://localhost/

# Q2 checks
curl -s http://localhost:30090/api/v1/targets | jq -r '.data.activeTargets[] | "\(.labels.job) \(.health)"'
curl -s -u admin:admin http://localhost:30300/api/v1/provisioning/alert-rules | jq '.[].title'
curl -s -u admin:admin http://localhost:30300/api/prometheus/grafana/api/v1/rules | jq '.data.groups[0].rules[0] | {name,state,health}'
```

### Alert reproduction

```bash
# Generate normal traffic
for i in $(seq 1 100); do curl -s -o /dev/null http://localhost:30080/api/books; sleep 0.2; done

# Simulate 5xx errors for > 2 minutes
kubectl scale deployment/db -n bookstore --replicas=0
for i in $(seq 1 1200); do curl -s -o /dev/null http://localhost:30080/api/books; sleep 0.2; done

# Restore database and confirm recovery
kubectl scale deployment/db -n bookstore --replicas=1
kubectl rollout status deployment/db -n bookstore --timeout=120s
```

---

## 6. Cleanup

```bash
kind delete cluster --name bookstore
```

The optional local development stack can be started with `docker compose up --build` (frontend on http://localhost:8088).

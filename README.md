# Online Bookstore on Kubernetes — Deployment & Monitoring (SSED ESE, Set A)

| | |
|---|---|
| **Student** | Dhruv Kumar Sharma |
| **University roll no.** | 2400291520101 |
| **Cluster** | kind v0.33 (Kubernetes v1.37, single node `bookstore-control-plane`, arm64) on Docker Desktop |
| **Registry** | Docker Hub — [`dhruvdocker86301/bookstore-frontend`](https://hub.docker.com/r/dhruvdocker86301/bookstore-frontend/tags), [`dhruvdocker86301/bookstore-backend`](https://hub.docker.com/r/dhruvdocker86301/bookstore-backend/tags) (tags `1.0.0`, `1.1.0`, `latest`; linux/amd64 + linux/arm64) |
| **Question paper** | [QUESTION.md](QUESTION.md) (original README of the starter repo) |

## Application URLs

| What | URL |
|---|---|
| Bookstore (Ingress, ingress-nginx) | http://bookstore.localhost |
| Bookstore (NodePort `frontend` Service) | http://localhost:30080 |
| Backend health / metrics (via frontend nginx proxy) | http://localhost:30080/health · http://localhost:30080/metrics |
| Prometheus (NodePort) | http://localhost:30090 — targets: http://localhost:30090/targets |
| Grafana (NodePort) | http://localhost:30030 — dashboard **Online Bookstore Monitoring**: http://localhost:30030/d/online-bookstore (user `admin`, password in `grafana/grafana-deploy.yaml`, demo only) |

`*.localhost` resolves to 127.0.0.1 in browsers and curl, and kind maps host ports 80/30080/30090/30030 to the node (`cluster/kind-config.yaml`).

## Repository layout

```
backend/            Express API + Dockerfile (+ .dockerignore)
frontend/           React (Vite) + multi-stage Dockerfile + nginx.conf (proxies /api to the backend Service)
cluster/            kind cluster config (port mappings, ingress-ready node)
k8s/                00 namespace · 01 ConfigMap · 02 Secret · 03 PVC · 04 PostgreSQL · 05 backend · 06 frontend · 07 Ingress · 08 HPA
prometheus/         prometheus.yml (scrape config) + RBAC/Deployment/NodePort Service (kustomize)
grafana/            datasource + dashboard provisioning, online-bookstore-dashboard.json, alert-rules.yaml, Deployment (kustomize)
scripts/            generate-traffic.sh, simulate-5xx.sh (controlled alert test)
evidence/           command output (kubectl, curl, image manifests, alert test) + screenshots/
```

---

## Q1 — Containerization and Kubernetes deployment

### Part A — Docker images

| Image | Dockerfile | Notes |
|---|---|---|
| `dhruvdocker86301/bookstore-frontend:1.1.0` (~22 MB) | [frontend/Dockerfile](frontend/Dockerfile) | **Multi-stage**: `node:20-alpine` builds the Vite bundle → `nginx:1.27-alpine` serves it. nginx proxies `/api`, `/health`, `/metrics` to `http://backend:3000` (Kubernetes Service DNS), so the browser only talks to one origin. |
| `dhruvdocker86301/bookstore-backend:1.1.0` (~51 MB) | [backend/Dockerfile](backend/Dockerfile) | `node:20-alpine`, production deps only (`npm install --omit=dev`), runs as the non-root `node` user, `HEALTHCHECK` on `/health`. **No connection string baked in** — `DATABASE_URL` comes from the environment at runtime. |

Both builds install dependencies on the build machine's platform (`--platform=$BUILDPLATFORM`) — the outputs are pure JS / static files — so one `buildx` command produces fast multi-arch images:

```bash
U=dhruvdocker86301
docker buildx build --platform linux/amd64,linux/arm64 -t "${U}/bookstore-backend:1.1.0"  -t "${U}/bookstore-backend:latest"  --push ./backend
docker buildx build --platform linux/amd64,linux/arm64 -t "${U}/bookstore-frontend:1.1.0" -t "${U}/bookstore-frontend:latest" --push ./frontend
```
Pushed manifests: [evidence/docker-images.txt](evidence/docker-images.txt).

| Docker Hub — backend | Docker Hub — frontend |
|---|---|
| ![](evidence/screenshots/15-dockerhub-backend.jpg) | ![](evidence/screenshots/16-dockerhub-frontend.jpg) |

**Source changes made to the starter** (allowed by the paper):
1. `frontend/src/main.jsx` — API base defaults to the same origin (`VITE_API_URL ?? ''`) instead of `http://localhost:3000`, which cannot work from a user's browser in a cluster. The order confirmation is shown on the page (with the order ID) instead of a blocking `alert()`.
2. `backend/src/server.js` — found during the alert test: when PostgreSQL went away the idle `pg.Pool` client emitted an unhandled `'error'` event, **crashing the API**, and start-up `process.exit(1)` then crash-looped the pods (users got nginx 502s and the metrics counters reset). Added `pool.on('error', …)` and a start-up DB retry loop: the API now stays up, `/health` keeps answering, and a database outage shows as HTTP 500s in metrics. Images `1.1.0` contain both fixes.

### Part B — Kubernetes manifests (`k8s/`)

| Requirement | Where |
|---|---|
| Namespace `bookstore` | [00-namespace.yaml](k8s/00-namespace.yaml) |
| ConfigMap (DB host, DB name, port, app port) | [01-configmap.yaml](k8s/01-configmap.yaml) — `DB_HOST=postgres.bookstore.svc.cluster.local`, `DB_NAME`, `DB_PORT`, `PORT`, `NODE_ENV` |
| Secret (PostgreSQL user + password) | [02-secret.yaml](k8s/02-secret.yaml) (`stringData`; demo values — create out of band in real life) |
| PVC for PostgreSQL | [03-database-pvc.yaml](k8s/03-database-pvc.yaml) — 1 Gi RWO on the `standard` (local-path) StorageClass, dynamically provisioned → **Bound** |
| Deployments: frontend (2), backend (2), PostgreSQL (1, `Recreate`) | [04](k8s/04-database.yaml), [05](k8s/05-backend.yaml), [06](k8s/06-frontend.yaml) |
| ClusterIP Services for backend and PostgreSQL | `backend:3000`, `postgres:5432` (in 05 / 04) |
| Frontend exposure | NodePort `frontend` 80→**30080** (06) **and** Ingress `bookstore.localhost` via ingress-nginx ([07-ingress.yaml](k8s/07-ingress.yaml)) |
| Requests/limits | frontend 50m/32Mi → 200m/128Mi · backend 100m/128Mi → 500m/256Mi · postgres 100m/128Mi → 500m/512Mi |
| Liveness + readiness on `/health` | backend `httpGet /health` (readiness every 10 s, liveness every 20 s); postgres uses `pg_isready`; frontend `GET /` |
| Service DNS for backend → DB | `DATABASE_URL=postgresql://$(POSTGRES_USER):$(POSTGRES_PASSWORD)@$(DB_HOST):$(DB_PORT)/$(DB_NAME)` assembled from ConfigMap + Secret; an init container waits for `postgres.bookstore.svc.cluster.local:5432` |
| Extra | HPA on backend CPU 70 % (2–4 replicas, metrics-server) — [08-hpa.yaml](k8s/08-hpa.yaml) |

### Reproduce Q1

```bash
kind create cluster --config cluster/kind-config.yaml
kubectl apply -f https://raw.githubusercontent.com/kubernetes/ingress-nginx/main/deploy/static/provider/kind/deploy.yaml
kubectl apply -f https://github.com/kubernetes-sigs/metrics-server/releases/latest/download/components.yaml
kubectl -n kube-system patch deploy metrics-server --type=json \
  -p='[{"op":"add","path":"/spec/template/spec/containers/0/args/-","value":"--kubelet-insecure-tls"}]'
kubectl -n ingress-nginx wait --for=condition=available deploy/ingress-nginx-controller --timeout=180s
kubectl apply -f k8s/
kubectl -n bookstore wait --for=condition=available deploy --all --timeout=300s
```

### Verification (Q1)

```bash
kubectl get pods,svc,pvc,ingress -n bookstore
curl http://bookstore.localhost/api/books
curl -X POST http://bookstore.localhost/api/orders -H 'Content-Type: application/json' -d '{"bookIds":[1]}'
```

* Full `kubectl` output: [evidence/kubectl-output.txt](evidence/kubectl-output.txt) — all pods Running/Ready, Services, PVC **Bound**, Ingress, HPA.
* API test (books list + order returns **HTTP 201** `Demo order accepted`): [evidence/api-test.txt](evidence/api-test.txt)
* Service DNS + env wiring: [evidence/service-dns.txt](evidence/service-dns.txt)
* Persistence: PostgreSQL was scaled to 0 and back during the alert test; the same rows (same `created_at`) were returned afterwards from the PVC.

| Catalogue loads (Ingress) | Demo order succeeds |
|---|---|
| ![catalogue](evidence/screenshots/01-app-catalogue.jpg) | ![order](evidence/screenshots/02-demo-order.jpg) |

---

## Q2 — Monitoring, dashboarding and alerting

Lightweight stack (fits an 8 GB laptop): Prometheus + kube-state-metrics + Grafana in namespace `monitoring`, all from manifests in this repo.

```bash
kubectl apply -k prometheus/
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm upgrade --install kube-state-metrics prometheus-community/kube-state-metrics -n monitoring
kubectl apply -k grafana/
./scripts/generate-traffic.sh 600 &      # normal traffic for the panels
```

### Part A — Metrics and Prometheus

* The backend uses **prom-client**: `collectDefaultMetrics()` (process CPU, memory, heap, event-loop lag, GC) plus a counter **`http_requests_total{method, route, status_code}`** incremented on every response. Container CPU/memory comes from **cAdvisor** (kubelet). Evidence: [03-backend-metrics.jpg](evidence/screenshots/03-backend-metrics.jpg).
* Scrape config: [prometheus/prometheus.yml](prometheus/prometheus.yml)
  * `bookstore-backend` — `kubernetes_sd_configs` role `endpoints` in namespace **bookstore**, keeps Service `backend` port `http` → every API pod is a target (labels `namespace`, `service`, `pod`).
  * `kubernetes-cadvisor` — kubelet cAdvisor through the API-server proxy (RBAC in `prometheus-deploy.yaml`), only container CPU/memory/network series kept.
  * `kube-state-metrics`, `prometheus`.
* All targets **UP**: [04-prometheus-targets.jpg](evidence/screenshots/04-prometheus-targets.jpg)

#### PromQL queries and interpretation

| # | Query | Meaning / observed result |
|---|---|---|
| 1 | `sum(rate(http_requests_total[5m]))` | Requests per second served by **all** backend pods, averaged over a sliding 5-minute window (`rate` handles counter resets on pod restarts; `sum` merges pods, routes and codes). With the traffic script running it climbed to ≈ 3 req/s. Includes Prometheus scrapes and kubelet probes, which form a small constant baseline. ![q1](evidence/screenshots/05-promql-q1-request-rate.jpg) |
| 2 | `sum by (status_code) (http_requests_total)` | Cumulative number of requests per HTTP status code since the pods started (a raw counter, not a rate). Showed `200` (books, health, metrics), `201` (demo orders) and `404` (deliberate unknown route); after the outage test `500` appears too. ![q2](evidence/screenshots/06-promql-q2-status-code.jpg) |
| 3 | `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))` | CPU cores used by all application containers in `bookstore` (cAdvisor). `container!=""` drops the pod-level cgroup aggregate and `container!="POD"` the pause container, so nothing is double-counted. ≈ 0.02–0.04 cores under the test load. ![q3](evidence/screenshots/07-promql-q3-cpu.jpg) |

### Part B — Grafana dashboard “Online Bookstore Monitoring”

Datasource and dashboard are **provisioned** (config as code): [grafana/datasource.yaml](grafana/datasource.yaml) → `http://prometheus.monitoring.svc.cluster.local:9090` ([08-grafana-datasource.jpg](evidence/screenshots/08-grafana-datasource.jpg)); dashboard JSON export: [grafana/online-bookstore-dashboard.json](grafana/online-bookstore-dashboard.json) (also [grafana/dashboard-export.json](grafana/dashboard-export.json), exported from the running Grafana API).

| Panel | Query | Visualization |
|---|---|---|
| HTTP request rate over time | `sum(rate(http_requests_total[5m]))` + per-route split | Time series |
| HTTP request rate by status code | `sum by (status_code) (rate(http_requests_total[5m]))` | Time series |
| HTTP requests grouped by status code (total) | `sum by (status_code) (http_requests_total)` | Bar gauge (5xx red, 4xx orange) |
| Backend CPU usage per pod | `sum by (pod) (rate(container_cpu_usage_seconds_total{namespace="bookstore", container="backend"}[5m]))` | Time series (cores) |
| Backend pods ready | `kube_deployment_status_replicas_available` vs `kube_deployment_spec_replicas` (kube-state-metrics) | Stat |
| Backend pod readiness | `kube_pod_status_ready{namespace="bookstore", condition="true", pod=~"backend-.*"}` | Time series (step) |
| Also | request-rate stat, 5xx error-rate stat, namespace CPU stat (Query 3), backend memory | Stat / time series |

![dashboard](evidence/screenshots/13-grafana-dashboard.jpg)
![dashboard lower half](evidence/screenshots/14-grafana-dashboard-2.jpg)

### Part C — Alert rule

File-provisioned Grafana-managed rule: [grafana/alert-rules.yaml](grafana/alert-rules.yaml)

* **Name:** `Bookstore backend HTTP 5xx error rate above 5%` (folder *Online Bookstore*, group `bookstore-backend`)
* **Evaluation interval:** every **1 m**; **pending period `for: 2m`** → must be true on consecutive evaluations for 2 minutes before it fires.
* **A (error %)**: `(sum(rate(http_requests_total{status_code=~"5..", route!~"/metrics|/health"}[5m])) / clamp_min(sum(rate(http_requests_total{route!~"/metrics|/health"}[5m])), 0.001)) * 100`
* **B (traffic)**: `sum(rate(http_requests_total{route!~"/metrics|/health"}[5m]))`
* **C (condition)**: `$A > 5 && $B >= 0.1`

**Avoiding false alerts with no / little traffic:** (1) the minimum-traffic guard B requires ≥ 0.1 API req/s (6 req/min) — a single failed request at 3 a.m. cannot be “100 % errors”; (2) `clamp_min(…, 0.001)` prevents division by zero; (3) `/metrics` scrapes and `/health` probes are excluded, so constant background traffic neither dilutes nor masks the real API error ratio; (4) `noDataState: OK` — no traffic means no incident; (5) the 5-minute rate window plus `for: 2m` ignores one-off spikes.

**Controlled test** — [scripts/simulate-5xx.sh](scripts/simulate-5xx.sh): scales PostgreSQL to 0 while traffic continues, so `GET /api/books` returns real HTTP **500**s (orders still succeed), then restores PostgreSQL. Output: [evidence/simulate-5xx.txt](evidence/simulate-5xx.txt) — 279 of 279 `/api/books` calls returned 5xx during the 270 s outage; the dashboard showed a 34.6 % API error rate. The rule went **Normal → Pending → Firing**, and back to Normal after recovery. (No contact point is configured — external email delivery is not required.)

| Rule (Normal) | Query & conditions | Pending | Firing |
|---|---|---|---|
| ![](evidence/screenshots/09-alert-rule-details.jpg) | ![](evidence/screenshots/10-alert-rule-query.jpg) | ![](evidence/screenshots/11-alert-pending.jpg) | ![](evidence/screenshots/12-alert-firing.jpg) |

### Part D — Verification checklist

| Check | Evidence |
|---|---|
| Backend `/metrics` exposes `http_requests_total` + process metrics | `03-backend-metrics.jpg` |
| Prometheus backend target UP | `04-prometheus-targets.jpg` |
| Three PromQL queries with output | `05`, `06`, `07` |
| Dashboard panels with live data | `13`, `14` |
| Alert rule configured + evaluation state | `09`–`12` |
| Configs | `prometheus/prometheus.yml`, `grafana/*.yaml`, `grafana/online-bookstore-dashboard.json` |

## Tear down

```bash
kind delete cluster --name bookstore
```

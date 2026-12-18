# Online Bookstore on Kubernetes, with Monitoring (SET A, AI316B SSED ESE)

| | |
|---|---|
| **Student** | Aditya Singh |
| **University Roll No.** | 202401100300021 |
| **Course** | AI316B – Software System Engineering and DevOps |
| **Fork** | https://github.com/Adityass0925/SSED-ESE-Set-A |
| **Pull Request** | https://github.com/atindeRR/SSED-ESE-Set-A/pull/40 |
| **Cluster** | Minikube v1.39 (docker driver), Kubernetes v1.37, profile `bookstore` |
| **Images** | [`owlfitter69/bookstore-frontend:1.0.0`](https://hub.docker.com/r/owlfitter69/bookstore-frontend) · [`owlfitter69/bookstore-backend:1.0.1`](https://hub.docker.com/r/owlfitter69/bookstore-backend) |

The question paper is in [docs/QUESTION-PAPER.md](docs/QUESTION-PAPER.md). Screenshots are in [docs/screenshots/](docs/screenshots/), command output is in [docs/evidence/](docs/evidence/), and the full illustrated report is [docs/SSED-SetA-Submission-Aditya-Singh.pdf](docs/SSED-SetA-Submission-Aditya-Singh.pdf).

## Application URLs

| What | URL | How it is exposed |
|---|---|---|
| Bookstore frontend | **http://localhost:8080** | `kubectl -n bookstore port-forward svc/frontend 8080:80` |
| Frontend via NodePort | `http://$(minikube -p bookstore ip):30080` | Service `frontend` (type NodePort, 30080). On Windows/macOS docker driver: `minikube -p bookstore service frontend -n bookstore --url` |
| Frontend via Ingress | **http://bookstore.local** | Ingress `bookstore-ingress` (class nginx). Add `127.0.0.1 bookstore.local` to the hosts file and run `minikube -p bookstore tunnel`, or `kubectl -n ingress-nginx port-forward svc/ingress-nginx-controller 8081:80` and use `curl -H "Host: bookstore.local" localhost:8081` |
| Book catalogue API | http://localhost:8080/api/books | Nginx proxies `/api/` to Service `backend:3000` |
| Demo order API | `POST http://localhost:8080/api/orders` | body `{"bookIds":[1]}`, returns 201 |
| Backend metrics | http://localhost:8080/metrics | prom-client format |
| Prometheus | **http://localhost:9090** | `kubectl -n monitoring port-forward svc/prometheus 9090:9090` (NodePort 30090) |
| Grafana | **http://localhost:3000** (admin / admin) | `kubectl -n monitoring port-forward svc/grafana 3000:3000` (NodePort 30300) |
| Grafana dashboard | http://localhost:3000/d/online-bookstore/online-bookstore-monitoring | "Online Bookstore Monitoring" |

## Repository layout

```
backend/            Express API + Dockerfile (Node 20 alpine, non-root, healthcheck)
frontend/           React/Vite + multi-stage Dockerfile (node build -> nginx), nginx.conf
docker-compose.yml  optional local smoke test
k8s/                00-namespace ... 08-hpa (Q1 manifests)
prometheus/         prometheus.yml (scrape configuration, Q2-A)
monitoring/         Prometheus / kube-state-metrics / Grafana manifests, deploy script, load generator
monitoring/grafana/ datasource, dashboard JSON (+ export), alert rule (+ export)
docs/               question paper, screenshots, evidence logs, submission PDF
```

---

## Q1: Containerization and Kubernetes deployment

### Part A: Docker

| Image | Dockerfile | Notes |
|---|---|---|
| `owlfitter69/bookstore-backend:1.0.1` | [backend/Dockerfile](backend/Dockerfile) | `node:20-alpine`, production deps only (`npm install --omit=dev`), dependency layer cached before the source, runs as the `node` user, `HEALTHCHECK` on `/health`. Size about 206 MB. |
| `owlfitter69/bookstore-frontend:1.0.0` | [frontend/Dockerfile](frontend/Dockerfile) | **Multi-stage**: `node:20-alpine AS build` runs `vite build`, then only `dist/` is copied into `nginx:1.27-alpine`. Size about 74 MB. |

```bash
docker build -t owlfitter69/bookstore-backend:1.0.1  ./backend
docker build -t owlfitter69/bookstore-frontend:1.0.0 ./frontend
docker push owlfitter69/bookstore-backend:1.0.1
docker push owlfitter69/bookstore-frontend:1.0.0
```

* The backend reads its PostgreSQL connection string from the **`DATABASE_URL` environment variable**. In Kubernetes it is assembled from the ConfigMap and the Secret (see `k8s/05-backend.yaml`).
* Source changes made to deploy cleanly:
  * The frontend now calls a **same-origin `/api`**. The starter hard-coded `http://localhost:3000`, which cannot work inside a cluster.
  * The order result is shown on the page instead of in an `alert()`.
  * The backend **retries the DB connection** at start-up.
  * The backend handles `pool.on('error')`. Without that handler, a PostgreSQL restart crashed the API. This was found during the persistence test and fixed in **1.0.1**.
  * Added an `http_request_duration_seconds` histogram, and `route` labels use the route pattern, which keeps label cardinality low.
  * Added a fault-injection endpoint `/api/simulate-error`, which returns HTTP 500 **only** when `FAULT_INJECTION_ENABLED=true`. It is used for the alert test.

### Part B: Kubernetes

```bash
minikube start -p bookstore --driver=docker --memory=4096 --cpus=4 --addons=ingress,metrics-server
kubectl apply -f k8s/
kubectl -n bookstore rollout status deploy/backend
kubectl -n bookstore port-forward svc/frontend 8080:80
```

| Requirement | Implementation |
|---|---|
| Namespace `bookstore` | `k8s/00-namespace.yaml` |
| Deployments | `postgres` (1 replica, `Recreate` strategy for the RWO volume), `backend` (2 replicas), `frontend` (2 replicas) |
| ClusterIP Services | `backend:3000`, `postgres:5432` |
| Frontend exposure | Service `frontend` **NodePort 30080**, plus **Ingress** `bookstore.local` (`k8s/07-ingress.yaml`) |
| ConfigMap | `bookstore-config`: `DB_HOST=postgres.bookstore.svc.cluster.local`, `DB_PORT=5432`, `DB_NAME=bookstore`, `PORT=3000`, `FAULT_INJECTION_ENABLED=false` |
| Secret | `bookstore-db-secret`: `POSTGRES_USER`, `POSTGRES_PASSWORD` (used by both PostgreSQL and the backend) |
| PVC | `postgres-data`, 1Gi RWO, `standard` StorageClass (dynamically provisioned, **Bound**). Mounted at `/var/lib/postgresql/data` with `PGDATA` in a sub-directory. |
| Requests and limits | backend 100m/128Mi → 500m/256Mi · frontend 50m/32Mi → 250m/128Mi · postgres 100m/128Mi → 500m/512Mi |
| Backend probes on `/health` | `startupProbe` (allows up to 60s for DB connection), `readinessProbe` (every 5s), `livenessProbe` (every 10s, after 20s) |
| Service DNS | `DATABASE_URL=postgresql://$(DB_USER):$(DB_PASSWORD)@$(DB_HOST):$(DB_PORT)/$(DB_NAME)` resolves to `postgres.bookstore.svc.cluster.local`. Nginx proxies to `backend:3000`. |
| Extra | `HorizontalPodAutoscaler` `backend-hpa` (2 to 5 replicas, 70% CPU) using metrics-server |

### Q1 verification

```bash
kubectl get pods -n bookstore        # all Running 1/1, 0 restarts
kubectl get svc  -n bookstore        # backend & postgres ClusterIP, frontend NodePort 80:30080
kubectl get pvc  -n bookstore        # postgres-data Bound 1Gi
curl http://localhost:8080/api/books # JSON catalogue
curl -X POST http://localhost:8080/api/orders -H "Content-Type: application/json" -d '{"bookIds":[1]}'
# {"message":"Demo order accepted","bookIds":[1],"orderId":"ORD-..."}  HTTP 201
```

**Persistence test** ([evidence](docs/evidence/q1-persistence-test.txt)): add a book, `kubectl delete pod -l app=postgres`, and the new Pod mounts the same PVC, so the book is still listed.

---

## Q2: Monitoring, dashboarding and alerting

### Deploy the monitoring stack (in-cluster, namespace `monitoring`)

```bash
bash monitoring/deploy-monitoring.sh   # Prometheus + kube-state-metrics + Grafana (provisioned)
kubectl -n monitoring port-forward svc/prometheus 9090:9090
kubectl -n monitoring port-forward svc/grafana 3000:3000
node monitoring/loadgen.mjs http://localhost:8080 300 6 0   # demo traffic (200/201/400/404)
```

### Part A: Metrics and Prometheus

* The backend exposes `GET /metrics` with **prom-client**:
  * `http_requests_total{method,route,status_code}` (counter)
  * `http_request_duration_seconds` (histogram)
  * Default process metrics: `process_cpu_seconds_total`, `process_resident_memory_bytes`, `nodejs_*`
* Container metrics come from **cAdvisor** through the kubelet (`container_cpu_usage_seconds_total{namespace,pod,container}`). Pod and Deployment state comes from **kube-state-metrics**.
* [`prometheus/prometheus.yml`](prometheus/prometheus.yml) scrape jobs:
  * `bookstore-backend`: `kubernetes_sd_configs` role `endpoints` in namespace **bookstore**, keeping only Service `backend` port `http`. Each backend Pod becomes its own target.
  * `kubernetes-cadvisor`: kubelet `/metrics/cadvisor` through the API-server proxy, with a ServiceAccount token. RBAC is in `monitoring/00-namespace-rbac.yaml`.
  * `kube-state-metrics` and `prometheus`.
* Target status: **all 5 targets UP** (2 backend Pods, cAdvisor, kube-state-metrics, Prometheus).

| # | PromQL | Meaning / interpretation |
|---|---|---|
| 1 | `sum(rate(http_requests_total[5m]))` | Per-second request rate across all backend Pods, averaged over a 5-minute window. `rate()` turns the ever-increasing counter into a per-second rate and handles counter resets after Pod restarts. `sum()` adds the Pods together. During the demo it was about **6 req/s**, and about **8 req/s** while the error test ran. |
| 2 | `sum by (status_code) (http_requests_total)` | Cumulative number of requests since the current Pods started, grouped by HTTP status. It shows the mix of successes (200/201), client errors (400/404) and server errors (500). It is a raw counter, so the values only grow and drop when Pods restart. Use `rate()` for "how many per second right now". |
| 3 | `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))` | CPU cores used by all containers in the `bookstore` namespace (cAdvisor). The `container!=""` filter drops the pod-level cgroup aggregate, and `container!="POD"` drops the pause container, so nothing is counted twice. About **0.03 cores**, i.e. 3% of one core. |

### Part B: Grafana dashboard "Online Bookstore Monitoring"

Data source `Prometheus` (uid `prometheus`) and the dashboard are **provisioned from files**: `monitoring/grafana/datasource.yaml` and `monitoring/grafana/online-bookstore-dashboard.json`. The UI export is `online-bookstore-dashboard.export.json`.

| Panel | Visualization | Query |
|---|---|---|
| HTTP request rate (req/s, 5m) | Time series | `sum(rate(http_requests_total{job="bookstore-backend"}[5m]))` + `by (route)` |
| HTTP requests by status code (total) | Bar gauge | `sum by (status_code) (http_requests_total{job="bookstore-backend"})` |
| HTTP request rate by status code | Time series | `sum by (status_code) (rate(http_requests_total[5m]))` |
| HTTP 5xx error rate % (API routes) | Time series with a 5% threshold line | same expression as the alert |
| Backend CPU usage (cores, cAdvisor) | Time series | `sum by (pod) (rate(container_cpu_usage_seconds_total{namespace="bookstore",container="backend"}[5m]))` |
| bookstore namespace CPU (Query 3) | Time series | Query 3, plus a breakdown by container |
| Backend Pod availability | Stat | `kube_deployment_status_replicas_available`, `kube_deployment_spec_replicas`, `sum(kube_pod_status_ready{condition="true",pod=~"backend-.*"})` |
| Backend memory | Time series | `process_resident_memory_bytes / 1024 / 1024` |

### Part C: Alert rule

[`monitoring/grafana/alert-rules.yaml`](monitoring/grafana/alert-rules.yaml), a Grafana-managed rule. The UI export is `alert-rule.export.yaml`.

* **Name:** `Bookstore API - HTTP 5xx error rate above 5%` (folder Bookstore, group `bookstore-availability`)
* **Evaluation interval:** 30s. **Pending period (`for`):** 2m, i.e. 2 consecutive minutes.
* **A:** `(sum(rate(http_requests_total{job="bookstore-backend",route=~"/api.*",status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total{job="bookstore-backend",route=~"/api.*"}[5m])), 0.001) * 100`
* **B (minimum traffic):** `sum(rate(http_requests_total{job="bookstore-backend",route=~"/api.*"}[5m]))`
* **C (condition):** `($A > 5) && ($B > 0.05)`
* **Avoiding false alerts:**
  1. Only `/api/*` traffic is counted. Kubelet `/health` probes and Prometheus `/metrics` scrapes are excluded, so they can neither dilute nor inflate the ratio.
  2. The rule fires only if the API serves **more than 0.05 req/s** (about 15 requests per 5 minutes). One failed request out of one is not an incident.
  3. `or vector(0)` and `clamp_min(..., 0.001)` avoid empty results and division by zero.
  4. `noDataState: OK`: no traffic means no alert.
  5. `for: 2m` ignores short spikes.

**Controlled test** ([evidence](docs/evidence/q2-alert-test.txt)):
1. Set `FAULT_INJECTION_ENABLED=true` in the ConfigMap and restart the backend.
2. Run `node monitoring/loadgen.mjs http://localhost:8080 600 2 100` (+2 req/s of HTTP 500 on top of about 6 req/s of normal traffic).
3. The error rate went 0.2% → 6.35% (threshold crossed) → **Pending** at 7.7% → **Firing** about 2 minutes later at about 20%.
4. Turn the flag off again, and the alert returns to **Normal** once the 5-minute window drains.

### Part D: Evidence

| Screenshot | Shows |
|---|---|
| `q2-01-backend-metrics-endpoint.png` | `/metrics` output |
| `q2-02-prometheus-targets-up.png`, `q2-02b-monitoring-stack-targets.png` | All 5 scrape targets UP, monitoring Pods |
| `q2-03/04/05-promql-*.png` | The three PromQL queries |
| `q2-06-grafana-datasource.png` | Prometheus data source |
| `q2-07-grafana-dashboard.png` | All dashboard panels with data |
| `q2-08-alert-rule-config.png`, `q2-09-alert-rule-details.png` | Alert queries, condition, interval, no-data handling |
| `q2-10-alert-pending.png` → `q2-11-alert-firing.png` | Pending (for 2m) → Firing |
| `q2-12-dashboard-during-incident.png` | 5xx panel crossing 5% |
| `q2-13-alert-resolved-normal.png` | Back to Normal |
| `q2-14-alert-test-log.png` | Timeline of the controlled test |

## Clean up
```bash
minikube delete -p bookstore
docker rmi owlfitter69/bookstore-frontend:1.0.0 owlfitter69/bookstore-backend:1.0.0 owlfitter69/bookstore-backend:1.0.1
```

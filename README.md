# Online Bookstore on Kubernetes — SSED (AI316B) ESE Set A

| | |
|---|---|
| **Name** | Aryan Raj Pandey |
| **University Roll No.** | 202401100300070 |
| **Branch / Section** | CSE (AI), Section A |
| **GitHub fork** | https://github.com/Aryan-rtp/SSED-ESE-Set-A |
| **Cluster** | Minikube (Docker driver) inside GitHub Codespaces |

The original question paper is in [QUESTION.md](QUESTION.md).

---

## 1. Architecture

```
Browser ──> Ingress (nginx) / NodePort 30080 ──> frontend Service ──> frontend Pod (Nginx + React build)
                                                                            │  /api/*  (proxy_pass http://backend:3000)
                                                                            ▼
                                                     backend Service (ClusterIP :3000) ──> backend Pods x2 (Node/Express)
                                                                            │  DATABASE_URL -> postgres.bookstore.svc.cluster.local:5432
                                                                            ▼
                                                     postgres Service (ClusterIP :5432) ──> postgres Pod ──> PVC postgres-pvc (1Gi)

Prometheus (namespace monitoring) ──scrapes──> backend /metrics  +  kubelet/cAdvisor  +  kube-state-metrics
Grafana ──> Prometheus  (dashboard "Online Bookstore Monitoring" + 5xx alert rule)
```

## 2. Container images (Docker Hub)

| Component | Image | Registry link |
|---|---|---|
| Backend (Node.js/Express) | `arprtp/bookstore-backend:v1` | https://hub.docker.com/r/arprtp/bookstore-backend |
| Frontend (React + Nginx) | `arprtp/bookstore-frontend:v1` | https://hub.docker.com/r/arprtp/bookstore-frontend |

- `backend/Dockerfile` — `node:20-alpine`, production dependencies only (`npm install --omit=dev`), dependency layer cached separately, runs as non-root user `node`, `HEALTHCHECK` on `/health`. The PostgreSQL connection string comes from the `DATABASE_URL` environment variable.
- `frontend/Dockerfile` — **multi-stage**: stage 1 builds the Vite app with Node, stage 2 serves only the static `dist/` files with `nginx:1.27-alpine`. `nginx.conf` proxies `/api/*` to the `backend` Service, so the browser only talks to one origin.

## 3. Repository structure

```
backend/                 Node.js API (Dockerfile, .dockerignore, src/server.js)
frontend/                React app (multi-stage Dockerfile, nginx.conf)
k8s/                     Kubernetes manifests (applied in file-name order)
  00-namespace.yaml        Namespace bookstore
  01-configmap.yaml        DB_HOST (Service DNS), DB_PORT, DB_NAME, PORT
  02-secret.yaml           POSTGRES_USER, POSTGRES_PASSWORD
  03-database-pvc.yaml     PVC postgres-pvc (1Gi, ReadWriteOnce)
  04-database.yaml         PostgreSQL Deployment + ClusterIP Service "postgres"
  05-backend.yaml          Backend Deployment (2 replicas, probes, limits) + ClusterIP Service "backend"
  06-frontend.yaml         Frontend Deployment + NodePort Service "frontend" (30080)
  07-ingress.yaml          Ingress (class nginx) -> frontend
  08-hpa.yaml              Optional HPA for the backend (CPU 70%)
prometheus/prometheus.yml           Prometheus scrape job for the backend Service
monitoring/kube-prometheus-stack-values.yaml   Helm values (Prometheus + Grafana + kube-state-metrics)
grafana/online-bookstore-dashboard.json        Grafana dashboard "Online Bookstore Monitoring"
scripts/                 01..08 helper scripts used below
screenshots/             Evidence screenshots
docker-compose.yml       Optional local run without Kubernetes
```

## 4. Setup instructions (GitHub Codespaces — nothing installed on the laptop)

1. Open the fork on GitHub → **Code → Codespaces → ⋯ → New with options → Machine type: 4-core** → Create codespace.
2. In the Codespace terminal:

```bash
# Step 1 — tools + Minikube cluster (ingress + metrics-server addons)
./scripts/01-setup-cluster.sh

# Step 2 — build, tag and push images (log in once; use a Docker Hub access token or password)
docker login -u arprtp
./scripts/02-build-push.sh

# Step 3 — deploy the app
./scripts/03-deploy.sh

# Step 4 — test book list, demo order, NodePort, /health, /metrics, Service DNS
./scripts/04-test-app.sh

# Step 5 — Prometheus + Grafana + kube-state-metrics + dashboard
./scripts/05-install-monitoring.sh

# Step 6 — browser URLs (see the PORTS tab)
./scripts/06-port-forward.sh

# Step 7 — traffic for the dashboard (runs 5 min in the background)
./scripts/07-generate-traffic.sh &
```

> If `curl http://$(minikube ip)` does not answer in your environment, run step 6 first and use
> `URL=http://localhost:8080 ./scripts/07-generate-traffic.sh`.

## 5. Application URLs

| What | URL |
|---|---|
| Ingress (inside Codespace) | `http://192.168.49.2/` |
| NodePort (inside Codespace) | `http://192.168.49.2:30080/` |
| Frontend (browser, port-forward 8080) | `https://laughing-cod-5grjvjpxv4pq2r9-8080.app.github.dev` |
| Frontend via Ingress controller (8081) | `https://laughing-cod-5grjvjpxv4pq2r9-8081.app.github.dev` |
| Prometheus (9090) | `https://laughing-cod-5grjvjpxv4pq2r9-9090.app.github.dev` |
| Grafana (3001, admin / admin123) | `https://laughing-cod-5grjvjpxv4pq2r9-3001.app.github.dev` |


---

## 6. Q1 — Verification

```bash
kubectl get pods -n bookstore          # postgres, backend x2, frontend: Running 1/1
kubectl get svc  -n bookstore          # backend (ClusterIP), postgres (ClusterIP), frontend (NodePort)
kubectl get pvc  -n bookstore          # postgres-pvc  Bound
kubectl get ingress,configmap,secret -n bookstore

# Book catalogue and demo order
curl http://$(minikube ip)/api/books
curl -X POST http://$(minikube ip)/api/orders -H 'Content-Type: application/json' -d '{"bookIds":[1]}'
# -> 201 {"message":"Demo order accepted", ...}
```

**Persistence test (PVC):**

```bash
curl -X POST http://$(minikube ip)/api/books -H 'Content-Type: application/json' \
     -d '{"title":"Persistence Test","author":"Aryan","price":10}'
kubectl -n bookstore delete pod -l app=postgres          # Pod is recreated by the Deployment
kubectl -n bookstore rollout status deploy/postgres
curl http://$(minikube ip)/api/books                       # "Persistence Test" is still there
```

**How each requirement is met**

| Requirement | Where |
|---|---|
| Namespace `bookstore` | `k8s/00-namespace.yaml` |
| Deployments for frontend, backend, PostgreSQL | `06-frontend.yaml`, `05-backend.yaml`, `04-database.yaml` |
| ClusterIP Services for backend and PostgreSQL | `backend` and `postgres` Services |
| Frontend exposed | NodePort 30080 **and** Ingress `bookstore-ingress` |
| ConfigMap (DB host, DB name, app port) | `bookstore-config` |
| Secret (PostgreSQL user + password) | `postgres-secret` |
| PVC for PostgreSQL | `postgres-pvc` mounted at `/var/lib/postgresql/data` |
| Requests/limits | frontend 50m/64Mi → 200m/128Mi; backend 100m/128Mi → 500m/256Mi |
| Liveness + readiness on `/health` | `05-backend.yaml` |
| Service DNS for backend → DB | `DB_HOST=postgres.bookstore.svc.cluster.local`, `DATABASE_URL` built from ConfigMap + Secret |

---

## 7. Q2 — Monitoring

### 7.1 Metrics endpoint
The backend uses `prom-client`: `collectDefaultMetrics()` (process CPU, memory, event loop, GC) and the counter
`http_requests_total{method, route, status_code}`. Evidence: `./scripts/04-test-app.sh` prints `/metrics`.
An extra route `GET /api/simulate-error` always returns **HTTP 500**; it is used only to test the alert.

### 7.2 Prometheus scrape configuration
Prometheus is installed with the `kube-prometheus-stack` Helm chart (`monitoring/kube-prometheus-stack-values.yaml`).
The job `bookstore-backend` (same as `prometheus/prometheus.yml`) discovers the endpoints of Service `backend`
in namespace `bookstore` (port name `http`) and scrapes `/metrics` every 15 s.
Container CPU comes from the kubelet/cAdvisor, Pod readiness from kube-state-metrics.

Check: Prometheus → **Status → Targets** → `bookstore-backend` shows 2/2 **UP**.

### 7.3 PromQL queries

| # | Query | Meaning |
|---|---|---|
| 1 | `sum(rate(http_requests_total[5m]))` | Requests per second handled by the backend, averaged over the last 5 minutes and summed over all Pods, routes and status codes. `rate()` turns the ever-increasing counter into a per-second speed and handles counter resets after Pod restarts. |
| 2 | `sum by (status_code) (http_requests_total)` | Total number of requests since the Pods started, one value per HTTP status code (e.g. 200, 201, 404, 500). Shows the mix of successful and failed responses. |
| 3 | `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))` | CPU cores used by all application containers in `bookstore` (5-min average). `container!=""` removes the Pod-level total series and `container!="POD"` removes the pause container, so nothing is counted twice. `0.05` = 50 millicores. |

Note: probe requests (`/health`) and Prometheus scrapes (`/metrics`) are also counted by `http_requests_total`,
so queries 1 and 2 are never exactly zero.

### 7.4 Grafana dashboard — "Online Bookstore Monitoring"
Data source **Prometheus** is provisioned by the chart (Connections → Data sources → Prometheus → *Save & test*).
The dashboard is loaded automatically from `grafana/online-bookstore-dashboard.json`
(or import it: Dashboards → New → Import → upload JSON).

| Panel | Visualization | Query |
|---|---|---|
| HTTP Request Rate (requests/sec) | Time series | `sum(rate(http_requests_total{job="bookstore-backend"}[5m]))` |
| HTTP Requests by Status Code (total) | Bar gauge | `sum by (status_code) (http_requests_total{job="bookstore-backend"})` |
| Backend CPU Usage (cores) | Time series | `sum by (pod) (rate(container_cpu_usage_seconds_total{namespace="bookstore", container="backend"}[5m]))` |
| Backend Pod Availability | Stat | `kube_deployment_spec_replicas`, `kube_deployment_status_replicas_available`, `kube_pod_status_ready`, `up{job="bookstore-backend"}` |
| HTTP 5xx Error Rate (%) | Time series + 5% threshold line | same expression as the alert (below) |

### 7.5 Grafana alert rule

Create in Grafana: **Alerting → Alert rules → New alert rule**

| Setting | Value |
|---|---|
| Rule name | `Bookstore - High HTTP 5xx Error Rate` |
| Query A (Prometheus) | see below |
| Condition | Reduce **Last** of A → Threshold **IS ABOVE 5** |
| Folder / Evaluation group | `Bookstore` / `bookstore-alerts`, **evaluation interval 1m** |
| Pending period | **2m** (condition must hold for 2 consecutive minutes) |
| No data handling | **Normal** (OK) |
| Error handling | Error |
| Labels | `severity=critical`, `app=bookstore` |
| Summary | `Bookstore backend HTTP 5xx error rate is above 5% for 2 minutes` |
| Contact point | default (email delivery not required) |

```promql
(
  sum(rate(http_requests_total{job="bookstore-backend", route!~"/health|/metrics", status_code=~"5.."}[5m]))
  /
  clamp_min(sum(rate(http_requests_total{job="bookstore-backend", route!~"/health|/metrics"}[5m])), 0.001)
) * 100
and on()
(
  sum(rate(http_requests_total{job="bookstore-backend", route!~"/health|/metrics"}[5m])) > 0.1
)
```

**How false alerts are avoided**
- Kubernetes probes (`/health`) and Prometheus scrapes (`/metrics`) are excluded, so only real user traffic is measured.
- `and on() (... > 0.1)` = **minimum-traffic condition**: the query returns a value only when users send at least 0.1 req/s (6 requests/min). With no or very little traffic it returns *no data*, and *No data → Normal* keeps the rule quiet.
- `clamp_min(..., 0.001)` prevents division by zero.
- Pending period 2m with 1m evaluation: one short spike does not fire the alert.

**Demonstration (controlled test)**

```bash
./scripts/08-simulate-5xx.sh      # ~50% of requests return 500 for 7 minutes
```
Alert state: **Normal → Pending (~1 min) → Firing (after 2 more minutes)** → back to Normal after the script stops.
Export the rule (rule → More → Export → YAML) to `grafana/alert-rule-export.yaml`.

---

## 8. Evidence (screenshots/)

| File | Shows |
|---|---|
| 01-docker-build-push.png | `docker images` and successful push |
| 02-dockerhub.png | Both repositories on Docker Hub |
| 03-get-pods-svc-pvc.png | `kubectl get pods/svc/pvc -n bookstore` |
| 04-ingress-configmap-secret.png | `kubectl get ingress,configmap,secret -n bookstore` |
| 05-app-books.png | Frontend in browser with the catalogue |
| 06-app-order.png | Demo order success message |
| 07-test-script.png | Output of `scripts/04-test-app.sh` |
| 08-metrics-endpoint.png | `/metrics` output |
| 09-prometheus-targets.png | `bookstore-backend` target UP |
| 10/11/12-query-1/2/3.png | The three PromQL queries |
| 13-grafana-datasource.png | Prometheus data source test OK |
| 14-grafana-dashboard.png | Dashboard with all panels showing data |
| 15-alert-rule.png | Alert rule configuration |
| 16-alert-firing.png | Alert in Pending/Firing state |

## 9. Cleanup

```bash
helm uninstall monitoring -n monitoring
kubectl delete namespace bookstore monitoring
minikube delete
```

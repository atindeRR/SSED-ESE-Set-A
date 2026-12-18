# Online Bookstore on Kubernetes: Deployment, Monitoring and Alerting

**SSED (AI316B) ESE, Set A** · Divyansh Singh · Roll No. 202401100300105 · CSE (AI), Section B

The original question paper is kept in [docs/QUESTION_PAPER.md](docs/QUESTION_PAPER.md).

| Item | Value |
|---|---|
| Forked repository | https://github.com/Divyansh902/SSED-ESE-Set-A |
| Upstream (instructor) | https://github.com/atindeRR/SSED-ESE-Set-A |
| Working branch | `ese-set-a-solution` |
| Pull Request | https://github.com/atindeRR/SSED-ESE-Set-A/pull/19 |
| Cluster | k3s v1.30.6 (single node, `rancher/k3s` in Docker Desktop), Traefik Ingress, local-path storage |
| Frontend image | [`docker.io/divy200508/bookstore-frontend:1.0.0`](https://hub.docker.com/r/divy200508/bookstore-frontend/tags) (linux/amd64 + linux/arm64) |
| Backend image | [`docker.io/divy200508/bookstore-backend:1.1.0`](https://hub.docker.com/r/divy200508/bookstore-backend/tags) (linux/amd64 + linux/arm64; `1.0.0` also pushed) |

## Application URLs

| What | URL | How it is exposed |
|---|---|---|
| Bookstore UI (Ingress) | http://bookstore.localhost:8088 | Traefik Ingress `bookstore`, host `bookstore.localhost` (cluster port 80 published on host 8088) |
| Bookstore UI (NodePort) | http://localhost:30080 | Service `frontend`, type NodePort 30080 |
| API through the UI | http://bookstore.localhost:8088/api/books, `/api/orders`, `/health`, `/metrics` | Nginx in the frontend Pod proxies to Service `backend` |
| Prometheus | http://localhost:30090 | Service `prometheus`, NodePort 30090 |
| Grafana | http://localhost:30030 (user `admin`, password in `monitoring/03-grafana.yaml`) | Service `grafana`, NodePort 30030 |

> `*.localhost` resolves to 127.0.0.1 in browsers and curl. On a cluster without the host port mapping, use
> `kubectl -n bookstore port-forward svc/frontend 8080:80` and open http://localhost:8080.

## Repository layout

```
backend/            Express API + Dockerfile (multi-stage, non-root, HEALTHCHECK)
frontend/           React/Vite UI + Dockerfile (multi-stage: node build -> nginx) + nginx.conf
k8s/                Q1 manifests: namespace, configmap, secret, PVC, postgres, backend, frontend, ingress, HPA
monitoring/         Q2 manifests: Prometheus (+RBAC), kube-state-metrics, Grafana
prometheus/         prometheus.yml (scrape configuration)
grafana/            datasource / dashboard / alert-rule provisioning + dashboard JSON export
scripts/            generate-traffic.sh, simulate-5xx.sh
kustomization.yaml  deploys everything:  kubectl apply -k .
```

---

## Q1: Containerization and Kubernetes deployment

### Part A: Docker images

* **Backend** ([backend/Dockerfile](backend/Dockerfile)): `node:20-alpine`, two stages. `npm ci --omit=dev` runs from the committed lockfile in the first stage. The runtime stage holds only `node_modules`, `package.json` and `src/`, runs as the non-root `node` user and has a `HEALTHCHECK` on `/health`. No connection string is baked in: `DATABASE_URL` is injected at runtime.
* **Frontend** ([frontend/Dockerfile](frontend/Dockerfile)): multi-stage. `node:20-alpine` runs `vite build`, then only `dist/` is copied into `nginx:1.27-alpine`. [nginx.conf](frontend/nginx.conf) serves the SPA and proxies `/api/`, `/health` and `/metrics` to `backend.bookstore.svc.cluster.local:3000`, so the browser uses same-origin URLs and needs no CORS.

Build and push (multi-arch with buildx):

```bash
docker buildx build --platform linux/amd64,linux/arm64 -t divy200508/bookstore-backend:1.1.0  -t divy200508/bookstore-backend:latest  --push backend
docker buildx build --platform linux/amd64,linux/arm64 -t divy200508/bookstore-frontend:1.0.0 -t divy200508/bookstore-frontend:latest --push frontend
```

Source changes: the UI calls the API with relative URLs, has a *View details* action (`GET /api/books/:id`) and shows the order confirmation on the page. The API retries the database connection at start-up instead of crash-looping, handles PostgreSQL pool errors and shuts down cleanly on SIGTERM.

### Part B: Kubernetes resources (namespace `bookstore`)

| Requirement | Manifest |
|---|---|
| Namespace `bookstore` | [k8s/00-namespace.yaml](k8s/00-namespace.yaml) |
| ConfigMap: DB host, port, name, app port | [k8s/01-configmap.yaml](k8s/01-configmap.yaml): `DB_HOST=postgres.bookstore.svc.cluster.local` |
| Secret: PostgreSQL user and password | [k8s/02-secret.yaml](k8s/02-secret.yaml) |
| PVC for PostgreSQL | [k8s/03-database-pvc.yaml](k8s/03-database-pvc.yaml): 1Gi RWO, default StorageClass (dynamic) |
| PostgreSQL Deployment + ClusterIP Service | [k8s/04-database.yaml](k8s/04-database.yaml): `Recreate` strategy, `pg_isready` probes |
| Backend Deployment + ClusterIP Service | [k8s/05-backend.yaml](k8s/05-backend.yaml): 2 replicas, requests/limits, `/health` liveness + readiness |
| Frontend Deployment + NodePort Service | [k8s/06-frontend.yaml](k8s/06-frontend.yaml): 2 replicas, requests/limits, NodePort 30080 |
| Ingress | [k8s/07-ingress.yaml](k8s/07-ingress.yaml): host `bookstore.localhost` |
| HPA (extra) | [k8s/08-hpa.yaml](k8s/08-hpa.yaml): backend 2–4 replicas at 70 % CPU |

The backend builds its connection string from the ConfigMap and the Secret with Kubernetes variable expansion. The host is the PostgreSQL Service DNS name:

```yaml
- name: DATABASE_URL
  value: postgresql://$(DB_USER):$(DB_PASSWORD)@$(DB_HOST):$(DB_PORT)/$(DB_NAME)
```

### Deploy

```bash
# any cluster; for the k3s-in-Docker cluster used here:
docker run -d --privileged --name bookstore-k3s -p 16443:6443 -p 8088:80 \
  -p 30080:30080 -p 30090:30090 -p 30030:30030 rancher/k3s:v1.30.6-k3s1 server --tls-san 127.0.0.1
docker exec bookstore-k3s cat /etc/rancher/k3s/k3s.yaml | sed 's#127.0.0.1:6443#127.0.0.1:16443#' > ~/.kube/bookstore-k3s
export KUBECONFIG=~/.kube/bookstore-k3s

kubectl apply -f k8s/          # Q1 only
kubectl apply -k .             # Q1 + Q2 (app + monitoring)
```

### Verify Q1

```bash
kubectl get pods -n bookstore            # postgres 1/1, backend 2/2, frontend 2/2 Running
kubectl get svc -n bookstore             # backend + postgres ClusterIP, frontend NodePort 80:30080
kubectl get pvc -n bookstore             # postgres-data Bound (local-path)
curl http://bookstore.localhost:8088/api/books
curl -X POST http://bookstore.localhost:8088/api/orders -H 'Content-Type: application/json' -d '{"bookIds":[1,2]}'
# -> HTTP 201 {"message":"Demo order accepted","bookIds":[1,2],"orderId":"ORD-..."}
```

Persistence check: add a book, `kubectl -n bookstore delete pod -l app=postgres`, then list again. The book is still there because the data lives on the PVC.

---

## Q2: Monitoring, dashboards and alerting (namespace `monitoring`)

### Part A: Metrics and Prometheus

* The backend uses **prom-client**: `collectDefaultMetrics()` (process CPU, resident memory, open FDs, heap, event loop lag) and a counter `http_requests_total{method, route, status_code}`. Routes use the Express pattern (for example `/api/books/:id`), so label cardinality stays low.
* [prometheus/prometheus.yml](prometheus/prometheus.yml) has these jobs:
  * `bookstore-backend`: `kubernetes_sd_configs` role `endpoints` in namespace `bookstore`. It keeps the Service named `backend` that has `prometheus.io/scrape: "true"` and port `http`, which gives one target per backend Pod with `namespace`, `service` and `pod` labels.
  * `kubernetes-cadvisor`: kubelet cAdvisor through the API server proxy, for `container_cpu_usage_seconds_total`.
  * `kube-state-metrics`: Deployment and Pod readiness.
* RBAC for service discovery is in [monitoring/01-prometheus.yaml](monitoring/01-prometheus.yaml).
* Target status: open http://localhost:30090/targets. All jobs should be **UP**.

#### PromQL queries

| # | Query | Meaning |
|---|---|---|
| 1 | `sum(rate(http_requests_total[5m]))` | Requests per second handled by all backend Pods, averaged over a 5-minute window. `rate()` turns the ever-growing counter into a per-second rate and handles counter resets. `sum()` adds the Pods together. |
| 2 | `sum by (status_code) (http_requests_total)` | Total requests since the Pods started, one series per HTTP status code (200, 201, 400, 404, 500, …). It shows the mix of successful and failed requests. Wrap it in `rate()` for a per-second view. |
| 3 | `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))` | CPU cores used by all containers in `bookstore` (cAdvisor). `container!=""` drops the Pod-level cgroup aggregate and `container!="POD"` drops the pause container, so nothing is counted twice. A value of 0.05 means 5 % of one core. |

### Part B: Grafana dashboard *Online Bookstore Monitoring*

The Prometheus data source, the dashboard and the alert rule are provisioned from files, so `kubectl apply -k .` recreates them. The dashboard source is [grafana/dashboards/online-bookstore-dashboard.json](grafana/dashboards/online-bookstore-dashboard.json). The JSON exported from the running Grafana (`GET /api/dashboards/uid/online-bookstore`) is [grafana/dashboards/online-bookstore-dashboard.export.json](grafana/dashboards/online-bookstore-dashboard.export.json).

| Panel | Visualization | Query |
|---|---|---|
| HTTP request rate over time | Time series | `sum(rate(http_requests_total{job="bookstore-backend"}[5m]))` (+ split by `route`) |
| HTTP requests grouped by status code | Bar gauge | `sum by (status_code) (http_requests_total{job="bookstore-backend"})` |
| Request rate by status code | Stacked time series | `sum by (status_code) (rate(http_requests_total[5m]))` |
| Backend CPU usage (cores per Pod) | Time series | `sum by (pod) (rate(container_cpu_usage_seconds_total{namespace="bookstore",container="backend"}[5m]))` + Query 3 |
| Backend Pods ready (available / desired) | Stat | `kube_deployment_status_replicas_available` / `kube_deployment_spec_replicas` |
| Backend Pod readiness | State timeline | `kube_pod_status_ready{namespace="bookstore",pod=~"backend-.*",condition="true"}` |
| HTTP 5xx error rate, current request rate, backend memory | Stat / time series | see JSON |

### Part C: Alert rule

[grafana/provisioning/alerting/bookstore-alerts.yaml](grafana/provisioning/alerting/bookstore-alerts.yaml), rule **"Bookstore API - HTTP 5xx error rate above 5%"** in folder *Online Bookstore*, group `bookstore-api-errors`:

* **A**: 5xx percentage: `(sum(rate(http_requests_total{status_code=~"5.."}[5m])) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100`
* **B**: total request rate: `sum(rate(http_requests_total[5m]))`
* **C** (condition): `$A > 5 && $B > 0.1`
* **Evaluation interval** 30 s, **pending period (`for`) 2m**. The condition must stay true for 2 consecutive minutes before the alert fires.
* **Avoiding false alerts with no traffic:** `clamp_min(..., 0.001)` prevents division by zero. The `$B > 0.1` guard (at least 6 requests per minute) stops a single failed request from looking like a 100 % error rate. `noDataState: OK` means an idle API with no series is not treated as an incident.

**Controlled test:** [scripts/simulate-5xx.sh](scripts/simulate-5xx.sh) scales PostgreSQL to 0 replicas. `/api/books` then returns HTTP 500 while `/api/orders` and `/health` keep working. The script keeps traffic flowing and restores the database afterwards. The rule goes *Normal → Pending → Firing*, then back to *Normal* after recovery. Email delivery is not configured, because the exam does not require it.

### Reproduce the monitoring setup

```bash
kubectl apply -k .                                   # app + monitoring
kubectl -n monitoring get pods                       # prometheus, kube-state-metrics, grafana Running
./scripts/generate-traffic.sh 600 &                  # normal traffic for 10 min
open http://localhost:30090/targets                  # all targets UP
open http://localhost:30030/d/online-bookstore       # dashboard
./scripts/simulate-5xx.sh 240                        # 5xx test -> alert Pending -> Firing
open http://localhost:30030/alerting/list
```

## Evidence

The screenshots and command outputs for every step are in the submission PDF
`202401100300105_Divyansh_Singh_ESE_SetA.pdf`, which is uploaded on Moodle.

# Online Bookstore on Kubernetes — SSED (AI316B) ESE Set A

Deployment and monitoring of the Online Bookstore (React + Node.js/Express + PostgreSQL)
on Kubernetes, with Prometheus, Grafana dashboards and a Grafana alert rule.
The original question paper is in [QUESTION-PAPER.md](QUESTION-PAPER.md).

| | |
|---|---|
| Student | Rishabh Singh — Roll No. 202401100300201 |
| Fork | https://github.com/Rishabhsingh26/SSED-ESE-Set-A |
| Cluster | Docker Desktop Kubernetes v1.36 (kind, 1 node, arm64) |
| Backend image | `docker.io/rishabh26104/bookstore-backend:1.0.0` — https://hub.docker.com/r/rishabh26104/bookstore-backend |
| Frontend image | `docker.io/rishabh26104/bookstore-frontend:1.0.0` — https://hub.docker.com/r/rishabh26104/bookstore-frontend |

## Application URLs

| Service | URL | How |
|---|---|---|
| Bookstore frontend | http://localhost:8080 | `kubectl -n bookstore port-forward svc/frontend 8080:80` |
| Bookstore frontend (NodePort) | http://&lt;node-ip&gt;:30080 | NodePort Service (Minikube: `minikube service frontend -n bookstore`) |
| Bookstore frontend (Ingress) | http://bookstore.local | needs an Ingress controller + `/etc/hosts` entry |
| Backend API (through frontend) | http://localhost:8080/api/books | nginx proxies `/api/*` to the backend Service |
| Prometheus | http://localhost:9090 | `kubectl -n monitoring port-forward svc/prometheus 9090:9090` |
| Grafana | http://localhost:3001 (admin / Bookstore2026) | `kubectl -n monitoring port-forward svc/grafana 3001:3000` |

> On Docker Desktop (kind mode) NodePorts are not published to the Mac, so port-forward is used.

## Architecture

```
Browser ──> frontend Service (NodePort 30080 / Ingress / port-forward)
              └─ frontend Pods: nginx serving the Vite build, proxies /api and /metrics
                   └─ backend Service (ClusterIP :3000)
                        └─ backend Pods: Express API, /health, /metrics (prom-client)
                             └─ postgres Service (ClusterIP :5432)
                                  └─ postgres Pod ── PVC postgres-pvc (1Gi)

monitoring namespace:
  Prometheus ──scrapes──> backend endpoints (bookstore ns), cAdvisor (kubelet), kube-state-metrics
  Grafana ──queries──> Prometheus  (dashboard + 5xx alert rule provisioned from files)
```

## Repository layout

```
backend/                 Express API + Dockerfile (slim, non-root)
frontend/                React/Vite app + multi-stage Dockerfile + nginx.conf
docker-compose.yml       Optional local run without Kubernetes
k8s/00..08-*.yaml        Q1: namespace, ConfigMap, Secret, PVC, PostgreSQL, backend, frontend, Ingress, HPA
k8s/monitoring/          Q2: Prometheus (+RBAC), kube-state-metrics, Grafana
prometheus/prometheus.yml           Prometheus scrape configuration (source of truth)
grafana/dashboards/online-bookstore-monitoring.json   Grafana dashboard export
grafana/provisioning/    Grafana data source, dashboard provider, alert rule
scripts/generate-monitoring-configmaps.sh   Rebuilds the monitoring ConfigMaps from the files above
screenshots/             Evidence for the submission
```

---

# Q1 — Containerization and Kubernetes deployment

## Part A — Docker images

**Frontend** ([frontend/Dockerfile](frontend/Dockerfile)) — multi-stage:
1. `node:22-alpine` installs dependencies and runs `vite build`.
2. `nginx:1.27-alpine` serves only the static `dist/` output with [nginx.conf](frontend/nginx.conf).
   Final image ≈ 76 MB (no Node.js, no source, no `node_modules`).

The frontend now calls the API on its own origin (`/api/...`) instead of `http://localhost:3000`,
which cannot work from a user's browser in a cluster. nginx forwards `/api/` to the `backend` Service.
`VITE_API_URL` can still be set as a build arg if the API is on another origin.

**Backend** ([backend/Dockerfile](backend/Dockerfile)) — `node:22-alpine`, production dependencies only
(`npm install --omit=dev`), npm cache cleaned, runs as the unprivileged `node` user, `.dockerignore`
keeps `node_modules` out of the build context, `HEALTHCHECK` on `/health`.

The PostgreSQL connection string comes from the `DATABASE_URL` environment variable
(see `05-backend.yaml`: it is assembled from ConfigMap and Secret values).

### Build, tag and push

```bash
export DOCKERHUB_USER=rishabh26104
docker login

docker build -t $DOCKERHUB_USER/bookstore-backend:1.0.0  ./backend
docker build -t $DOCKERHUB_USER/bookstore-frontend:1.0.0 ./frontend

docker push $DOCKERHUB_USER/bookstore-backend:1.0.0
docker push $DOCKERHUB_USER/bookstore-frontend:1.0.0
```

The published images are `linux/arm64` (the test cluster runs on Apple Silicon). Both Dockerfiles
also build for `linux/amd64`; to publish a multi-architecture image use:
```bash
docker buildx build --platform linux/amd64,linux/arm64 -t $DOCKERHUB_USER/bookstore-backend:1.0.0  --push ./backend
docker buildx build --platform linux/amd64,linux/arm64 -t $DOCKERHUB_USER/bookstore-frontend:1.0.0 --push ./frontend
```

## Part B — Kubernetes manifests

| File | What it creates | Requirement |
|---|---|---|
| `00-namespace.yaml` | Namespace `bookstore` | B1 |
| `01-configmap.yaml` | `bookstore-config`: `DB_HOST`, `DB_PORT`, `DB_NAME`, `PORT`, `ENABLE_ERROR_SIMULATION` | B5 |
| `02-secret.yaml` | `postgres-secret`: `POSTGRES_USER`, `POSTGRES_PASSWORD` | B6 |
| `03-database-pvc.yaml` | PVC `postgres-pvc` (1Gi, RWO, default StorageClass) | B7 |
| `04-database.yaml` | PostgreSQL Deployment (Recreate strategy, `pg_isready` probes) + ClusterIP Service `postgres` | B2, B3 |
| `05-backend.yaml` | Backend Deployment (2 replicas, init container waits for DB, requests/limits, liveness + readiness on `/health`) + ClusterIP Service `backend` | B2, B3, B8, B9, B10 |
| `06-frontend.yaml` | Frontend Deployment (2 replicas, requests/limits, probes) + NodePort Service `frontend` (30080) | B2, B4, B8 |
| `07-ingress.yaml` | Ingress `bookstore.local` → `frontend:80` | B4 |
| `08-hpa.yaml` | HPA for the backend, 2–5 replicas at 70 % CPU (needs metrics-server) | extra |

**Service DNS (B10):** the backend connects to `postgres.bookstore.svc.cluster.local:5432`
(`DB_HOST` in the ConfigMap). Inside the backend Pod:
`DATABASE_URL=postgresql://bookstore:****@postgres.bookstore.svc.cluster.local:5432/bookstore`.

**Resources (B8):**

| Container | Requests | Limits |
|---|---|---|
| frontend | 50m CPU / 64Mi | 200m CPU / 128Mi |
| backend | 100m CPU / 128Mi | 500m CPU / 256Mi |
| postgres | 100m CPU / 256Mi | 500m CPU / 512Mi |

**Probes (B9):** backend readiness `GET /health` every 5 s (after 5 s), liveness `GET /health` every 10 s (after 15 s).

### Deploy

```bash
kubectl apply -f k8s/00-namespace.yaml
kubectl apply -f k8s/
kubectl -n bookstore rollout status deploy/postgres
kubectl -n bookstore rollout status deploy/backend
kubectl -n bookstore rollout status deploy/frontend
```

Optional Ingress controller (Minikube: `minikube addons enable ingress`; other clusters: ingress-nginx),
then add `127.0.0.1 bookstore.local` (or the Minikube IP) to `/etc/hosts`.

### Verify

```bash
kubectl get pods,svc,pvc -n bookstore
kubectl -n bookstore port-forward svc/frontend 8080:80
curl http://localhost:8080/api/books
curl -X POST -H 'Content-Type: application/json' -d '{"bookIds":[1]}' http://localhost:8080/api/orders
```

Results from this deployment:

```
NAME                            READY   STATUS    RESTARTS   AGE
pod/backend-6fddf9ffd8-8nhj4    1/1     Running   0          48s
pod/backend-6fddf9ffd8-tkhpj    1/1     Running   0          48s
pod/frontend-748694c89c-vqhql   1/1     Running   0          48s
pod/frontend-748694c89c-xgkx2   1/1     Running   0          48s
pod/postgres-584fc6f7cc-cx2sb   1/1     Running   0          48s

NAME               TYPE        CLUSTER-IP      EXTERNAL-IP   PORT(S)        AGE
service/backend    ClusterIP   10.96.218.42    <none>        3000/TCP       48s
service/frontend   NodePort    10.96.172.206   <none>        80:30080/TCP   48s
service/postgres   ClusterIP   10.96.71.247    <none>        5432/TCP       48s

NAME                                 STATUS   VOLUME                                     CAPACITY   ACCESS MODES   STORAGECLASS
persistentvolumeclaim/postgres-pvc   Bound    pvc-414e21bc-2a9a-410b-be09-38f461317d06   1Gi        RWO            standard
```

```
GET  /api/books  -> [{"id":1,"title":"The Kubernetes Book",...},{"id":2,"title":"Designing Data-Intensive Applications",...}]
POST /api/orders -> HTTP 201 {"message":"Demo order accepted","bookIds":[1],"orderId":"ORD-1797570372612"}
```

**Persistence check:** a book was added with `POST /api/books`, the PostgreSQL Pod was deleted,
and after the new Pod started the book was still returned by `GET /api/books`.

---

# Q2 — Monitoring, dashboarding and alerting

## Deploy the monitoring stack

```bash
kubectl apply -f k8s/monitoring/
kubectl -n monitoring rollout status deploy/prometheus
kubectl -n monitoring rollout status deploy/kube-state-metrics
kubectl -n monitoring rollout status deploy/grafana

kubectl -n monitoring port-forward svc/prometheus 9090:9090
kubectl -n monitoring port-forward svc/grafana 3001:3000     # admin / Bookstore2026
```

If you edit `prometheus/prometheus.yml` or anything under `grafana/`, run
`./scripts/generate-monitoring-configmaps.sh`, re-apply `k8s/monitoring/`, and bump the
`config-version` annotation (or `kubectl -n monitoring rollout restart deploy/<name>`).

## Part A — Metrics and Prometheus

**Backend instrumentation:** the backend already uses `prom-client`:
- `collectDefaultMetrics()` → process metrics (`process_cpu_seconds_total`, `process_resident_memory_bytes`, Node.js event loop/heap).
- `http_requests_total{method, route, status_code}` counter, incremented for every response.

```
$ curl -s http://localhost:8080/metrics | grep -E '^http_requests_total|^process_cpu'
process_cpu_seconds_total 0.205843
http_requests_total{method="GET",route="/health",status_code="200"} 2
http_requests_total{method="GET",route="/api/books",status_code="200"} 1
```

**Scrape configuration** — [prometheus/prometheus.yml](prometheus/prometheus.yml):

| Job | Discovers | Purpose |
|---|---|---|
| `bookstore-backend` | Kubernetes endpoints of Service `backend`, port `http`, namespace `bookstore` | `http_requests_total` + process metrics from every backend Pod |
| `kubernetes-cadvisor` | each node's kubelet via the API server proxy | `container_cpu_usage_seconds_total`, `container_memory_working_set_bytes` |
| `kube-state-metrics` | `kube-state-metrics.monitoring.svc:8080` | Pod readiness, Deployment replicas |
| `prometheus` | itself | self-monitoring |

Prometheus runs with a ServiceAccount and ClusterRole that allow it to list/watch Services, Endpoints,
Pods and Nodes and read `nodes/proxy` (for cAdvisor).

**Target status** (Status → Targets) — all `UP`:

```
bookstore-backend    backend-6fddf9ffd8-tkhpj   up
bookstore-backend    backend-6fddf9ffd8-8nhj4   up
kube-state-metrics   kube-state-metrics.monitoring.svc.cluster.local:8080   up
kubernetes-cadvisor  /api/v1/nodes/desktop-control-plane/proxy/metrics/cadvisor   up
prometheus           localhost:9090   up
```

### PromQL queries

**Query 1 — HTTP request rate**
```promql
sum(rate(http_requests_total[5m]))
```
`rate(...[5m])` turns each ever-increasing counter series into a per-second rate averaged over the
last 5 minutes (it also handles counter resets when a Pod restarts). `sum` adds up all routes, methods,
status codes and Pods, giving the total requests per second served by the backend.
Result here: `0.283` req/s (light traffic: health probes plus test requests).

**Query 2 — HTTP requests grouped by status code**
```promql
sum by (status_code) (http_requests_total)
```
Adds up the raw counters (total requests since each Pod started) and keeps only the `status_code`
label, so there is one value per status code. Useful to see the mix of successes (2xx), client
errors (4xx) and server errors (5xx). Result here: `200 → 122`, `201 → 2`.
For a trend over time, `sum by (status_code) (rate(http_requests_total[5m]))` is used on the dashboard.

**Query 3 — CPU usage for containers in the bookstore namespace**
```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```
`container_cpu_usage_seconds_total` comes from cAdvisor: CPU seconds consumed by each container.
Its per-second rate is the number of CPU cores in use. `container!=""` drops the Pod-level aggregate
series and `container!="POD"` drops the pause container, so only real application containers are counted.
Result here: `0.0047` cores (≈ 5 millicores) for all bookstore containers together.

## Part B — Grafana dashboard

Grafana is provisioned from files, so the data source, dashboard and alert exist as soon as the Pod starts:
- Data source **Prometheus** (uid `prometheus`) → `http://prometheus.monitoring.svc.cluster.local:9090`
  ([grafana/provisioning/datasources/prometheus.yaml](grafana/provisioning/datasources/prometheus.yaml))
- Dashboard **Online Bookstore Monitoring** in folder *Bookstore*
  ([grafana/dashboards/online-bookstore-monitoring.json](grafana/dashboards/online-bookstore-monitoring.json))

| # | Panel | Visualization | Query |
|---|---|---|---|
| 1 | HTTP Request Rate (req/s) | Time series | `sum(rate(http_requests_total{namespace="bookstore"}[5m]))` |
| 2 | HTTP Requests by Status Code (total) | Bar gauge | `sum by (status_code) (http_requests_total{namespace="bookstore"})` |
| 3 | Backend CPU Usage (cores) | Time series, one line per Pod + total | `sum by (pod) (rate(container_cpu_usage_seconds_total{namespace="bookstore", pod=~"backend-.*", container!="", container!="POD"}[5m]))` |
| 4 | Backend Pod Availability | Stat (green ≥ 1, red = 0) | `sum(kube_pod_status_ready{namespace="bookstore", pod=~"backend-.*", condition="true"})`, `kube_deployment_status_replicas_available{...}`, `kube_deployment_spec_replicas{...}`, `up{job="bookstore-backend"}` |
| 5 | HTTP 5xx Error Rate (%) | Time series with a red 5 % threshold line | the alert expression |
| 6 | HTTP Request Rate by Status Code (req/s) | Time series | `sum by (status_code) (rate(http_requests_total{namespace="bookstore"}[5m]))` |

To export the dashboard again from the UI: Dashboard → Share → Export → *Save to file*.

## Part C — Alert rule

Defined in [grafana/provisioning/alerting/bookstore-alerts.yaml](grafana/provisioning/alerting/bookstore-alerts.yaml).

| Setting | Value |
|---|---|
| Rule name | **Bookstore Backend - HTTP 5xx error rate above 5%** |
| Folder / group | Bookstore / `bookstore-backend-alerts` |
| Evaluation interval | every **1 minute** |
| Pending period (`for`) | **2 minutes** — the condition must hold on consecutive evaluations for 2 minutes |
| Labels | `severity=critical`, `service=bookstore-backend` |

Queries:
- **A — error rate %**
  ```promql
  (
    sum(rate(http_requests_total{namespace="bookstore", status_code=~"5.."}[5m]))
    /
    clamp_min(sum(rate(http_requests_total{namespace="bookstore"}[5m])), 0.001)
  ) * 100
  ```
- **B — traffic**: `sum(rate(http_requests_total{namespace="bookstore"}[5m]))`
- **C — condition** (math expression): `$A > 5 && $B > 0.1`

**Avoiding false alerts with no or little traffic:**
- `clamp_min(..., 0.001)` stops a divide-by-zero when there are no requests, so A is `0`, not `NaN`.
- The `$B > 0.1` guard (more than ~6 requests per minute) means one failed request out of two
  cannot fire the alert by itself; a percentage is only trusted with enough traffic behind it.
- *No data* is mapped to `OK`, so an idle backend does not alert.
- The 5-minute rate window plus the 2-minute pending period ignore short spikes.

**Controlled test:** `GET /api/simulate-error` always returns HTTP 500 when
`ENABLE_ERROR_SIMULATION=true` (ConfigMap). Set it to `false` to turn the endpoint off (it then returns 404).

```bash
kubectl -n bookstore port-forward svc/frontend 8080:80
# ~50 % errors at ~4 req/s for a few minutes
end=$((SECONDS+300)); while [ $SECONDS -lt $end ]; do
  curl -s -o /dev/null localhost:8080/api/books
  curl -s -o /dev/null localhost:8080/api/simulate-error
  sleep 0.5
done
```

Observed state of the rule: `Normal` → `Pending` after the first evaluation above 5 % →
`Firing` after 2 more minutes; back to `Normal` a few minutes after the error traffic stops.
See Alerting → Alert rules in Grafana.

## Part D — Evidence checklist

Screenshots to place in [screenshots/](screenshots/):

- [ ] `kubectl get pods,svc,pvc -n bookstore`
- [ ] Bookstore UI with the book catalogue, and the "Demo order accepted" message
- [ ] `/metrics` output
- [ ] Prometheus → Status → Targets (all UP)
- [ ] Prometheus graph/table for Query 1, 2 and 3
- [ ] Grafana dashboard with all panels showing data
- [ ] Grafana alert rule (configuration and Firing state)

---

## Local run without Kubernetes (optional)

```bash
cp .env.example .env
docker compose up --build
# Frontend: http://localhost:8080   API: http://localhost:3000/api/books
```

## Clean up

```bash
kubectl delete namespace bookstore monitoring
kubectl delete clusterrole,clusterrolebinding prometheus kube-state-metrics
```

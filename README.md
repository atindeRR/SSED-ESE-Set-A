# Online Bookstore — Kubernetes Deployment & Monitoring (SSED ESE Set A, AI316B)

**Student:** Shivam Pandey  
**University Roll Number:** 202401100300234  
**Repository (fork):** https://github.com/shivamm-5106/SSED-ESE-Set-A

A full-stack Online Bookstore (React/Vite frontend, Node.js/Express backend, PostgreSQL) containerized with Docker, deployed on a Kind Kubernetes cluster using NodePort, and monitored with Prometheus, Grafana, and kube-state-metrics.

---

## 1. Application URLs

| Component | URL | Credentials |
|---|---|---|
| Frontend (Bookstore) | http://localhost:8080 | — |
| Grafana | http://localhost:30030 | `admin` / `admin123` |
| Prometheus | http://localhost:30090 | — |
| Backend API (in-cluster) | `http://backend.bookstore.svc.cluster.local:3000` | — |
| Database (in-cluster) | `db.bookstore.svc.cluster.local:5432` | from Secret `bookstore-secret` |

NodePort mappings (configured in `kind/kind-config.yaml`):
- `30080` (frontend service) → host `8080`
- `30030` (Grafana) → host `30030`
- `30090` (Prometheus) → host `30090`

An optional Ingress manifest (`k8s/07-ingress.yaml`, host `bookstore.local`, class `nginx`) is included for clusters that have an ingress controller installed. Kind does not ship with one, so NodePort is the primary access path.

---

## 2. Docker Images

| Component | Image | Registry |
|---|---|---|
| Backend | `shivam5106/bookstore-backend:1.0.0` | https://hub.docker.com/r/shivam5106/bookstore-backend |
| Frontend | `shivam5106/bookstore-frontend:1.0.1` | https://hub.docker.com/r/shivam5106/bookstore-frontend |

- **Backend** (`backend/Dockerfile`): two-stage-ish optimized build on `node:20-alpine`, production dependencies only (`npm install --omit=dev`), runs as the non-root `node` user, exposes port `3000`, starts with `npm start`.
- **Frontend** (`frontend/Dockerfile`): multi-stage build — `node:20-alpine` runs `npm install && npm run build`, then the static `dist/` output and `nginx.conf` are copied into `nginx:1.27-alpine`.
- The backend receives `DATABASE_URL` (and its parts) through environment variables; the connection string is assembled in Kubernetes from the ConfigMap and Secret using `$(VAR)` expansion.

Rebuild and push:

```bash
docker build -t shivam5106/bookstore-backend:1.0.0 ./backend
docker build -t shivam5106/bookstore-frontend:1.0.1 ./frontend
docker push shivam5106/bookstore-backend:1.0.0
docker push shivam5106/bookstore-frontend:1.0.1
```

### Application code fixes
- `frontend/src/main.jsx`: the API base defaults to an empty string (relative URLs), so browser requests go to `/api/*` and are proxied by nginx to the backend Service.
- `frontend/nginx.conf`: uses `resolver kube-dns.kube-system.svc.cluster.local` with a variable upstream (`backend.bookstore.svc.cluster.local:3000`) so nginx starts even when the backend Service is not yet resolvable, and proxies `/api/` and `/metrics`.
- `backend/src/server.js`: `initDb()` retries with backoff (30 attempts × 3 s) instead of exiting immediately if PostgreSQL is not ready yet.

---

## 3. Q1 — Deploy to Kubernetes

### Prerequisites
- Docker, `kubectl`, `kind`
- Images available from Docker Hub (or loaded into Kind with `kind load docker-image ...` when offline/rate-limited)

### Deploy

```bash
kind create cluster --config kind/kind-config.yaml
kubectl apply -f k8s/
kubectl wait --for=condition=ready pod -l app=db -n bookstore --timeout=180s
kubectl wait --for=condition=ready pod -l app=backend -n bookstore --timeout=180s
kubectl wait --for=condition=ready pod -l app=frontend -n bookstore --timeout=120s
```

### Manifests (`k8s/`)
| File | Contents |
|---|---|
| `00-namespace.yaml` | Namespace `bookstore` |
| `01-configmap.yaml` | `bookstore-config`: `POSTGRES_DB=bookstore`, `DB_HOST=db`, `DB_PORT=5432`, `PORT=3000`, `APP_PORT=3000` |
| `02-secret.yaml` | `bookstore-secret`: PostgreSQL username and password |
| `03-database-pvc.yaml` | 1Gi RWO PVC `postgres-data` (bound by Kind's default `standard` StorageClass) |
| `04-database.yaml` | PostgreSQL 16 Deployment + ClusterIP Service `db:5432`, PVC mount, `pg_isready` probes, resource requests/limits |
| `05-backend.yaml` | Backend Deployment + ClusterIP Service `backend:3000`, CPU/memory requests & limits, startup/readiness/liveness probes on `/health` |
| `06-frontend.yaml` | Frontend Deployment + NodePort Service (`30080`), CPU/memory requests & limits, HTTP probes |
| `07-ingress.yaml` | Optional nginx Ingress for `bookstore.local` |
| `08-hpa.yaml` | Optional HPA for the backend (needs metrics-server) |

### Verification

```bash
kubectl get pods -n bookstore
kubectl get svc -n bookstore
kubectl get pvc -n bookstore
kubectl get deployments -n bookstore

curl http://localhost:8080/api/books
curl -X POST http://localhost:8080/api/orders \
  -H 'Content-Type: application/json' -d '{"bookIds":[1]}'
```

Observed results (saved in `evidence/q1-kubernetes.txt` and `evidence/q1-app-test.txt`):
- `backend`, `db`, and `frontend` pods are `1/1 Running`.
- Services: `backend` (ClusterIP 3000), `db` (ClusterIP 5432), `frontend` (NodePort 80:30080).
- PVC `postgres-data` is `Bound` (1Gi).
- `GET /api/books` returns the two seeded books (`The Kubernetes Book`, `Designing Data-Intensive Applications`) with HTTP 200.
- `POST /api/orders` returns `{"message":"Demo order accepted","bookIds":[1],"orderId":"ORD-..."}` with HTTP 201.
- The frontend HTML is served with HTTP 200 at http://localhost:8080.

---

## 4. Q2 — Monitoring, Dashboarding and Alerting

### Deploy monitoring stack

```bash
kubectl apply -f monitoring/ -f monitoring/grafana/dashboards-configmap.yaml
kubectl wait --for=condition=ready pod -l app=prometheus -n monitoring --timeout=180s
kubectl wait --for=condition=ready pod -l app=kube-state-metrics -n monitoring --timeout=180s
kubectl wait --for=condition=ready pod -l app=grafana -n monitoring --timeout=180s
```

### Components (`monitoring/`)
| File | Contents |
|---|---|
| `00-namespace.yaml` | Namespace `monitoring` |
| `01-rbac.yaml` | ServiceAccount + ClusterRole/ClusterRoleBinding allowing Prometheus to discover endpoints/nodes and read `/metrics` |
| `02-prometheus.yaml` | Prometheus ConfigMap, Deployment, NodePort Service `30090` |
| `03-kube-state-metrics.yaml` | kube-state-metrics RBAC, Deployment, ClusterIP Service |
| `04-grafana.yaml` | Grafana admin Secret, datasource + dashboard-provider ConfigMaps, Deployment, NodePort Service `30030` |
| `grafana/dashboards/bookstore.json` | Dashboard **Online Bookstore Monitoring** (also exported in `grafana/dashboards-configmap.yaml`) |
| `grafana/provisioning/` | Datasource and dashboard-provider provisioning files |
| `grafana/alert-rule.json` | Alert rule payload (imported into Grafana via provisioning API) |

The canonical Prometheus scrape configuration is `prometheus/prometheus.yml` (mirrored in the `prometheus-config` ConfigMap). It scrapes:
- `bookstore-backend` — Kubernetes endpoint service discovery restricted to namespace `bookstore`, Service `backend`, port `http` (scrapes `/metrics`)
- `kubelet-cadvisor` — node kubelet `/metrics/cadvisor` over HTTPS with the ServiceAccount bearer token (provides `container_cpu_usage_seconds_total`)
- `kube-state-metrics` — service at `kube-state-metrics.monitoring.svc.cluster.local:8080` (provides deployment/pod availability metrics)
- `prometheus` — self scrape

### Prometheus target verification
All targets report `UP` (evidence: `evidence/q2-prometheus-targets.json`):
- `bookstore-backend` → `10.244.0.12:3000` (`http://10.244.0.12:3000/metrics`) — **up**
- `kube-state-metrics` → `kube-state-metrics.monitoring.svc.cluster.local:8080` — **up**
- `kubelet-cadvisor` → `https://172.18.0.5:10250/metrics/cadvisor` — **up**
- `prometheus` → `localhost:9090` — **up**

The backend `/metrics` endpoint is verified through the frontend proxy too: `curl http://localhost:8080/metrics`. It exposes `http_requests_total{method,route,status_code}` (custom counter), default Node.js process metrics (`process_*`), and container metrics come from cAdvisor.

### PromQL queries and interpretation
Evidence with raw API responses: `evidence/q2-promql-queries.txt`.

1. **HTTP request rate**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   Total average requests per second across all routes/status codes over the last 5 minutes. During the demo it showed ~0.70 req/s (traffic test + probes).

2. **HTTP requests grouped by status code**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   Cumulative requests split by status code. It reported `200` (catalogue, health, metrics, frontend), `201` (demo orders), and `500` (controlled error test).

3. **CPU usage for containers in the bookstore namespace**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   Total CPU cores consumed by the bookstore containers (from kubelet cAdvisor), used for the "Backend CPU Usage" dashboard panel (filtered to `pod=~"backend-.*"`). It returned a small positive utilization (~0.002 cores at idle/low load).

### Grafana dashboard
- Datasource **Prometheus** (`uid: prometheus`, URL `http://prometheus.monitoring.svc.cluster.local:9090`) is provisioned automatically.
- Dashboard **Online Bookstore Monitoring** (`uid: bookstore-monitoring`) is provisioned from `monitoring/grafana/dashboards/bookstore.json` and contains:
  1. **HTTP Request Rate** — time series, `sum(rate(http_requests_total[5m]))`
  2. **HTTP Requests by Status Code** — stacked bar/time series, `sum by (status_code) (http_requests_total)`
  3. **Backend CPU Usage** — time series, `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD", pod=~"backend-.*"}[5m]))`
  4. **Backend Pod Availability** — stat, `kube_deployment_status_replicas_available{namespace="bookstore", deployment="backend"}` (kube-state-metrics)

### Alert rule
- **Rule name:** Online Bookstore - High HTTP 5xx Error Rate
- **Folder / group:** Bookstore Alerts / `bookstore-alerts`
- **Evaluation interval:** 60 s
- **For:** 2 m
- **Condition:** error percentage > 5
- **Query (includes minimum-traffic guard):**
  ```promql
  (sum(rate(http_requests_total{status_code=~"5.."}[5m])) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100
  and on()
  (sum(rate(http_requests_total[5m])) > 0.01)
  ```
  The `clamp_min` prevents divide-by-zero, and the `and on()` minimum-traffic condition returns an empty vector when total traffic is below 0.01 req/s. With `noDataState: OK`, idle periods do not raise false alerts.
- **No-data state:** OK; **Error state:** Alerting

Import via the Grafana provisioning API (repeatable):
```bash
curl -u admin:admin123 -X POST http://localhost:30030/api/folders \
  -H 'Content-Type: application/json' \
  -d '{"uid":"bookstore-alerts","title":"Bookstore Alerts"}'

curl -u admin:admin123 -X POST http://localhost:30030/api/v1/provisioning/alert-rules \
  -H 'Content-Type: application/json' \
  --data-binary @monitoring/grafana/alert-rule.json
```

#### Controlled alert demonstration
The backend returns HTTP 500 when a book is created with an invalid numeric price (`POST /api/books` with `"price":"bad"` triggers a PostgreSQL cast error). Generating these requests raises the 5xx ratio above 5%:

```bash
for i in $(seq 1 300); do
  curl -s -o /dev/null -X POST http://localhost:8080/api/books \
    -H 'Content-Type: application/json' \
    -d '{"title":"x","author":"y","price":"bad"}'
  sleep 0.2
done
```

Observed:
- `POST /api/books` with invalid price returned HTTP 500.
- Error-rate PromQL expression evaluated to ~69% (> 5%).
- Alert rule transitioned from `Normal` → `pending` → `firing` (Alerting) after the 2-minute `for` duration.
- Evidence: `evidence/q2-alert-rule.json`, `evidence/q2-alert-state.txt`.

---

## 5. Repository layout

```
backend/                 Express API, Dockerfile, source
frontend/                React/Vite app, nginx.conf, Dockerfile
k8s/                     Q1 Kubernetes manifests (namespace, config, secret, PVC, DB, backend, frontend, ingress, HPA)
kind/kind-config.yaml    Kind cluster with NodePort host mappings
prometheus/prometheus.yml Prometheus scrape configuration (canonical)
monitoring/              Prometheus, kube-state-metrics, Grafana manifests, dashboard JSON, alert rule
evidence/                Command/API outputs captured during verification
screenshots/             Place UI screenshots here (Grafana dashboard, alert, Prometheus targets/queries)
README.md                This file
```

---

## 6. Verification summary

```bash
# Q1
kubectl get pods,svc,pvc -n bookstore
curl http://localhost:8080/api/books
curl -X POST http://localhost:8080/api/orders -H 'Content-Type: application/json' -d '{"bookIds":[1]}'

# Q2
curl http://localhost:30090/api/v1/targets
curl -u admin:admin123 http://localhost:30030/api/datasources
curl -u admin:admin123 http://localhost:30030/api/search?type=dash-db
curl -u admin:admin123 http://localhost:30030/api/v1/provisioning/alert-rules
```

# Online Bookstore — Kubernetes Deployment & Monitoring (SSED ESE Set A)

- **Student Name:** Deepak Kumar
- **University Roll Number:** `2400291520092`
- **Forked Repository:** https://github.com/kr-deepak17/SSED-ESE-Set-A

Fullstack deployment and observability setup for the **Online Bookstore** application (`React + Vite` frontend, `Node.js + Express` backend, `PostgreSQL` database) on Kubernetes (`kind-ssed-lab`), monitored with **Prometheus**, **kube-state-metrics**, **cAdvisor**, and **Grafana**.

---

## Repository Structure

```text
.
├── backend/
│   ├── Dockerfile                 # Optimized multi-stage Node 20 Alpine image (non-root user)
│   ├── .dockerignore
│   ├── package.json
│   └── src/server.js              # Express API (/api/books, /api/orders, /health, /metrics)
├── frontend/
│   ├── Dockerfile                 # Multi-stage Vite build -> Nginx 1.27 Alpine runtime
│   ├── .dockerignore
│   ├── nginx.conf                 # Serves SPA + proxies /api/ and /metrics to backend:3000
│   ├── package.json
│   └── src/main.jsx
├── k8s/
│   ├── 00-namespace.yaml          # bookstore Namespace
│   ├── 01-configmap.yaml          # Non-sensitive DB host (Service DNS), DB port, DB name, app port
│   ├── 02-secret.yaml             # PostgreSQL username and password
│   ├── 03-database-pvc.yaml       # 1Gi ReadWriteOnce PVC for PostgreSQL persistence
│   ├── 04-database.yaml           # PostgreSQL 16 Deployment + ClusterIP Service
│   ├── 05-backend.yaml            # Backend Deployment (probes, limits, Service DNS) + ClusterIP Service
│   ├── 06-frontend.yaml           # Frontend Deployment (limits, probes) + NodePort Service (30081)
│   ├── 07-ingress.yaml            # Standard Ingress manifest (bookstore.local)
│   └── 08-hpa.yaml                # HorizontalPodAutoscaler for backend
├── monitoring/
│   ├── 00-prometheus-configmap.yaml # monitoring Namespace + Prometheus scrape ConfigMap
│   ├── 01-prometheus.yaml         # Prometheus RBAC, Deployment, ClusterIP Service
│   ├── 02-kube-state-metrics.yaml # kube-state-metrics RBAC, Deployment, ClusterIP Service
│   └── 03-grafana.yaml            # Grafana Deployment, provisioned Prometheus datasource, ClusterIP Service
├── prometheus/
│   └── prometheus.yml             # Prometheus scrape configuration
├── grafana/
│   ├── online-bookstore-dashboard.json # Exported "Online Bookstore Monitoring" dashboard
│   └── alert-rule.json            # Exported Grafana 5xx error-rate alert rule
├── screenshots/                   # Verification screenshots (Q1 & Q2)
└── docker-compose.yml             # Local Docker Compose setup
```

---

## Application & Monitoring URLs

| Component | Access Command | URL | Credentials / Notes |
|---|---|---|---|
| **Online Bookstore Frontend** | `kubectl port-forward -n bookstore svc/frontend 8080:80` | `http://localhost:8080` | Also exposed via NodePort `30081` |
| **Bookstore Books API** | via frontend Nginx proxy | `http://localhost:8080/api/books` | Proxied to `backend.bookstore.svc.cluster.local:3000` |
| **Bookstore Orders API** | via frontend Nginx proxy | `http://localhost:8080/api/orders` | `POST` demo order endpoint |
| **Backend `/metrics`** | via frontend Nginx proxy | `http://localhost:8080/metrics` | Prometheus exposition format (`prom-client`) |
| **Prometheus UI** | `kubectl port-forward -n monitoring svc/prometheus 9091:9090` | `http://localhost:9091` | Targets: `http://localhost:9091/targets` |
| **Grafana UI** | `kubectl port-forward -n monitoring svc/grafana 3001:3000` | `http://localhost:3001` | Username: `admin` / Password: `admin` |

---

## Docker Images (Docker Hub)

- **Backend Image:** `krdeepak17/bookstore-backend:1.0.0` (`krdeepak17/bookstore-backend:latest`)
  - Registry link: https://hub.docker.com/r/krdeepak17/bookstore-backend
- **Frontend Image:** `krdeepak17/bookstore-frontend:1.0.0` (`krdeepak17/bookstore-frontend:latest`)
  - Registry link: https://hub.docker.com/r/krdeepak17/bookstore-frontend

### Build & Push Commands

```bash
# Build images
docker build -t krdeepak17/bookstore-backend:1.0.0 -t krdeepak17/bookstore-backend:latest ./backend
docker build -t krdeepak17/bookstore-frontend:1.0.0 -t krdeepak17/bookstore-frontend:latest ./frontend

# Push to Docker Hub
docker push krdeepak17/bookstore-backend:1.0.0
docker push krdeepak17/bookstore-backend:latest
docker push krdeepak17/bookstore-frontend:1.0.0
docker push krdeepak17/bookstore-frontend:latest

# Load into local Kind cluster (if using Kind)
kind load docker-image krdeepak17/bookstore-backend:1.0.0 krdeepak17/bookstore-frontend:1.0.0 --name ssed-lab
```

---

## Q1 — Kubernetes Deployment & Verification

### Deploy Application

```bash
kubectl apply -f k8s/
kubectl rollout status deployment/postgres deployment/backend deployment/frontend -n bookstore --timeout=120s
```

### Key Configuration Highlights

- **Service DNS:** `bookstore-config` sets `DB_HOST: "postgres.bookstore.svc.cluster.local"` and `backend` builds `DATABASE_URL` from `bookstore-config` + `bookstore-secret`.
- **Persistence:** `postgres-pvc` requests `1Gi` (`ReadWriteOnce`, `storageClassName: standard` backed by Kind's `rancher.io/local-path` provisioner).
- **Probes & Resource Limits:** `backend` configures `/health` liveness and readiness probes along with CPU (`100m`/`300m`) and memory (`128Mi`/`256Mi`) requests/limits; `frontend` configures `/` probes and CPU (`50m`/`200m`) and memory (`64Mi`/`128Mi`) requests/limits.
- **Frontend Reverse Proxy:** `frontend/src/main.jsx` uses relative `/api/...` paths so browser requests go through Nginx (`nginx.conf`) to `http://backend:3000/api/` regardless of NodePort or `kubectl port-forward`.

### Verification Outputs

```text
$ kubectl get pods,svc,pvc -n bookstore
NAME                            READY   STATUS    RESTARTS       AGE
pod/backend-76876cd456-5c5ph    1/1     Running   1 (9m6s ago)   11m
pod/frontend-868ffc46c8-w85xx   1/1     Running   0              11m
pod/postgres-5f5886fdd9-skwrz   1/1     Running   0              9m6s

NAME               TYPE        CLUSTER-IP      EXTERNAL-IP   PORT(S)        AGE
service/backend    ClusterIP   10.96.151.211   <none>        3000/TCP       11m
service/frontend   NodePort    10.96.234.155   <none>        80:30081/TCP   11m
service/postgres   ClusterIP   10.96.36.106    <none>        5432/TCP       11m

NAME                                 STATUS   VOLUME                                     CAPACITY   ACCESS MODES   STORAGECLASS   AGE
persistentvolumeclaim/postgres-pvc   Bound    pvc-27cc5a93-3b75-4625-8ca1-a54b3ad777c9   1Gi        RWO            standard       11m
```

```bash
# Port-forward frontend and verify catalogue & demo order
kubectl port-forward -n bookstore svc/frontend 8080:80

curl -s http://localhost:8080/api/books
# [{"id":1,"title":"The Kubernetes Book","author":"Nigel Poulton","price":"29.99",...},{"id":2,"title":"Designing Data-Intensive Applications","author":"Martin Kleppmann","price":"45.00",...}]

curl -s -X POST http://localhost:8080/api/orders \
  -H 'Content-Type: application/json' \
  -d '{"bookIds":[1]}'
# {"message":"Demo order accepted","bookIds":[1],"orderId":"ORD-1797567472408"}
```

**PVC Persistence Verification:** Inserted a third book (`Site Reliability Engineering`), deleted the `postgres` Pod (`kubectl delete pod -n bookstore -l app=postgres`), waited for the new Pod to become `Running/Ready`, and verified `GET /api/books` still returned all 3 books.

---

## Q2 — Monitoring, Dashboarding & Alerting

### Deploy Monitoring Stack

```bash
kubectl apply -f monitoring/
kubectl rollout status deployment/prometheus deployment/kube-state-metrics deployment/grafana -n monitoring --timeout=180s
```

Forward Prometheus and Grafana locally:

```bash
kubectl port-forward -n monitoring svc/prometheus 9091:9090
kubectl port-forward -n monitoring svc/grafana 3001:3000
```

Import the exported dashboard (`grafana/online-bookstore-dashboard.json`) in Grafana UI or via API (`POST /api/dashboards/db`), and configure the alert rule from `grafana/alert-rule.json`.

### Prometheus Scrape Targets

`prometheus/prometheus.yml` scrapes:
1. `bookstore-backend` (`backend.bookstore.svc.cluster.local:3000/metrics`)
2. `kube-state-metrics` (`kube-state-metrics.monitoring.svc.cluster.local:8080/metrics`)
3. `kubernetes-cadvisor` (Kubelet `/metrics/cadvisor` via Kubernetes API proxy with ServiceAccount RBAC)
4. `prometheus` (`localhost:9090/metrics`)

All 4 active targets reported **`UP`** with zero scrape errors.

### PromQL Queries & Explanations

1. **HTTP Request Rate**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   - **Observed output:** `0.327` req/s (initial traffic) -> `0.775` req/s (during load).
   - **Interpretation:** Computes the per-second rate of change of the `http_requests_total` counter over a 5-minute sliding window and sums across all methods, routes, and status codes to measure total backend throughput.

2. **HTTP Requests Grouped by Status Code**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   - **Observed output:** `{status_code="200"}: 190`, `{status_code="201"}: 15`, `{status_code="500"}: 85`.
   - **Interpretation:** Aggregates cumulative request counts grouped by HTTP `status_code`, separating successful reads (`200`), created resources/orders (`201`), and server errors (`500`).

3. **Container CPU Usage in `bookstore` Namespace**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   - **Observed output:** `0.00699` -> `0.01527` CPU cores.
   - **Interpretation:** Sums the per-second CPU core consumption across all application containers (`frontend`, `backend`, `postgres`) in the `bookstore` namespace while filtering out empty container labels and pause (`POD`) containers.

### Grafana Dashboard (`Online Bookstore Monitoring`)

Exported to [`grafana/online-bookstore-dashboard.json`](./grafana/online-bookstore-dashboard.json) with panels:
1. **HTTP Request Rate Over Time** (Time series — total and per-route `req/s`)
2. **HTTP Requests Grouped by Status Code** (Bar gauge — `sum by (status_code) (http_requests_total)`)
3. **Backend CPU Usage (bookstore namespace)** (Time series — namespace total and `container="backend"`)
4. **Backend Pod Availability & Readiness** (Stat — `kube_deployment_status_replicas_available` and `kube_pod_status_ready` via `kube-state-metrics`)
5. **HTTP 5xx Error Rate (%)** (Time series with `5%` red threshold line)

### Alert Rule (`Bookstore Backend High HTTP 5xx Error Rate`)

Exported to [`grafana/alert-rule.json`](./grafana/alert-rule.json):
- **Evaluation interval:** `10s` (`bookstore-alerts` rule group)
- **Pending duration (`for`):** `2m` (fires only when breached for 2 consecutive minutes)
- **Expression `A` (5xx Error Rate %):**
  ```promql
  (
    (sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0))
    /
    clamp_min(sum(rate(http_requests_total[5m])), 0.001)
  ) * 100
  ```
- **Expression `B` (Minimum Traffic Guard):**
  ```promql
  sum(rate(http_requests_total[5m]))
  ```
- **Condition `C`:** `$A > 5 && $B > 0.05`
  - **False-Alert Prevention:** `or vector(0)` prevents `NoData` before the first `500` series exists, and requiring `$B > 0.05` (~15+ requests in 5 minutes) ensures a single stray error during near-zero/idle traffic cannot trigger a false alert.

#### Controlled Alert Demonstration

Triggered controlled HTTP 500 errors (`POST /api/books` with invalid numeric `price`) while maintaining normal `GET /api/books` traffic:
- 5xx error rate rose to **`30.7%`** (`> 5%`) with traffic `> 0.05` req/s.
- Alert transitioned `Normal` -> `Pending` (`2026-12-18T04:24:10Z`) -> **`Firing`** (`2026-12-18T04:26:10Z`) after 2 consecutive minutes.

---

## Screenshots & Evidence

### Q1 — Online Bookstore UI (Catalogue & Demo Order)
![Online Bookstore UI](./screenshots/01-bookstore-ui.png)

### Q2 — Prometheus Active Targets (`UP`)
![Prometheus Targets](./screenshots/02-prometheus-targets.png)

### Q2 — PromQL Query 1 (`http_requests_total` rate)
![PromQL Query 1](./screenshots/03-promql-query1-request-rate.png)

### Q2 — PromQL Query 2 (Grouped by `status_code`)
![PromQL Query 2](./screenshots/04-promql-query2-status-codes.png)

### Q2 — PromQL Query 3 (Container CPU usage in `bookstore`)
![PromQL Query 3](./screenshots/05-promql-query3-cpu-usage.png)

### Q2 — Grafana Dashboard (`Online Bookstore Monitoring`)
![Grafana Dashboard](./screenshots/06-grafana-dashboard.png)

### Q2 — Grafana Alert Rule (`Firing`)
![Grafana Alert Firing](./screenshots/07-grafana-alert-firing.png)

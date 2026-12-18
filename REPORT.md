# Online Bookstore — Kubernetes Deployment & Monitoring Report (Set A — AI316B)

- **Repository (Fork):** https://github.com/luckysingh7220/SSED-ESE-Set-A
- **Upstream Repository:** https://github.com/atindeRR/SSED-ESE-Set-A
- **Cluster:** Docker Desktop Kubernetes (`kind`, 1 node `desktop-control-plane`, `v1.36.1`)
- **Docker Hub Images:**
  - Backend: `luckysingh7220/bookstore-backend:1.0` (`luckysingh7220/bookstore-backend:latest`) — https://hub.docker.com/r/luckysingh7220/bookstore-backend
  - Frontend: `luckysingh7220/bookstore-frontend:1.0` (`luckysingh7220/bookstore-frontend:latest`) — https://hub.docker.com/r/luckysingh7220/bookstore-frontend

---

## Q1. Containerization and Kubernetes Deployment

### Part A — Docker Containerization
- **Backend (`backend/Dockerfile`):** Two-stage Alpine build (`node:20-alpine`), installing production dependencies (`npm install --omit=dev`), running as non-root `appuser`, exposing port `3000`, with a `/health` `HEALTHCHECK`. Receives database connection configuration through `DATABASE_URL` (and individual `DB_HOST`, `DB_PORT`, `DB_NAME`, `POSTGRES_USER`, `POSTGRES_PASSWORD` environment variables).
- **Frontend (`frontend/Dockerfile`):** Multi-stage build using `node:20-alpine` (`npm run build` with Vite) followed by `nginx:1.27-alpine` serving `/usr/share/nginx/html` and proxying `/api/`, `/health`, and `/metrics` to `http://backend:3000` via `frontend/nginx.conf`.
- **Frontend API Routing Fix (`frontend/src/main.jsx`):** Updated `API_BASE` default to relative (`''`) instead of `http://localhost:3000` so browser requests route through the Nginx reverse proxy (`/api/...`) to the Kubernetes `backend` Service, and added an inline order confirmation banner displaying the returned `orderId`.

### Part B — Kubernetes Manifests (`k8s/`)
| Manifest | Resource(s) | Purpose |
|---|---|---|
| `k8s/00-namespace.yaml` | `Namespace/bookstore` | Dedicated application namespace |
| `k8s/01-configmap.yaml` | `ConfigMap/bookstore-config` | `DB_HOST` (`postgres.bookstore.svc.cluster.local`), `DB_PORT` (`5432`), `DB_NAME` (`bookstore`), `PORT` (`3000`) |
| `k8s/02-secret.yaml` | `Secret/bookstore-secret` | `POSTGRES_USER`, `POSTGRES_PASSWORD` |
| `k8s/03-database-pvc.yaml` | `PersistentVolumeClaim/postgres-pvc` | `1Gi` `ReadWriteOnce` persistent storage (`standard` storage class) |
| `k8s/04-database.yaml` | `Deployment/postgres`, `Service/postgres` (`ClusterIP:5432`) | PostgreSQL 16 with PVC mount and `pg_isready` probes |
| `k8s/05-backend.yaml` | `Deployment/backend`, `Service/backend` (`ClusterIP:3000`) | Express API with ConfigMap/Secret env, Kubernetes DNS `DATABASE_URL`, resource requests/limits, `/health` readiness & liveness probes, Prometheus scrape annotations |
| `k8s/06-frontend.yaml` | `Deployment/frontend`, `Service/frontend` (`NodePort:30080`) | React/Nginx UI with resource requests/limits and HTTP probes |
| `k8s/07-ingress.yaml` | `Ingress/bookstore-ingress` | Standard `networking.k8s.io/v1` Ingress for `bookstore.local` |
| `k8s/08-hpa.yaml` | `HorizontalPodAutoscaler/backend-hpa` | CPU-based autoscaling (1–3 replicas at 75% target utilization) |

### Verification Evidence (Q1)
```text
NAME                            READY   STATUS    RESTARTS   AGE
pod/backend-747cc78664-b572n    1/1     Running   0          30m
pod/frontend-689f6f6b65-z8sq8   1/1     Running   0          30m
pod/postgres-7f6fff65d5-vwdzs   1/1     Running   0          30m

NAME               TYPE        CLUSTER-IP      EXTERNAL-IP   PORT(S)        AGE
service/backend    ClusterIP   10.96.239.176   <none>        3000/TCP       30m
service/frontend   NodePort    10.96.94.154    <none>        80:30080/TCP   30m
service/postgres   ClusterIP   10.96.215.178   <none>        5432/TCP       30m

NAME                                 STATUS   VOLUME                                     CAPACITY   ACCESS MODES   STORAGECLASS
persistentvolumeclaim/postgres-pvc   Bound    pvc-181d86ff-0ad7-4fff-96ee-85a41cd183ba   1Gi        RWO            standard
```

- **Catalogue Check (`GET /api/books`):** Returned seeded books (`The Kubernetes Book`, `Designing Data-Intensive Applications`).
- **Demo Order Check (`POST /api/orders`):** Returned `201 Created` (`{"message":"Demo order accepted","bookIds":[1],"orderId":"ORD-1797571106438"}`).

![Online Bookstore UI and Demo Order](screenshots/01-bookstore-frontend-order.png)

---

## Q2. Monitoring, Dashboarding, and Alerting

### Part A — Application Metrics & Prometheus
- **Backend Metrics (`/metrics`):** Instrumented with `prom-client` (`client.collectDefaultMetrics()` and `http_requests_total` counter labeled with `method`, `route`, `status_code`), plus a controlled `/api/error-test` endpoint returning HTTP `500` for alert testing.

![Backend Metrics HTTP Requests](screenshots/03-backend-metrics-http.png)

- **Prometheus Configuration (`prometheus/prometheus.yml` & `k8s/monitoring/02-prometheus.yaml`):**
  - Scrapes `bookstore-backend` (`backend.bookstore.svc.cluster.local:3000/metrics`), `kube-state-metrics` (`kube-state-metrics.monitoring.svc.cluster.local:8080`), `kubernetes-cadvisor` (via Kubernetes API node proxy), and `prometheus`.
  - All 4 targets verified **UP**:

![Prometheus Targets](screenshots/04-prometheus-targets-1.png)

#### PromQL Queries & Explanations

1. **HTTP Request Rate:**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   Calculates the total per-second rate of HTTP requests handled by the backend averaged over a 5-minute window across all methods, routes, and status codes.

   ![PromQL Query 1](screenshots/06-promql-query1-request-rate.png)

2. **HTTP Requests Grouped by Status Code:**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   Aggregates total cumulative HTTP requests grouped by `status_code` (`200`, `201`, `404`, `500`), enabling immediate visibility into successful vs. failed responses.

   ![PromQL Query 2](screenshots/07-promql-query2-status-codes.png)

3. **CPU Usage for Containers in the `bookstore` Namespace:**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   Computes total CPU cores consumed per second by all application containers (`postgres`, `backend`, `frontend`) in the `bookstore` namespace, excluding pause (`POD`) and empty aggregate cgroup entries.

   ![PromQL Query 3](screenshots/08-promql-query3-cpu-usage.png)

---

### Part B — Grafana Dashboard (`Online Bookstore Monitoring`)
- **Dashboard Export:** [`grafana/bookstore-dashboard.json`](grafana/bookstore-dashboard.json)
- **Provisioned Panels:**
  1. **HTTP Request Rate Over Time** (`sum(rate(http_requests_total[5m]))`) — Time series (`req/s`)
  2. **HTTP Requests Grouped by Status Code** (`sum by (status_code) (http_requests_total)`) — Time series
  3. **Backend & Bookstore Namespace CPU Usage** (`sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))`) — Time series (`cores`)
  4. **Backend Pod Availability / Readiness** (`sum(kube_pod_status_ready{namespace="bookstore", pod=~"backend.*", condition="true"})`) — Stat (`READY` / `NOT READY`)

![Grafana Dashboard](screenshots/09-grafana-dashboard.png)

---

### Part C — Grafana Alerting (`High HTTP 5xx Error Rate`)
- **Alert Rule Export:** [`grafana/alert-rule.json`](grafana/alert-rule.json)
- **Rule Name:** `High HTTP 5xx Error Rate` (Folder: `Bookstore Alerts`, Group: `bookstore-http-alerts`)
- **Evaluation Interval & Duration:** Evaluates every `30s`, fires after `for: 2m` (2 consecutive minutes).
- **Queries & False-Alert Prevention (Minimum Traffic Condition):**
  - **Query A (5xx Error Percentage):**
    ```promql
    ((sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100
    ```
  - **Query B (Total Request Rate):**
    ```promql
    sum(rate(http_requests_total[5m]))
    ```
  - **Condition C (Math Expression):**
    ```text
    $A > 5 && $B >= 0.05
    ```
  - **Avoiding False Alerts:** Using `or vector(0)` prevents missing-series errors when no 5xx responses have occurred, `clamp_min(..., 0.001)` prevents division by zero, `noDataState: "OK"` treats idle periods as healthy, and `$B >= 0.05` enforces a minimum traffic threshold (at least 0.05 req/s) so a single stray 500 error during near-zero traffic does not trigger a false alert.
- **Controlled Demonstration:** Triggered periodic `GET /api/error-test` requests alongside `GET /api/books`. Query A rose to `38.22%` with Query B at `0.551 req/s`, transitioning the alert from `Normal` → `Pending` → **`Firing`**.

![Grafana Alert List Firing](screenshots/10-grafana-alert-list-firing.png)
![Grafana Alert Rule Evaluation Firing](screenshots/12-grafana-alert-rule-eval-firing.png)

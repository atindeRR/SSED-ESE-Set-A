# SSED (AI310B / AI316B) End Semester Examination — Submission Report (Set A)

**Task:** Deployment and Monitoring of an Online Bookstore in Kubernetes  
**Student Name:** Ganesh Gupta  
**University Roll Number:** 2400291520109  
**Forked GitHub Repository:** https://github.com/ganeshg17m/SSED-ESE-Set-A  
**Pull Request URL:** _[Paste your GitHub Pull Request URL here after creating the PR]_  

---

## Application & Monitoring URLs

| Component | Access URL | Kubernetes Service / Port |
|---|---|---|
| Online Bookstore Frontend | http://localhost:8080 | `bookstore/frontend` (`NodePort 80:30080`, Ingress `bookstore.local`) |
| Backend REST API & Health | http://localhost:8080/api/books · http://localhost:8080/health | `bookstore/backend` (`ClusterIP 3000`) |
| Backend Prometheus Metrics | http://localhost:8080/metrics | `bookstore/backend` (`ClusterIP 3000`) |
| Prometheus UI | http://localhost:9090 | `monitoring/prometheus` (`NodePort 9090:30090`) |
| Grafana UI (`admin` / `admin`) | http://localhost:3000 | `monitoring/grafana` (`NodePort 3000:30300`) |

---

# Question 1: Containerization and Kubernetes Deployment (50 Marks)

## Part A — Docker Containerization

1. **Backend Dockerfile (`backend/Dockerfile`):**
   - Uses `node:20-alpine` for a lightweight image.
   - Installs production dependencies (`npm install --omit=dev && npm cache clean --force`), copies `src/`, and runs as the non-root `node` user on port `3000`.
   - Receives its PostgreSQL connection string via `DATABASE_URL` environment variable (composed in Kubernetes from ConfigMap + Secret).

2. **Frontend Dockerfile (`frontend/Dockerfile`):**
   - Uses a **multi-stage build**:
     - **Stage 1 (`builder`):** `node:20-alpine` builds the React + Vite bundle (`npm run build`).
     - **Stage 2 (`runner`):** `nginx:1.27-alpine` serves the compiled static assets from `/usr/share/nginx/html` and proxies `/api/`, `/health`, and `/metrics` to `http://backend:3000` via `frontend/nginx.conf`.

3. **Docker Images Built & Pushed to Docker Hub:**
   - `ganesh17m/bookstore-backend:1.0` (`https://hub.docker.com/r/ganesh17m/bookstore-backend`)
   - `ganesh17m/bookstore-frontend:1.0` (`https://hub.docker.com/r/ganesh17m/bookstore-frontend`)

```text
IMAGE                                 ID             DISK USAGE   CONTENT SIZE
ganesh17m/bookstore-backend:1.0       e1eeb7adb910        219MB         52.5MB
ganesh17m/bookstore-backend:latest    e1eeb7adb910        219MB         52.5MB
ganesh17m/bookstore-frontend:1.0      ea98e03a56b7       73.8MB           21MB
ganesh17m/bookstore-frontend:latest   ea98e03a56b7       73.8MB           21MB
```

### Screenshot 1A — Docker Hub Repositories (To Be Added by Student)
> **[ADD SCREENSHOT HERE: `screenshots/08-dockerhub-repos.png`]**  
> **Where to capture:** Open `https://hub.docker.com/u/ganesh17m` (signed into Docker Hub) and capture a screenshot showing both `bookstore-backend` and `bookstore-frontend` repositories with the `1.0` / `latest` tags.

---

## Part B — Kubernetes Deployment

All manifests in `k8s/` were applied to the cluster (`kubectl apply -f k8s/`):

| Manifest File | Resource(s) | Purpose |
|---|---|---|
| `k8s/00-namespace.yaml` | Namespace `bookstore` | Isolates all Online Bookstore resources |
| `k8s/01-configmap.yaml` | ConfigMap `bookstore-config` | Stores `DB_HOST=postgres.bookstore.svc.cluster.local`, `DB_PORT=5432`, `POSTGRES_DB=bookstore`, `PORT=3000` |
| `k8s/02-secret.yaml` | Secret `bookstore-secret` | Stores `POSTGRES_USER` and `POSTGRES_PASSWORD` |
| `k8s/03-database-pvc.yaml` | PVC `postgres-pvc` | `1Gi` `ReadWriteOnce` persistent storage for PostgreSQL |
| `k8s/04-database.yaml` | Deployment + ClusterIP Service `postgres` | PostgreSQL `16-alpine` with `pg_isready` liveness/readiness probes and PVC mount |
| `k8s/05-backend.yaml` | Deployment + ClusterIP Service `backend` | Node.js API with CPU/memory requests & limits, `/health` liveness & readiness probes, and `prometheus.io/*` annotations |
| `k8s/06-frontend.yaml` | Deployment + NodePort Service `frontend` | Nginx + React frontend exposed on `80:30080` with `/nginx-health` probes and resource limits |
| `k8s/07-ingress.yaml` | Ingress `bookstore-ingress` | Routes `/` to `frontend:80` and `/api` to `backend:3000` |
| `k8s/08-hpa.yaml` | HorizontalPodAutoscaler `backend-hpa` | Auto-scales `backend` between 1 and 3 replicas at 70% CPU utilization |

### Kubernetes Verification Output (`kubectl get pods,svc,pvc,ingress -n bookstore`)

```text
NAME                            READY   STATUS    RESTARTS      AGE
pod/backend-6bddbf649b-bkl7h    1/1     Running   4 (32m ago)   34m
pod/frontend-7dbddc8846-8568r   1/1     Running   0             34m
pod/postgres-56ff78ff74-xnqbh   1/1     Running   0             34m

NAME               TYPE        CLUSTER-IP     EXTERNAL-IP   PORT(S)        AGE
service/backend    ClusterIP   10.96.39.100   <none>        3000/TCP       34m
service/frontend   NodePort    10.96.111.66   <none>        80:30080/TCP   34m
service/postgres   ClusterIP   10.96.13.53    <none>        5432/TCP       34m

NAME                                 STATUS   VOLUME                                     CAPACITY   ACCESS MODES   STORAGECLASS   AGE
persistentvolumeclaim/postgres-pvc   Bound    pvc-550f40f3-57ed-424f-a536-b843f6881270   1Gi        RWO            standard       34m

NAME                                          CLASS   HOSTS             ADDRESS   PORTS   AGE
ingress.networking.k8s.io/bookstore-ingress   nginx   bookstore.local             80      34m
```

### Application & API Connectivity Verification

- **Catalogue Endpoint (`GET http://localhost:8080/api/books`):**
  ```json
  [
    {"id":1,"title":"The Kubernetes Book","author":"Nigel Poulton","price":"29.99","created_at":"2026-12-18T04:45:38.656Z"},
    {"id":2,"title":"Designing Data-Intensive Applications","author":"Martin Kleppmann","price":"45.00","created_at":"2026-12-18T04:45:38.656Z"}
  ]
  ```
- **Demo Order Endpoint (`POST http://localhost:8080/api/orders`):**
  ```json
  {"message":"Demo order accepted","bookIds":[1],"orderId":"ORD-1797571056013"}
  ```

### Screenshot 1B — Online Bookstore Application UI
![Online Bookstore Frontend](screenshots/01-bookstore-app.png)

### Screenshot 1C — Demo Order Confirmation Popup (Optional / To Be Added by Student)
> **[ADD SCREENSHOT HERE: `screenshots/09-demo-order-popup.png`]**  
> **Where to capture:** Open `http://localhost:8080` in your browser, click **Place demo order** on any book, and take a screenshot showing the browser popup `"Demo order accepted (ORD-...)"`.

---

# Question 2: Monitoring, Dashboarding and Alerting (50 Marks)

## Part A — Application Metrics and Prometheus

1. **Backend `/metrics` Instrumentation:**
   - `backend/src/server.js` uses `prom-client` (`collectDefaultMetrics()` + `http_requests_total` Counter with labels `method`, `route`, `status_code`).
   - Sample output from `http://localhost:8080/metrics`:
     ```text
     # HELP process_cpu_seconds_total Total user and system CPU time spent in seconds.
     # TYPE process_cpu_seconds_total counter
     process_cpu_seconds_total 2.91479
     # HELP http_requests_total Total HTTP requests
     # TYPE http_requests_total counter
     http_requests_total{method="GET",route="/health",status_code="200"} 92
     http_requests_total{method="GET",route="/metrics",status_code="200"} 20
     http_requests_total{method="GET",route="/api/books",status_code="200"} 1
     http_requests_total{method="POST",route="/api/orders",status_code="201"} 1
     ```

2. **Monitoring Stack Deployment (`k8s/monitoring/`):**
   ```text
   NAME                                      READY   STATUS    RESTARTS   AGE
   pod/grafana-5db4c4b58b-4vzhh              1/1     Running   0          34m
   pod/kube-state-metrics-6b7d4dc99f-6v9fs   1/1     Running   0          34m
   pod/prometheus-7987cd7b64-btlkt           1/1     Running   0          33m

   NAME                         TYPE        CLUSTER-IP      EXTERNAL-IP   PORT(S)          AGE
   service/grafana              NodePort    10.96.65.10     <none>        3000:30300/TCP   34m
   service/kube-state-metrics   ClusterIP   10.96.214.251   <none>        8080/TCP         34m
   service/prometheus           NodePort    10.96.192.140   <none>        9090:30090/TCP   34m
   ```

3. **Prometheus Scrape Targets (`http://localhost:9090/targets`):**
   Configured via `prometheus/prometheus.yml` and `k8s/monitoring/02-prometheus-config.yaml`. All 4 scrape targets are `UP`:
   - `bookstore-backend` (`http://backend.bookstore.svc.cluster.local:3000/metrics`)
   - `kube-state-metrics` (`http://kube-state-metrics.monitoring.svc.cluster.local:8080/metrics`)
   - `kubernetes-cadvisor` (`https://kubernetes.default.svc:443/api/v1/nodes/desktop-control-plane/proxy/metrics/cadvisor`)
   - `prometheus` (`http://localhost:9090/metrics`)

![Prometheus Targets UP](screenshots/02-prometheus-targets.png)

4. **PromQL Queries and Explanations:**

   - **Query 1 — HTTP Request Rate:**
     ```promql
     sum(rate(http_requests_total[5m]))
     ```
     **Explanation:** Computes the per-second rate of incoming HTTP requests across all routes and status codes averaged over a 5-minute window (observed: `0.6386 req/s`).
     ![PromQL Query 1 — HTTP Request Rate](screenshots/03-promql-query1-request-rate.png)

   - **Query 2 — HTTP Requests Grouped by Status Code:**
     ```promql
     sum by (status_code) (http_requests_total)
     ```
     **Explanation:** Aggregates cumulative HTTP request counts grouped by HTTP `status_code` (`200` = `248`, `201` = `2`, `500` = `122`) to track healthy vs. failing responses.
     ![PromQL Query 2 — HTTP Requests by Status Code](screenshots/04-promql-query2-status-codes.png)

   - **Query 3 — CPU Usage for Containers in the `bookstore` Namespace:**
     ```promql
     sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
     ```
     **Explanation:** Measures total CPU cores consumed by application containers in the `bookstore` namespace (excluding the Kubernetes pause `POD` container) over 5 minutes (observed: `0.0223 cores`).
     ![PromQL Query 3 — Container CPU Usage](screenshots/05-promql-query3-cpu-usage.png)

---

## Part B — Grafana Dashboard (*Online Bookstore Monitoring*)

- **Datasource:** `Prometheus` (`http://prometheus.monitoring.svc.cluster.local:9090`, default)
- **Exported Dashboard JSON:** `grafana/dashboards/online-bookstore-monitoring.json`
- **Panels:**
  1. **HTTP Request Rate Over Time** (`sum(rate(http_requests_total[5m]))` — Time series)
  2. **HTTP Requests Grouped by Status Code** (`sum by (status_code) (http_requests_total)` — Time series)
  3. **Backend CPU Usage** (`sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))` & `rate(process_cpu_seconds_total{job="bookstore-backend"}[5m])` — Time series)
  4. **Backend Pod Availability / Readiness** (`sum(kube_pod_status_ready{namespace="bookstore", pod=~"backend.*", condition="true"})` — Stat)

![Grafana Dashboard — Online Bookstore Monitoring](screenshots/06-grafana-dashboard.png)

---

## Part C & D — Alerting Configuration and Verification

- **Rule Name:** `High HTTP 5xx Error Rate (>5%)` (Group: `BookstoreAlerts`, Folder: `Bookstore`)
- **Configuration File:** `grafana/alerting/bookstore-5xx-alert.yaml`
- **Evaluation Interval / Pending Period:** Evaluated every `30s`, fires when condition persists for `2m` (`for: 2m`).
- **Expressions & False-Alert Prevention:**
  - **Query A (5xx Error Percentage):**
    ```promql
    (sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0))
    /
    clamp_min(sum(rate(http_requests_total[5m])), 0.001) * 100
    ```
  - **Query B (Minimum-Traffic Guard):**
    ```promql
    sum(rate(http_requests_total[5m])) or vector(0)
    ```
  - **Condition C (`classic_conditions`):** Triggers only when `Query A > 5` **AND** `Query B > 0.05` req/s. Using `or vector(0)` + `noDataState: OK` and the `> 0.05 req/s` traffic floor prevents false alerts during idle periods or when zero 5xx errors exist.
- **Controlled Alert Demonstration:**
  Triggered controlled HTTP `500` responses via `GET http://localhost:8080/api/simulate-error` every 2 seconds for ~3 minutes. Grafana evaluated the rule from `Normal` → `Pending` (at `10:23:00`) → **`Firing`** (after `2m` at `activeAt: 2026-12-18T04:55:00Z`).

![Grafana Alert Rule — Firing State](screenshots/07-grafana-alert-firing.png)

---

## Submission Evidence — GitHub Pull Request (To Be Added by Student)

### Screenshot 3 — GitHub Pull Request (To Be Added by Student)
> **[ADD SCREENSHOT HERE: `screenshots/10-github-pr.png`]**  
> **Where to capture:** After opening your Pull Request from `ganeshg17m/SSED-ESE-Set-A` (`main`) to `atindeRR/SSED-ESE-Set-A` (`main`), take a screenshot of the created Pull Request page showing the PR URL, title, and description.

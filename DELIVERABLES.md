# Q1 Deliverables — Containerization and Kubernetes Deployment of the Online Bookstore

## 1. Dockerfiles
- **Backend Dockerfile:** [backend/Dockerfile](backend/Dockerfile) (multi-stage `node:22-alpine` build, production dependencies only, non-root `node` user, `/health` `HEALTHCHECK`)
  - Ignore file: [backend/.dockerignore](backend/.dockerignore)
- **Frontend Dockerfile:** [frontend/Dockerfile](frontend/Dockerfile) (multi-stage build: `node:22-alpine` Vite build → `nginx:1.27-alpine` runtime serving static assets and proxying `/api/`, `/health`, and `/metrics` via [frontend/nginx.conf](frontend/nginx.conf))
  - Ignore file: [frontend/.dockerignore](frontend/.dockerignore)
- **Local Compose (optional verification):** [docker-compose.yml](docker-compose.yml)

### Application Code Adjustments
- [frontend/src/main.jsx](frontend/src/main.jsx): Updated `API_BASE` to `import.meta.env.VITE_API_URL ?? ''` so production containers route `/api/*` requests through Nginx rather than hardcoding `http://localhost:3000`, and added error handling in `order()`.
- [frontend/vite.config.js](frontend/vite.config.js): Added local Vite dev proxy for `/api`, `/health`, and `/metrics`.
- [frontend/nginx.conf](frontend/nginx.conf): Added `/health` reverse proxy rule to `http://backend:3000/health`.
- [backend/src/server.js](backend/src/server.js): Kept `DATABASE_URL` primary configuration with fallback construction from `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_HOST`, `POSTGRES_PORT`, and `POSTGRES_DB`.

---

## 2. Docker Image Names and Registry Links
- **Backend Image:**
  - Image: `vsnvi/bookstore-backend:1.0.0` (also tagged `vsnvi/bookstore-backend:latest`)
  - Digest: `sha256:f156c394e7ef7f572ab7a3b1c72397a8ff178075ffc720a4bd4701e8bc7e14b7`
  - Size: `265MB`
  - Docker Hub: https://hub.docker.com/r/vsnvi/bookstore-backend
- **Frontend Image:**
  - Image: `vsnvi/bookstore-frontend:1.0.0` (also tagged `vsnvi/bookstore-frontend:latest`)
  - Digest: `sha256:f2fb07e3139204111d3633033097c21046d7031aa6ac84bf338e0f3dde4d0121`
  - Size: `73.8MB`
  - Docker Hub: https://hub.docker.com/r/vsnvi/bookstore-frontend

### Image Build & Tag Verification (`docker images`)
```text
REPOSITORY                     TAG       IMAGE ID       SIZE
vsnvi/bookstore-frontend       1.0.0     f2fb07e31392   73.8MB
vsnvi/bookstore-frontend       latest    f2fb07e31392   73.8MB
vsnvi/bookstore-backend        1.0.0     f156c394e7ef   265MB
vsnvi/bookstore-backend        latest    f156c394e7ef   265MB
```

---

## 3. Kubernetes Manifests (`k8s/`)
All resources are deployed into the `bookstore` namespace:

| Resource | File | Purpose |
|---|---|---|
| Namespace | [k8s/00-namespace.yaml](k8s/00-namespace.yaml) | Creates the `bookstore` namespace |
| ConfigMap | [k8s/01-configmap.yaml](k8s/01-configmap.yaml) | Stores `POSTGRES_HOST` (`postgres.bookstore.svc.cluster.local`), `POSTGRES_PORT` (`5432`), `POSTGRES_DB` (`bookstore`), `PORT` (`3000`) |
| Secret | [k8s/02-secret.yaml](k8s/02-secret.yaml) | Stores `POSTGRES_USER` and `POSTGRES_PASSWORD` |
| PersistentVolumeClaim | [k8s/03-database-pvc.yaml](k8s/03-database-pvc.yaml) | `postgres-pvc` (`1Gi`, `ReadWriteOnce`) for PostgreSQL persistence |
| Database Deployment & Service | [k8s/04-database.yaml](k8s/04-database.yaml) | `postgres:16-alpine` Deployment mounted to `postgres-pvc` + `ClusterIP` Service `postgres:5432` |
| Backend Deployment & Service | [k8s/05-backend.yaml](k8s/05-backend.yaml) | `vsnvi/bookstore-backend:1.0.0` Deployment (requests/limits, `/health` liveness & readiness probes, Service DNS `DATABASE_URL`) + `ClusterIP` Service `backend:3000` |
| Frontend Deployment & Service | [k8s/06-frontend.yaml](k8s/06-frontend.yaml) | `vsnvi/bookstore-frontend:1.0.0` Deployment (requests/limits, `/` probes) + `NodePort` Service `frontend` (`80:30080`) |
| Ingress | [k8s/07-ingress.yaml](k8s/07-ingress.yaml) | `bookstore-ingress` (`nginx` class routing `/`, `/api`, `/health`, `/metrics`) |
| HPA (optional) | [k8s/08-hpa.yaml](k8s/08-hpa.yaml) | `backend-hpa` (`1`–`3` replicas at `80%` CPU utilization) |

---

## 4. Deployment Verification Output (`kind-bookstore` cluster)

Command run:
```powershell
kubectl get pods,svc,pvc,ingress -n bookstore
```

Output:
```text
NAME                            READY   STATUS    RESTARTS        AGE
pod/backend-769d8b748f-5qnqb    1/1     Running   5 (5m36s ago)   7m13s
pod/frontend-5598756f57-pfbhm   1/1     Running   0               7m13s
pod/postgres-58886669d9-jhgth   1/1     Running   0               7m13s

NAME               TYPE        CLUSTER-IP     EXTERNAL-IP   PORT(S)        AGE
service/backend    ClusterIP   10.96.136.43   <none>        3000/TCP       7m13s
service/frontend   NodePort    10.96.29.20    <none>        80:30080/TCP   7m13s
service/postgres   ClusterIP   10.96.62.182   <none>        5432/TCP       7m13s

NAME                                 STATUS   VOLUME                                     CAPACITY   ACCESS MODES   STORAGECLASS   VOLUMEATTRIBUTESCLASS   AGE
persistentvolumeclaim/postgres-pvc   Bound    pvc-97d8d44b-dbec-4ce0-8bc2-2d13c228cc66   1Gi        RWO            standard       <unset>                 7m13s

NAME                                          CLASS   HOSTS   ADDRESS   PORTS   AGE
ingress.networking.k8s.io/bookstore-ingress   nginx   *                 80      7m14s
```

---

## 5. Application URL & Endpoint Test Evidence

- **Application URL (NodePort):** `http://localhost:30080`

### Health Check (`GET /health`)
```json
{"status":"ok"}
```

### Book Catalogue (`GET /api/books`)
```json
{
  "value": [
    {
      "id": 1,
      "title": "The Kubernetes Book",
      "author": "Nigel Poulton",
      "price": "29.99",
      "created_at": "2026-12-18T04:26:44.062Z"
    },
    {
      "id": 2,
      "title": "Designing Data-Intensive Applications",
      "author": "Martin Kleppmann",
      "price": "45.00",
      "created_at": "2026-12-18T04:26:44.062Z"
    }
  ],
  "Count": 2
}
```

### Place Demo Order (`POST /api/orders` with `{"bookIds":[1]}`)
```json
{"message":"Demo order accepted","bookIds":[1],"orderId":"ORD-1797568030039"}
```

### Prometheus Metrics (`GET /metrics` sample)
```text
# HELP process_cpu_user_seconds_total Total user CPU time spent in seconds.
# TYPE process_cpu_user_seconds_total counter
process_cpu_user_seconds_total 0.399019

# HELP process_cpu_system_seconds_total Total system CPU time spent in seconds.
# TYPE process_cpu_system_seconds_total counter
process_cpu_system_seconds_total 0.111351
```

### Online Bookstore UI Screenshots
![Online Bookstore Frontend UI](screenshots/01-bookstore-app.png)

![Online Bookstore Demo Order Confirmation](screenshots/06-bookstore-order.png)
# Q2 Deliverables — Monitoring, Dashboarding and Alerting for the Online Bookstore

## 1. Backend Metrics Endpoint Evidence
- Instrumented in [backend/src/server.js](backend/src/server.js) using `prom-client`:
  - `client.collectDefaultMetrics()` for Node.js process CPU, memory, and event-loop metrics.
  - `http_requests_total` Counter with labels `method`, `route`, `status_code`.
- Sample output from `GET http://localhost:30080/metrics`:
```text
# HELP process_cpu_user_seconds_total Total user CPU time spent in seconds.
# TYPE process_cpu_user_seconds_total counter
process_cpu_user_seconds_total 0.399019

# HELP process_cpu_system_seconds_total Total system CPU time spent in seconds.
# TYPE process_cpu_system_seconds_total counter
process_cpu_system_seconds_total 0.111351
```

---

## 2. Prometheus Scrape Configuration & Target Status
- **Scrape configuration:** [prometheus/prometheus.yml](prometheus/prometheus.yml)
- **Monitoring manifests (`monitoring` namespace):**
  - [k8s/monitoring/00-monitoring-namespace.yaml](k8s/monitoring/00-monitoring-namespace.yaml)
  - [k8s/monitoring/01-prometheus-rbac.yaml](k8s/monitoring/01-prometheus-rbac.yaml)
  - [k8s/monitoring/02-prometheus.yaml](k8s/monitoring/02-prometheus.yaml)
  - [k8s/monitoring/03-kube-state-metrics.yaml](k8s/monitoring/03-kube-state-metrics.yaml)
  - [k8s/monitoring/04-grafana.yaml](k8s/monitoring/04-grafana.yaml)

### Monitoring Cluster Status (`kubectl get pods,svc -n monitoring -o wide`)
```text
NAME                                      READY   STATUS    RESTARTS   AGE   IP            NODE                      NOMINATED NODE   READINESS GATES
pod/grafana-c65c8b95-f9vnm                1/1     Running   0          43m   10.244.0.11   bookstore-control-plane   <none>           <none>
pod/kube-state-metrics-76779579f5-6hjg2   1/1     Running   0          43m   10.244.0.10   bookstore-control-plane   <none>           <none>
pod/prometheus-85b446d69c-ckxwg           1/1     Running   0          43m   10.244.0.9    bookstore-control-plane   <none>           <none>

NAME                         TYPE        CLUSTER-IP      EXTERNAL-IP   PORT(S)    AGE   SELECTOR
service/grafana              ClusterIP   10.96.125.3     <none>        3000/TCP   43m   app=grafana
service/kube-state-metrics   ClusterIP   10.96.147.164   <none>        8080/TCP   43m   app=kube-state-metrics
service/prometheus           ClusterIP   10.96.88.34     <none>        9090/TCP   43m   app=prometheus
```

### Verified Active Targets (`/api/v1/targets`)
```text
bookstore-backend   | http://backend.bookstore.svc.cluster.local:3000/metrics                                  | up
kube-state-metrics  | http://kube-state-metrics.monitoring.svc.cluster.local:8080/metrics                          | up
kubernetes-cadvisor | https://kubernetes.default.svc:443/api/v1/nodes/bookstore-control-plane/proxy/metrics/cadvisor | up
prometheus          | http://localhost:9090/metrics                                                              | up
```

![Prometheus Targets UP](screenshots/02-prometheus-targets.png)

---

## 3. Three PromQL Queries & Interpretation

1. **HTTP request rate**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   - **Observed Output:** `0.2295195337114052` req/s
   ```json
   {"status":"success","data":{"resultType":"vector","result":[{"metric":{},"value":[1797568655.405,"0.2295195337114052"]}]}}
   ```
   - **Interpretation:** Measures the total per-second HTTP request rate handled by the `bookstore` backend over a 5-minute rolling window (including `/health` Kubernetes probes and API traffic).

   ![PromQL Query 1 - HTTP Request Rate](screenshots/07-promql-query1-http-rate.png)

2. **HTTP requests grouped by status code**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   - **Observed Output:** `status_code="200"` → `227`, `status_code="201"` → `6`
   ```json
   {"status":"success","data":{"resultType":"vector","result":[{"metric":{"status_code":"200"},"value":[1797568655.431,"227"]},{"metric":{"status_code":"201"},"value":[1797568655.431,"6"]}]}}
   ```
   - **Interpretation:** Displays cumulative request counts segmented by HTTP response code (`200` for `GET` endpoints `/health`, `/api/books`, `/metrics`; `201` for `POST /api/orders`).

   ![PromQL Query 2 - Status Codes](screenshots/08-promql-query2-status-code.png)

3. **CPU usage for containers in the `bookstore` namespace**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   - **Observed Output:** `0.009790328783068784` cores (~9.8m CPU)
   ```json
   {"status":"success","data":{"resultType":"vector","result":[{"metric":{},"value":[1797568655.442,"0.009790328783068784"]}]}}
   ```
   - **Interpretation:** Computes aggregate CPU core utilization across application containers (`backend`, `frontend`, `postgres`) in the `bookstore` namespace while filtering out cgroup root (`container=""`) and pause (`POD`) containers.

   ![PromQL Query 3 - Container CPU Usage](screenshots/09-promql-query3-container-cpu.png)

### Combined Prometheus Queries View
![Prometheus PromQL Queries Output](screenshots/03-prometheus-queries.png)

---

## 4. Grafana Dashboard (`Online Bookstore Monitoring`)
- **Exported Dashboard JSON:** [grafana/bookstore-dashboard.json](grafana/bookstore-dashboard.json)
- **Data Source Health:** `Prometheus` (`http://prometheus.monitoring.svc.cluster.local:9090`) → `OK` (`Successfully queried the Prometheus API.`)

### Dashboard Panels & Live Query Results (via Grafana Proxy)
| # | Panel Title | PromQL Query | Visualization | Verified Live Result |
|---|---|---|---|---|
| 1 | **HTTP Request Rate Over Time** | `sum(rate(http_requests_total[5m]))` | Time series (`reqps`) | `0.4346 req/s` |
| 2 | **HTTP Requests Grouped by Status Code** | `sum by (status_code) (http_requests_total)` | Time series (table legend) | `200`: `332`, `201`: `6` |
| 3 | **Backend CPU Usage** | `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container="backend"}[5m]))` (+ namespace query) | Time series (`cores`) | `0.0099 cores` |
| 4 | **Backend Pod Availability and Readiness** | `sum(kube_pod_status_ready{namespace="bookstore", condition="true", pod=~"backend-.*"})` & `kube_deployment_status_replicas_available{namespace="bookstore", deployment="backend"}` | Stat | `1` ready pod, `1` available replica |

![Grafana Online Bookstore Monitoring Dashboard](screenshots/04-grafana-dashboard.png)

---

## 5. Grafana Alert Rule & Controlled Firing Demonstration
- **Rule Export JSON:** [grafana/alert-rule.json](grafana/alert-rule.json)
- **Rule Name:** `High HTTP 5xx Error Rate (>5% for 2m)` (`UID: ag7m3s2fkw4qoc`)
- **Folder / Group:** `Bookstore Alerts` / `bookstore-alerts-group`
- **Evaluation Interval / Pending Period:** Evaluated every `30s`, fires after `for: 2m` (2 consecutive minutes)

### Expressions & False-Alert Prevention
- **Query `A` (HTTP 5xx Error Rate %):**
  ```promql
  ((sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100
  ```
- **Query `B` (Total Request Rate):**
  ```promql
  sum(rate(http_requests_total[5m])) or vector(0)
  ```
- **Condition `C` (Math Expression):**
  ```text
  $A > 5 && $B > 0.05
  ```
- **How idle false alerts are avoided:**
  1. `or vector(0)` prevents `NoData` when no `5xx` responses exist yet.
  2. `clamp_min(..., 0.001)` prevents division by zero during zero traffic.
  3. `$B > 0.05` enforces a minimum traffic threshold (> 0.05 req/s, i.e., > 3 req/min), so isolated 5xx errors or zero-traffic windows do not trigger false alerts.

### Controlled Test Execution & Transition Evidence
1. **Initial state:** `Normal` (`inactive`, `0%` 5xx error rate).
2. **Controlled 5xx generation:** Sent invalid `POST /api/books` payloads (`price: "bad"` causing PostgreSQL numeric cast failure → HTTP `500` in `backend/src/server.js`), raising the 5xx rate to **`24.51%`**.
3. **Pending state observed (`2026-12-18T04:46:00Z`):** `state: "Pending"`, `duration: 120`:
   ```json
   {"state":"pending","name":"High HTTP 5xx Error Rate (>5% for 2m)","duration":120,"alerts":[{"state":"Pending","activeAt":"2026-12-18T04:46:00Z","value":"1e+00"}],"totals":{"pending":1}}
   ```
4. **Firing state observed after 2 minutes (`2026-12-18T04:48:00Z`):**
   - `state: "firing"` (`totals: {"alerting": 1}`)
   - Evaluated values: `A = 23.41%` (`> 5%`), `B = 0.524 req/s` (`> 0.05`), `C = 1`
   - Alertmanager active alert output (`/api/alertmanager/grafana/api/v2/alerts`):
   ```json
   {"annotations":{"__value_string__":"[ var='A' labels={} value=23.41061697702338 ], [ var='B' labels={} value=0.5239802792731617 ], [ var='C' labels={} value=1 ]","summary":"Bookstore backend HTTP 5xx error rate exceeded 5% for 2 consecutive minutes"},"startsAt":"2026-12-18T04:48:00.000Z","status":{"state":"active"},"labels":{"alertname":"High HTTP 5xx Error Rate (>5% for 2m)","grafana_folder":"Bookstore Alerts","service":"bookstore-backend","severity":"critical"}}
   ```

![Grafana Alert Rule Status](screenshots/05-grafana-alert-rule.png)

![Grafana Alert Rule Detail View](screenshots/10-grafana-alert-rule-detail.png)

---

## 7. Captured UI Screenshots (`screenshots/`)

| Evidence Item | Captured View | File |
|---|---|---|
| Online Bookstore Frontend & Catalogue | `http://localhost:30080` | [screenshots/01-bookstore-app.png](screenshots/01-bookstore-app.png) |
| Online Bookstore Demo Order Confirmation | `http://localhost:30080` (`POST /api/orders`) | [screenshots/06-bookstore-order.png](screenshots/06-bookstore-order.png) |
| Prometheus Targets (`UP`) | `http://localhost:9090/targets` | [screenshots/02-prometheus-targets.png](screenshots/02-prometheus-targets.png) |
| Prometheus PromQL Query 1 (HTTP Rate) | `http://localhost:9090/graph` | [screenshots/07-promql-query1-http-rate.png](screenshots/07-promql-query1-http-rate.png) |
| Prometheus PromQL Query 2 (Status Code) | `http://localhost:9090/graph` | [screenshots/08-promql-query2-status-code.png](screenshots/08-promql-query2-status-code.png) |
| Prometheus PromQL Query 3 (Container CPU) | `http://localhost:9090/graph` | [screenshots/09-promql-query3-container-cpu.png](screenshots/09-promql-query3-container-cpu.png) |
| Prometheus All 3 PromQL Queries (Combined) | `http://localhost:9090/graph` | [screenshots/03-prometheus-queries.png](screenshots/03-prometheus-queries.png) |
| Grafana Dashboard (`Online Bookstore Monitoring`) | `http://localhost:3001/d/online-bookstore-monitoring/online-bookstore-monitoring` | [screenshots/04-grafana-dashboard.png](screenshots/04-grafana-dashboard.png) |
| Grafana Alerting List (`Bookstore Alerts`) | `http://localhost:3001/alerting/list` | [screenshots/05-grafana-alert-rule.png](screenshots/05-grafana-alert-rule.png) |
| Grafana Alert Rule Detail (`High HTTP 5xx Error Rate`) | `http://localhost:3001/alerting/grafana/ag7m3s2fkw4qoc/view` | [screenshots/10-grafana-alert-rule-detail.png](screenshots/10-grafana-alert-rule-detail.png) |

---

## 6. How to Reproduce the Monitoring Setup
```powershell
# 1. Deploy monitoring namespace, Prometheus config, Prometheus, kube-state-metrics, and Grafana
kubectl apply -f k8s/monitoring/00-monitoring-namespace.yaml
kubectl create configmap prometheus-config --from-file=prometheus/prometheus.yml -n monitoring --dry-run=client -o yaml | kubectl apply -f -
kubectl apply -f k8s/monitoring/

# 2. Wait for pods to be Ready
kubectl get pods -n monitoring

# 3. Access Prometheus UI (http://localhost:9090)
kubectl port-forward -n monitoring svc/prometheus 9090:9090

# 4. Access Grafana UI (http://localhost:3001, login: admin / admin)
kubectl port-forward -n monitoring svc/grafana 3001:3000
```
Then import [grafana/bookstore-dashboard.json](grafana/bookstore-dashboard.json) in Grafana (`Dashboards → New → Import`), or inspect the already-imported **Online Bookstore Monitoring** dashboard and **Bookstore Alerts** rule in the live cluster.

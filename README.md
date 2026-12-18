# Online Bookstore — Kubernetes Deployment & Monitoring (SSED AI316B Set A)

- **Student Name:** Yogesh
- **University Registration No:** `202401100300288`
- **Forked Repository:** https://github.com/yogeshbansal45/SSED-ESE-Set-A
- **Upstream Repository:** https://github.com/atindeRR/SSED-ESE-Set-A
- **Container Registry (Docker Hub):**
  - Backend: [`yogesh123321123/bookstore-backend:1.0.2`](https://hub.docker.com/r/yogesh123321123/bookstore-backend) (also tagged `:latest`)
  - Frontend: [`yogesh123321123/bookstore-frontend:1.0.2`](https://hub.docker.com/r/yogesh123321123/bookstore-frontend) (also tagged `:latest`)

---

## Architecture Overview

- **Frontend (`frontend/`)**: React + Vite single-page app built with a multi-stage Dockerfile (`node:20-alpine` builder -> `nginx:1.27-alpine` runtime). Nginx serves static assets on port `80` and reverse-proxies `/api/`, `/health`, and `/metrics` to `http://backend:3000`.
- **Backend (`backend/`)**: Node.js / Express REST API (`node:20-alpine` non-root `node` user) exposing `/api/books`, `/api/orders`, `/health`, `/metrics`, and `/api/simulate-error` (for controlled 5xx alert verification). Connects to PostgreSQL using Kubernetes Service DNS (`postgres.bookstore.svc.cluster.local:5432`) via `DATABASE_URL` assembled from ConfigMap and Secret values.
- **Database (`k8s/04-database.yaml`)**: `postgres:16-alpine` backed by a `1Gi` `PersistentVolumeClaim` (`postgres-pvc`).
- **Monitoring (`k8s/monitoring/`, `prometheus/`, `grafana/`)**:
  - **Prometheus (`quay.io/prometheus/prometheus:v2.53.3`)** scraping `bookstore-backend`, `kube-state-metrics`, `kubernetes-cadvisor` (kubelet `/metrics/cadvisor`), and itself.
  - **kube-state-metrics (`registry.k8s.io/kube-state-metrics/kube-state-metrics:v2.12.0`)** exposing Pod and Deployment readiness metrics.
  - **Grafana (`grafana/grafana:11.3.0`)** provisioned with Prometheus datasource, the **Online Bookstore Monitoring** dashboard, and the **High HTTP 5xx Error Rate (>5%) - Bookstore Backend** alert rule.

---

## Q1. Containerization & Kubernetes Deployment

### 1. Build, Tag, and Push Images

```powershell
docker buildx build --provenance=false --sbom=false --load -t yogesh123321123/bookstore-backend:1.0.2 -t yogesh123321123/bookstore-backend:latest ./backend
docker buildx build --provenance=false --sbom=false --load -t yogesh123321123/bookstore-frontend:1.0.2 -t yogesh123321123/bookstore-frontend:latest ./frontend

docker push yogesh123321123/bookstore-backend:1.0.2
docker push yogesh123321123/bookstore-backend:latest
docker push yogesh123321123/bookstore-frontend:1.0.2
docker push yogesh123321123/bookstore-frontend:latest
```

### 2. Deploy to Kubernetes (`bookstore` Namespace)

```powershell
kubectl apply -f k8s/
```

Manifests included in `k8s/`:
- `00-namespace.yaml` — `bookstore` Namespace
- `01-configmap.yaml` — `bookstore-config` (`DB_HOST=postgres.bookstore.svc.cluster.local`, `DB_PORT=5432`, `DB_NAME=bookstore`, `PORT=3000`)
- `02-secret.yaml` — `bookstore-secret` (`POSTGRES_USER`, `POSTGRES_PASSWORD`)
- `03-database-pvc.yaml` — `postgres-pvc` (`1Gi`, `ReadWriteOnce`)
- `04-database.yaml` — PostgreSQL Deployment + ClusterIP Service (`postgres:5432`)
- `05-backend.yaml` — Backend Deployment (CPU/Memory requests & limits, `/health` liveness & readiness probes) + ClusterIP Service (`backend:3000`)
- `06-frontend.yaml` — Frontend Deployment (CPU/Memory requests & limits, `/` probes) + NodePort Service (`30080`)
- `07-ingress.yaml` — Ingress `bookstore-ingress` (`bookstore.local` -> `frontend:80`)
- `08-hpa.yaml` — HorizontalPodAutoscaler `backend-hpa` (`minReplicas: 1`, `maxReplicas: 3`)

### 3. Application URLs & Access

- **Kubernetes NodePort:** `http://localhost:30080` (or `<node-ip>:30080`)
- **Kubernetes Ingress Host:** `http://bookstore.local` (when an NGINX Ingress controller is active)
- **Port-forward (used on Docker Desktop Kind-backed cluster):**
  ```powershell
  kubectl port-forward -n bookstore svc/frontend 18080:80
  ```
  - Frontend UI: `http://localhost:18080/`
  - Health endpoint: `http://localhost:18080/health`
  - Books API: `http://localhost:18080/api/books`
  - Orders API: `POST http://localhost:18080/api/orders`
  - Metrics endpoint: `http://localhost:18080/metrics`

### 4. Q1 Verification Output

```text
$ kubectl get pods,svc,pvc,ingress,hpa -n bookstore
NAME                            READY   STATUS    RESTARTS   AGE
pod/backend-84759958c6-qp9kn    1/1     Running   0          6m42s
pod/frontend-6d5644568b-rrxnn   1/1     Running   0          6m42s
pod/postgres-79765784c4-wnrqz   1/1     Running   0          27m

NAME               TYPE        CLUSTER-IP      EXTERNAL-IP   PORT(S)        AGE
service/backend    ClusterIP   10.96.213.127   <none>        3000/TCP       41m
service/frontend   NodePort    10.96.81.242    <none>        80:30080/TCP   41m
service/postgres   ClusterIP   10.96.118.240   <none>        5432/TCP       27m

NAME                                 STATUS   VOLUME                                     CAPACITY   ACCESS MODES   STORAGECLASS   AGE
persistentvolumeclaim/postgres-pvc   Bound    pvc-eac3445e-986d-4183-90e5-2ee2a82a5f77   1Gi        RWO            standard       27m
```

API test responses:
- `GET /health` -> `{"status":"ok","database":"connected"}`
- `GET /api/books` -> returns seeded books (`The Kubernetes Book`, `Designing Data-Intensive Applications`, `Site Reliability Engineering`)
- `POST /api/orders` (`{"bookIds":[1,2]}`) -> `{"message":"Demo order accepted","bookIds":[1,2],"orderId":"ORD-1797570424593"}`

![Bookstore Frontend with Demo Order](screenshots/01-bookstore-frontend.png)

---

## Q2. Monitoring, Dashboarding, and Alerting

### 1. Reproducing the Monitoring Setup (`monitoring` Namespace)

```powershell
kubectl apply -f k8s/monitoring/
```

Verify monitoring pods and port-forward Prometheus & Grafana:
```powershell
kubectl get pods,svc -n monitoring
kubectl port-forward -n monitoring svc/prometheus 19090:9090
kubectl port-forward -n monitoring svc/grafana 13000:3000
```

- **Prometheus UI:** `http://localhost:19090` (NodePort `30090`)
- **Grafana UI:** `http://localhost:13000` (NodePort `30300`, credentials: `admin` / `admin`)

### 2. Prometheus Scrape Configuration & Targets

Configured in [`prometheus/prometheus.yml`](prometheus/prometheus.yml) (and [`k8s/monitoring/02-prometheus-configmap.yaml`](k8s/monitoring/02-prometheus-configmap.yaml)):
- `bookstore-backend` -> `backend.bookstore.svc.cluster.local:3000/metrics`
- `kube-state-metrics` -> `kube-state-metrics.monitoring.svc.cluster.local:8080`
- `kubernetes-cadvisor` -> node cAdvisor via Kubernetes API `/api/v1/nodes/<node>/proxy/metrics/cadvisor`
- `prometheus` -> `localhost:9090`

All 4 targets report **`UP`**:

![Prometheus Targets UP](screenshots/02-prometheus-targets.png)

### 3. PromQL Queries & Explanations

1. **HTTP Request Rate**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   - **Observed Output:** `0.63085` req/s (after traffic + error test)
   - **Explanation:** Calculates the per-second rate of change of the `http_requests_total` counter over a 5-minute sliding window using `rate()`, then sums across all labels (`method`, `route`, `status_code`, instances) to show total backend request throughput.
   ![PromQL Query 1](screenshots/03-promql-query1-request-rate.png)

2. **HTTP Requests Grouped by Status Code**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   - **Observed Output:** `status_code="200": 171`, `status_code="201": 4`, `status_code="500": 80`
   - **Explanation:** Aggregates cumulative HTTP requests by `status_code` across all backend pods and routes, making it easy to distinguish normal `2xx` responses from `4xx`/`5xx` error responses.
   ![PromQL Query 2](screenshots/04-promql-query2-status-codes.png)

3. **CPU Usage for Containers in the `bookstore` Namespace**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   - **Observed Output:** `0.01467` CPU cores
   - **Explanation:** Uses cAdvisor's cumulative CPU seconds counter, excludes pod sandbox/pause entries (`container!="", container!="POD"`), computes per-second CPU core usage over 5 minutes, and sums across all application containers (`postgres`, `backend`, `frontend`) in `bookstore`.
   ![PromQL Query 3](screenshots/05-promql-query3-cpu-usage.png)

### 4. Grafana Dashboard (`Online Bookstore Monitoring`)

Dashboard export: [`grafana/online-bookstore-dashboard.json`](grafana/online-bookstore-dashboard.json)

Panels included:
1. **HTTP Request Rate Over Time** (Timeseries, `req/s`)
2. **HTTP Requests Grouped by Status Code** (Timeseries bar chart grouped by `status_code`)
3. **Backend & Namespace CPU Usage** (Timeseries comparing namespace CPU and `container="backend"` CPU)
4. **Backend Pod Availability & Readiness** (Stat panel using `kube_pod_status_ready` and `kube_deployment_status_replicas_available` from `kube-state-metrics`)
5. **HTTP 5xx Error Rate (%)** (Timeseries showing error percentage against the 5% alert threshold)

![Grafana Dashboard](screenshots/06-grafana-dashboard.png)

### 5. Grafana Alert Rule & Controlled 5xx Demonstration

Alert rule configuration: [`grafana/alert-rules.yaml`](grafana/alert-rules.yaml)

- **Rule Name:** `High HTTP 5xx Error Rate (>5%) - Bookstore Backend`
- **Evaluation Interval:** `30s`
- **Pending Duration (`for`):** `2m` (2 consecutive minutes)
- **Condition (`C`):** `$A > 5 && $B > 0.01`
  - **Query `A` (5xx Error Rate %):**
    ```promql
    (
      (sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0))
      /
      clamp_min(sum(rate(http_requests_total[5m])), 0.001)
    ) * 100
    ```
  - **Query `B` (Minimum-Traffic Guard):**
    ```promql
    sum(rate(http_requests_total[5m])) or vector(0)
    ```
- **False-Alert Prevention:** Combining `clamp_min(..., 0.001)` + `or vector(0)` with the minimum-traffic guard `$B > 0.01` (`noDataState: OK`) ensures the rule stays `Normal` when the service is idle or when zero 5xx errors have occurred.
- **Controlled Demonstration:** Sent periodic requests to `GET /api/simulate-error` (HTTP 500) for ~2.5 minutes. Query `A` reached `39.14%` (>5%) with traffic `0.62 req/s` (>0.01), transitioning the rule from `Normal` -> `Pending` -> `Firing`.

![Grafana Alert Firing List](screenshots/07-grafana-alert-firing.png)
![Grafana Alert Detail Evaluation](screenshots/08-grafana-alert-detail.png)

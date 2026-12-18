# Online Bookstore — Containerization, Kubernetes Deployment & Observability (SSED ESE Set A)

End-to-end solution for **Q1 (Containerization & Kubernetes Deployment)** and **Q2 (Monitoring, Dashboarding & Alerting)** of the **Online Bookstore** fullstack application (`React + Vite`, `Node.js/Express`, `PostgreSQL`, `Prometheus`, `kube-state-metrics`, and `Grafana`).

---

## Architecture & Repository Layout

```text
.
├── backend/
│   ├── Dockerfile                   # Optimized production Node.js 22 Alpine image (non-root + /health check)
│   ├── .dockerignore
│   ├── package.json
│   └── src/server.js                # Express REST API (/api/books, /api/books/:id, /api/orders, /health, /metrics)
├── frontend/
│   ├── Dockerfile                   # Multi-stage Vite build -> Nginx 1.27 Alpine runtime
│   ├── .dockerignore
│   ├── nginx.conf                   # Serves static bundle and reverse-proxies /api/, /health, /metrics -> backend:3000
│   ├── vite.config.js
│   ├── index.html
│   └── src/
│       ├── main.jsx                 # Catalogue UI, Book Details panel, Demo Order placement
│       └── style.css
├── k8s/
│   ├── 00-namespace.yaml            # Namespace: bookstore
│   ├── 01-configmap.yaml            # Non-sensitive config (PORT, DB_HOST DNS, DB_PORT, DB_NAME)
│   ├── 02-secret.yaml               # PostgreSQL credentials (POSTGRES_USER, POSTGRES_PASSWORD)
│   ├── 03-database-pvc.yaml         # 1Gi ReadWriteOnce PVC (bookstore-postgres-pvc)
│   ├── 04-database.yaml             # PostgreSQL Deployment + ClusterIP Service (postgres:5432)
│   ├── 05-backend.yaml              # Backend Deployment (resources + /health probes) + ClusterIP Service (backend:3000)
│   ├── 06-frontend.yaml             # Frontend Deployment + NodePort Service (30081)
│   ├── 07-ingress.yaml              # Standard Kubernetes Ingress (bookstore.local)
│   ├── 08-hpa.yaml                  # HorizontalPodAutoscaler for backend
│   └── monitoring/
│       ├── 00-monitoring-namespace.yaml
│       ├── 01-prometheus-rbac.yaml  # ServiceAccount + ClusterRole for cAdvisor / K8s scraping
│       ├── 02-prometheus-deployment.yaml
│       ├── 03-kube-state-metrics.yaml
│       └── 04-grafana.yaml          # Grafana + auto-provisioned Prometheus datasource
├── prometheus/
│   └── prometheus.yml               # Scrape configs: bookstore-backend, kube-state-metrics, kubernetes-cadvisor
├── grafana/
│   ├── dashboards/
│   │   └── online-bookstore-monitoring.json
│   └── alerting/
│       └── high-5xx-alert-rule.yaml
├── screenshots/                     # Live verification screenshots
├── docker-compose.yml               # Local Compose stack
└── .env.example
```

---

## Application URLs & Endpoints

| Component | Access Method / URL | Notes |
|---|---|---|
| **Bookstore Frontend** | `http://localhost:8081` (via `kubectl port-forward -n bookstore svc/frontend 8081:80`) or NodePort `:30081` | Nginx serves React UI and proxies `/api/*` to `backend.bookstore.svc.cluster.local:3000` |
| **Ingress Host (when Ingress Controller present)** | `http://bookstore.local` | Defined in `k8s/07-ingress.yaml` |
| **Backend Health** | `http://localhost:8081/health` | Returns `{"status":"ok","database":"connected"}` |
| **Books Catalogue API** | `GET http://localhost:8081/api/books`, `GET http://localhost:8081/api/books/:id` | Lists and inspects seeded PostgreSQL books |
| **Demo Orders API** | `POST http://localhost:8081/api/orders` | Accepts demo orders (`{"bookIds":[1]}`) |
| **Prometheus Metrics** | `http://localhost:8081/metrics` (internal `http://backend.bookstore.svc.cluster.local:3000/metrics`) | Exposes `http_requests_total` and `prom-client` default process/Node.js metrics |
| **Prometheus UI** | `http://localhost:9091` (via `kubectl port-forward -n monitoring svc/prometheus 9091:9090`) or NodePort `:30090` | Targets & PromQL query explorer |
| **Grafana UI** | `http://localhost:3030` (via `kubectl port-forward -n monitoring svc/grafana 3030:3000`) or NodePort `:30300` | Credentials: `admin` / `admin123` |

---

## Q1 — Containerization & Kubernetes Deployment

### 1. Docker Images & Registry Links

- **Backend Image (`backend/Dockerfile`):**
  - Base: `node:22-alpine`, installs production-only dependencies (`npm install --omit=dev`), runs as non-root `node` user, exposes port `3000`, defines `HEALTHCHECK` against `/health`, and receives DB configuration via `DATABASE_URL` (or `DB_HOST`, `DB_PORT`, `DB_NAME`, `POSTGRES_USER`, `POSTGRES_PASSWORD`).
  - Tags:
    - Docker Hub: `piyush9415/bookstore-backend:1.0.0` (`https://hub.docker.com/r/piyush9415/bookstore-backend`)
    - Local Registry: `localhost:5000/bookstore-backend:1.0.0`
- **Frontend Image (`frontend/Dockerfile`):**
  - Multi-stage build: `node:22-alpine` (`builder`) runs `npm run build` with Vite; `nginx:1.27-alpine` (`stage-1`) serves `/usr/share/nginx/html` and proxies `/api/`, `/health`, and `/metrics` to `http://backend:3000`.
  - Tags:
    - Docker Hub: `piyush9415/bookstore-frontend:1.0.0` (`https://hub.docker.com/r/piyush9415/bookstore-frontend`)
    - Local Registry: `localhost:5000/bookstore-frontend:1.0.0`

#### Build & Push Commands

```powershell
# Build & tag both images
docker build -t piyush9415/bookstore-backend:1.0.0 -t piyush9415/bookstore-backend:latest -t localhost:5000/bookstore-backend:1.0.0 ./backend
docker build -t piyush9415/bookstore-frontend:1.0.0 -t piyush9415/bookstore-frontend:latest -t localhost:5000/bookstore-frontend:1.0.0 ./frontend

# Push to local registry (verified) and Docker Hub (after `docker login`)
docker push localhost:5000/bookstore-backend:1.0.0
docker push localhost:5000/bookstore-frontend:1.0.0
docker push piyush9415/bookstore-backend:1.0.0
docker push piyush9415/bookstore-frontend:1.0.0
```

> **Note on Docker Hub push:** Both images are built, tagged for `piyush9415/bookstore-*`, and pushed to `localhost:5000`. Run `docker login` before pushing to Docker Hub (`docker.io/piyush9415/...`).

### 2. Deploy to Kubernetes (`bookstore` Namespace)

```powershell
kubectl apply -f k8s/00-namespace.yaml `
  -f k8s/01-configmap.yaml `
  -f k8s/02-secret.yaml `
  -f k8s/03-database-pvc.yaml `
  -f k8s/04-database.yaml `
  -f k8s/05-backend.yaml `
  -f k8s/06-frontend.yaml `
  -f k8s/07-ingress.yaml `
  -f k8s/08-hpa.yaml
```

Key Kubernetes configuration highlights:
- **Service DNS (`k8s/01-configmap.yaml` & `k8s/05-backend.yaml`):** `DB_HOST` is set to `postgres.bookstore.svc.cluster.local`, and `DATABASE_URL` is composed from `ConfigMap` (`DB_HOST`, `DB_PORT`, `DB_NAME`) and `Secret` (`POSTGRES_USER`, `POSTGRES_PASSWORD`).
- **Persistence (`k8s/03-database-pvc.yaml`):** `bookstore-postgres-pvc` (`1Gi`, `ReadWriteOnce`, `standard`) is `Bound` and mounted at `/var/lib/postgresql/data`.
- **Resource Requests/Limits & Probes:** Configured on `postgres`, `backend` (`readinessProbe` & `livenessProbe` on `/health:3000`), and `frontend`.

### 3. Q1 Verification Output & Evidence

```text
$ kubectl get pods,svc,pvc -n bookstore
NAME                            READY   STATUS    RESTARTS   AGE
pod/backend-654d68657-jcwws     1/1     Running   0          12m
pod/frontend-758944db9c-5n2cq   1/1     Running   0          12m
pod/postgres-9467ff8c6-dtr6t    1/1     Running   0          12m

NAME               TYPE        CLUSTER-IP      EXTERNAL-IP   PORT(S)        AGE
service/backend    ClusterIP   10.96.134.229   <none>        3000/TCP       12m
service/frontend   NodePort    10.96.77.141    <none>        80:30081/TCP   11m
service/postgres   ClusterIP   10.96.120.116   <none>        5432/TCP       12m

NAME                                           STATUS   VOLUME                                     CAPACITY   ACCESS MODES   STORAGECLASS   AGE
persistentvolumeclaim/bookstore-postgres-pvc   Bound    pvc-7695f724-6b9d-483d-a48f-c7ce73301b3f   1Gi        RWO            standard       12m
```

```powershell
# Port-forward frontend to localhost:8081
kubectl port-forward -n bookstore svc/frontend 8081:80

# Verify health, catalogue listing, and demo order
curl.exe -s http://localhost:8081/health
# {"status":"ok","database":"connected"}

curl.exe -s http://localhost:8081/api/books
# Returns 4 seeded books from PostgreSQL

curl.exe -s -X POST http://localhost:8081/api/orders -H "Content-Type: application/json" -d "{\"bookIds\":[1]}"
# {"message":"Demo order accepted","bookIds":[1],"orderId":"ORD-1797568517284"}
```

![Campus Bookstore Frontend](screenshots/02-bookstore-frontend.png)

---

## Q2 — Monitoring, Dashboarding & Alerting

### 1. Deploy Prometheus, `kube-state-metrics`, and Grafana

```powershell
kubectl apply -f k8s/monitoring/00-monitoring-namespace.yaml `
  -f k8s/monitoring/01-prometheus-rbac.yaml `
  -f k8s/monitoring/02-prometheus-deployment.yaml `
  -f k8s/monitoring/03-kube-state-metrics.yaml `
  -f k8s/monitoring/04-grafana.yaml

# Expose UIs locally
kubectl port-forward -n monitoring svc/prometheus 9091:9090
kubectl port-forward -n monitoring svc/grafana 3030:3000
```

Prometheus (`prometheus/prometheus.yml` / `k8s/monitoring/02-prometheus-deployment.yaml`) scrapes:
1. `bookstore-backend` (`http://backend.bookstore.svc.cluster.local:3000/metrics`)
2. `kube-state-metrics` (`http://kube-state-metrics.monitoring.svc.cluster.local:8080/metrics`)
3. `kubernetes-cadvisor` (`https://kubernetes.default.svc:443/api/v1/nodes/<node>/proxy/metrics/cadvisor`)
4. `prometheus` (`http://localhost:9090/metrics`)

#### Backend `/metrics` Sample

```text
# HELP http_requests_total Total HTTP requests
# TYPE http_requests_total counter
http_requests_total{method="GET",route="/health",status_code="200"} 52
http_requests_total{method="GET",route="/api/books",status_code="200"} 1
http_requests_total{method="POST",route="/api/orders",status_code="201"} 1
http_requests_total{method="GET",route="/metrics",status_code="200"} 14
```

#### Prometheus Targets Status (`UP`)

![Prometheus Targets](screenshots/03-prometheus-targets.png)

---

### 2. PromQL Queries & Explanations

1. **Query 1 — HTTP Request Rate**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   - **Explanation:** Computes the per-second rate of increase of the `http_requests_total` counter over a 5-minute sliding window (`rate(...[5m])`) for each `(method, route, status_code)` series, then sums across all series to give total backend requests/second.
   - ![PromQL Query 1](screenshots/04-promql-query1-request-rate.png)

2. **Query 2 — HTTP Requests Grouped by Status Code**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   - **Explanation:** Aggregates the cumulative `http_requests_total` counter grouped by the `status_code` label (`200`, `201`, `500`, etc.) so operators can compare successful responses against client/server errors.
   - ![PromQL Query 2](screenshots/05-promql-query2-status-codes.png)

3. **Query 3 — CPU Usage for Containers in the `bookstore` Namespace**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   - **Explanation:** Measures total CPU cores consumed over a 5-minute window by all application containers (`frontend`, `backend`, `postgres`) in the `bookstore` namespace, excluding cgroup parent/pause containers (`container!=""`, `container!="POD"`).
   - ![PromQL Query 3](screenshots/06-promql-query3-cpu-usage.png)

---

### 3. Grafana Dashboard — *Online Bookstore Monitoring*

- Exported JSON: [`grafana/dashboards/online-bookstore-monitoring.json`](grafana/dashboards/online-bookstore-monitoring.json)
- Panels included:
  1. **HTTP Request Rate Over Time** (`timeseries`, `sum(rate(http_requests_total[5m]))`)
  2. **HTTP Requests Grouped by Status Code** (`bargauge`, `sum by (status_code) (http_requests_total)`)
  3. **Backend CPU Usage** (`timeseries`, `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container="backend"}[5m]))`)
  4. **Backend Pod Availability & Readiness** (`stat`, `kube_pod_status_ready` & `kube_deployment_status_replicas_available` from `kube-state-metrics`)
  5. **HTTP 5xx Error Rate (%) — Alert Threshold 5%** (`timeseries` showing live 5% threshold line)

![Grafana Dashboard](screenshots/07-grafana-dashboard.png)

---

### 4. Alerting — *High HTTP 5xx Error Rate (>5% for 2m)*

- Alert Rule Export: [`grafana/alerting/high-5xx-alert-rule.yaml`](grafana/alerting/high-5xx-alert-rule.yaml)
- **Rule Name:** `High HTTP 5xx Error Rate (>5% for 2m)` (Folder: `Bookstore Alerts`, Group: `bookstore-alerts`)
- **Evaluation Interval / Pending Period:** Evaluated every `30s`, `for: 2m` (2 consecutive minutes)
- **Condition & False-Alert Prevention:**
  ```promql
  (((sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100) and (sum(rate(http_requests_total[5m])) > 0.01)
  ```
  - `clamp_min(..., 0.001)` prevents division by zero.
  - `or vector(0)` ensures `0%` is reported when no `5xx` series exists yet.
  - `and (sum(rate(http_requests_total[5m])) > 0.01)` enforces a **minimum traffic threshold** (> 0.01 req/s), combined with `noDataState: OK`, so zero-traffic periods or single isolated glitches never trigger false alerts.
- **Controlled Demonstration:** Triggered controlled HTTP 500 responses via `GET /api/simulate-error` alongside `GET /api/books` traffic, driving the 5xx error rate to ~12–24% (>5%). The rule transitioned from `Normal` -> `Pending` (`activeAt: 04:44:10Z`) -> `Firing` (`activeAt: 04:46:10Z`) after 2 consecutive minutes.

![Grafana Alert Rules List](screenshots/08-grafana-alert-rule.png)

![Grafana Alert Rule Detail](screenshots/09-grafana-alert-detail.png)

---

## GitHub Fork & Pull Request Submission Checklist

1. Fork `https://github.com/atindeRR/SSED-ESE-Set-A` to your GitHub account.
2. Point local `origin` to your fork and push:
   ```powershell
   git remote set-url origin https://github.com/Piyushvish714/SSED-ESE-Set-A.git
   git add .
   git commit -m "Complete Q1 and Q2: Bookstore Docker, Kubernetes, Prometheus, Grafana & Alerting"
   git push -u origin main
   ```
3. Open a Pull Request from your fork to `atindeRR/SSED-ESE-Set-A` including your **Name**, **University Roll Number**, **Deployment Details**, **Application URL**, and **Summary of Completed Tasks**.

# SSED (AI316B) ESE Set A — Complete Submission Report

## 1. Student & Submission Details

| Field | Details |
|---|---|
| **Student Name** | Pranjal Yagyasaini |
| **University Roll Number** | 202401100300175 |
| **Branch** | CSE-AI |
| **Section** | C |
| **Course / Subject** | SSED (AI316B) — End Semester Examination (Set A) |
| **Task** | Deployment and Monitoring of an Online Bookstore on Kubernetes |
| **Forked GitHub Repository** | https://github.com/pranjal224153/SSED-ESE-Set-A |
| **Upstream GitHub Repository** | https://github.com/atindeRR/SSED-ESE-Set-A |
| **Pull Request Link (Create / View)** | https://github.com/atindeRR/SSED-ESE-Set-A/compare/main...pranjal224153:SSED-ESE-Set-A:main?expand=1 |
| **Docker Hub — Backend Image** | https://hub.docker.com/r/aspranjal/bookstore-backend (`aspranjal/bookstore-backend:1.0.0`, `:latest`) |
| **Docker Hub — Frontend Image** | https://hub.docker.com/r/aspranjal/bookstore-frontend (`aspranjal/bookstore-frontend:1.0.0`, `:latest`) |
| **Frontend Application URL** | `http://localhost:8080` (`kubectl port-forward -n bookstore svc/frontend 8080:80`) / NodePort `30080` |
| **Prometheus URL** | `http://localhost:9090` (`kubectl port-forward -n monitoring svc/prometheus 9090:9090`) / NodePort `30090` |
| **Grafana URL** | `http://localhost:3000` (`kubectl port-forward -n monitoring svc/grafana 3000:3000`, `admin` / `admin`) / NodePort `30300` |

---

## 2. Pull Request Description (Copy-Paste for GitHub PR)

- **PR Compare URL:** https://github.com/atindeRR/SSED-ESE-Set-A/compare/main...pranjal224153:SSED-ESE-Set-A:main?expand=1
- **PR Title:** `SSED Set A Submission — Pranjal Yagyasaini (202401100300175, CSE-AI Sec C)`
- **PR Body:**

```markdown
- **Name:** Pranjal Yagyasaini
- **University Roll Number:** 202401100300175
- **Branch / Section:** CSE-AI / Section C
- **Fork Repository:** https://github.com/pranjal224153/SSED-ESE-Set-A
- **Docker Hub Images:**
  - `aspranjal/bookstore-backend:1.0.0` (https://hub.docker.com/r/aspranjal/bookstore-backend)
  - `aspranjal/bookstore-frontend:1.0.0` (https://hub.docker.com/r/aspranjal/bookstore-frontend)
- **Application & Monitoring URLs:**
  - Online Bookstore Frontend: `http://localhost:8080` (NodePort `30080`)
  - Prometheus UI: `http://localhost:9090` (NodePort `30090`)
  - Grafana UI: `http://localhost:3000` (NodePort `30300`)

### Summary of Completed Tasks
- **Q1 (50 Marks):** Containerized React/Vite frontend (multi-stage Nginx build) and Node.js/Express backend (`node:20-alpine`), pushed images to Docker Hub (`aspranjal`), and deployed the full stack on Kubernetes (`bookstore` Namespace, ConfigMap, Secret, PostgreSQL PVC + Deployment + ClusterIP Service, Backend Deployment with health probes & resource limits + ClusterIP Service, Frontend Deployment + NodePort Service, Ingress, and HPA). Verified book catalogue retrieval and demo order creation.
- **Q2 (50 Marks):** Verified `/metrics` instrumentation (`http_requests_total` + `prom-client` default metrics), deployed Prometheus + `kube-state-metrics` + Grafana in `monitoring` Namespace, verified all 4 targets `UP`, executed and documented all 3 PromQL queries, built and exported the `Online Bookstore Monitoring` Grafana dashboard (`grafana/online-bookstore-dashboard.json`), and configured/exported the `Bookstore High HTTP 5xx Error Rate` alert rule (>5% for 2m with minimum-traffic guard) (`grafana/alert-rule.json`), demonstrated transitioning to `Firing` under controlled HTTP 500 load.
```

---

## 3. Question 1 — Containerization & Kubernetes Deployment (50 Marks)

### 3.1 Part A — Docker Containerization & Source Configuration

- **Frontend API Proxy Fix (`frontend/src/main.jsx` & `frontend/nginx.conf`):** Updated `fetch` calls to use `${import.meta.env.VITE_API_URL ?? ''}/api/...` so production builds route `/api/`, `/health`, and `/metrics` through Nginx (`http://backend:3000`) via Kubernetes Service DNS.
- **Database Retry Hardening (`backend/src/server.js`):** Added `startServer()` retry loop (15 retries, 2s delay) so backend handles PostgreSQL startup cleanly while reading `DATABASE_URL` and `PORT` from environment variables.

#### `backend/Dockerfile`
```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev && npm cache clean --force
COPY src ./src
RUN chown -R node:node /app
USER node
EXPOSE 3000
CMD ["node", "src/server.js"]
```

#### `frontend/Dockerfile` (Multi-Stage Build)
```dockerfile
FROM node:20-alpine AS builder
WORKDIR /app
COPY package.json ./
RUN npm install
COPY index.html vite.config.js ./
COPY src ./src
ARG VITE_API_URL=""
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```

#### Build, Tag & Docker Hub Push
```bash
docker build -t aspranjal/bookstore-backend:1.0.0 -t aspranjal/bookstore-backend:latest ./backend
docker build -t aspranjal/bookstore-frontend:1.0.0 -t aspranjal/bookstore-frontend:latest ./frontend
docker push aspranjal/bookstore-backend:1.0.0
docker push aspranjal/bookstore-backend:latest
docker push aspranjal/bookstore-frontend:1.0.0
docker push aspranjal/bookstore-frontend:latest
```

---

### 3.2 Part B — Kubernetes Manifests (`k8s/`)

All manifests are stored under `k8s/`:
- `k8s/00-namespace.yaml` — `bookstore` Namespace
- `k8s/01-configmap.yaml` — `bookstore-config` (`DB_HOST: postgres.bookstore.svc.cluster.local`, `DB_PORT: "5432"`, `POSTGRES_DB: bookstore`, `PORT: "3000"`)
- `k8s/02-secret.yaml` — `bookstore-secret` (`POSTGRES_USER`, `POSTGRES_PASSWORD`)
- `k8s/03-database-pvc.yaml` — `postgres-pvc` (`1Gi`, `ReadWriteOnce`, `storageClassName: standard`)
- `k8s/04-database.yaml` — `postgres:16-alpine` Deployment (mounted PVC, `pg_isready` probes) + ClusterIP Service (`postgres:5432`)
- `k8s/05-backend.yaml` — `aspranjal/bookstore-backend:1.0.0` Deployment (ConfigMap + Secret env interpolation into `DATABASE_URL`, `/health` liveness/readiness probes, CPU/memory requests & limits, Prometheus scrape annotations) + ClusterIP Service (`backend:3000`)
- `k8s/06-frontend.yaml` — `aspranjal/bookstore-frontend:1.0.0` Deployment (probes, CPU/memory requests & limits) + NodePort Service (`frontend:80`, `nodePort: 30080`)
- `k8s/07-ingress.yaml` — `bookstore-ingress` routing `/` -> `frontend:80` and `/api` -> `backend:3000`
- `k8s/08-hpa.yaml` — `backend-hpa` (`minReplicas: 1`, `maxReplicas: 3`, target CPU 80%)

---

### 3.3 Q1 Verification Output & Frontend Screenshot

```text
NAME                            READY   STATUS    RESTARTS   AGE
pod/backend-594474c55c-zf7sq    1/1     Running   0          111s
pod/frontend-96d9957cf-cst9n    1/1     Running   0          59m
pod/postgres-86db8f75d6-v8ttv   1/1     Running   0          27m

NAME               TYPE        CLUSTER-IP      EXTERNAL-IP   PORT(S)        AGE
service/backend    ClusterIP   10.96.167.170   <none>        3000/TCP       59m
service/frontend   NodePort    10.96.86.194    <none>        80:30080/TCP   59m
service/postgres   ClusterIP   10.96.204.54    <none>        5432/TCP       59m

NAME                                 STATUS   VOLUME                                     CAPACITY   ACCESS MODES   STORAGECLASS
persistentvolumeclaim/postgres-pvc   Bound    pvc-9e3518d6-9944-4e95-a909-7602c96f45d5   1Gi        RWO            standard
```

- **Health Check (`GET /health`):** `{"status":"ok"}`
- **Book Catalogue (`GET /api/books`):** `[{"id":1,"title":"The Kubernetes Book","author":"Nigel Poulton","price":"29.99",...},{"id":2,"title":"Designing Data-Intensive Applications","author":"Martin Kleppmann","price":"45.00",...}]`
- **Demo Order (`POST /api/orders`):** `{"message":"Demo order accepted","bookIds":[1],"orderId":"ORD-1797571992643"}`
- **Browser UI Confirmation (`docs/frontend-order-dialog.txt`):** `Dialog message: Demo order accepted`

![Online Bookstore Frontend](../screenshots/01-bookstore-frontend.png)

---

## 4. Question 2 — Monitoring, Dashboarding & Alerting (50 Marks)

### 4.1 Part A — Backend Metrics & Prometheus Setup

The backend exposes `/metrics` via `prom-client` (`client.collectDefaultMetrics()` + `http_requests_total` counter labeled with `method`, `route`, `status_code`). Sample output from `GET /metrics`:
```text
process_cpu_seconds_total 1.298515
process_resident_memory_bytes 65937408
http_requests_total{method="GET",route="/health",status_code="200"} ...
http_requests_total{method="GET",route="/api/books",status_code="200"} ...
http_requests_total{method="POST",route="/api/orders",status_code="201"} ...
```

Prometheus (`prometheus/prometheus.yml`) scrapes `bookstore-backend` (`backend.bookstore.svc.cluster.local:3000/metrics`), `kube-state-metrics`, `kubernetes-cadvisor`, and `prometheus`. All 4 targets are **UP**:

![Prometheus Targets](../screenshots/02-prometheus-targets.png)

### 4.2 PromQL Queries, Results & Explanations

1. **Query 1 — HTTP Request Rate:**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   - **Observed Value:** `1.1267 req/s`
   - **Interpretation:** Computes total per-second HTTP request throughput across all backend endpoints and status codes averaged over a 5-minute window.
   ![PromQL Query 1](../screenshots/03-promql-request-rate.png)

2. **Query 2 — HTTP Requests Grouped by Status Code:**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   - **Observed Values:** `status_code="200"` -> `414`, `status_code="201"` -> `18`, `status_code="500"` -> `195`
   - **Interpretation:** Breaks down cumulative HTTP requests by status code (`2xx` successes vs `5xx` server errors).
   ![PromQL Query 2](../screenshots/04-promql-status-codes.png)

3. **Query 3 — Container CPU Usage (`bookstore` Namespace):**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   - **Observed Value:** `0.0453 CPU cores`
   - **Interpretation:** Uses cAdvisor metrics to measure aggregate CPU core utilization of `frontend`, `backend`, and `postgres` containers in the `bookstore` namespace while excluding pause (`POD`) containers.
   ![PromQL Query 3](../screenshots/05-promql-cpu-usage.png)

---

### 4.3 Part B — Grafana Dashboard (`Online Bookstore Monitoring`)

- **Datasource:** Provisioned Prometheus datasource (`uid: prometheus`, `http://prometheus.monitoring.svc.cluster.local:9090`).
- **Exported Dashboard JSON:** `grafana/online-bookstore-dashboard.json`
- **Panels:**
  1. **HTTP Request Rate Over Time** (`sum(rate(http_requests_total[5m]))`) — Time series
  2. **HTTP Requests Grouped by Status Code** (`sum by (status_code) (http_requests_total)`) — Time series
  3. **Backend Container CPU Usage (bookstore namespace)** (`sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))`) — Time series
  4. **Backend Pod Availability / Readiness** (`sum(kube_pod_status_ready{namespace="bookstore", pod=~"backend-.*", condition="true"})`) — Stat (`1`)
  5. **HTTP 5xx Error Rate (%)** — Time series showing error percentage vs 5% threshold

![Grafana Dashboard](../screenshots/06-grafana-dashboard.png)

---

### 4.4 Part C — Alerting (`Bookstore High HTTP 5xx Error Rate`)

- **Exported Alert Rule JSON:** `grafana/alert-rule.json`
- **Condition:** HTTP 5xx error rate exceeds `5%` for `2m` consecutive minutes (`evaluation interval: 10s`).
- **PromQL Expression with False-Alert Mitigation:**
  ```promql
  (
    (sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0))
    /
    clamp_min(sum(rate(http_requests_total[5m])), 0.001)
  ) * 100
  *
  (sum(rate(http_requests_total[5m])) > bool 0.05)
  ```
  - `or vector(0)` avoids `NoData` errors when no 5xx errors exist yet.
  - `(sum(rate(http_requests_total[5m])) > bool 0.05)` ensures alerts only evaluate above 5% when total traffic exceeds `0.05 req/s` (~3 req/min), eliminating false alarms during idle periods.
- **Controlled Firing Demonstration:** Sending invalid numeric `price` payloads to `POST /api/books` generated controlled HTTP `500` responses (`~45.65%–52.86%` 5xx rate), transitioning the alert from `Normal` -> `Pending` -> **`Firing`**:

![Grafana Alert List](../screenshots/07-grafana-alert-list.png)
![Grafana Alert Detail](../screenshots/08-grafana-alert-detail.png)

---

## 5. Moodle Final Submission Checklist

- [x] **Forked GitHub Repository URL:** https://github.com/pranjal224153/SSED-ESE-Set-A
- [ ] **GitHub Pull Request URL:** Open https://github.com/atindeRR/SSED-ESE-Set-A/compare/main...pranjal224153:SSED-ESE-Set-A:main?expand=1 -> Click **Create pull request** -> Paste the resulting PR URL on Moodle
- [x] **Docker Hub Images:** `aspranjal/bookstore-backend:1.0.0`, `aspranjal/bookstore-frontend:1.0.0`
- [x] **Kubernetes Manifests, Prometheus Config, Grafana Dashboard & Alert JSONs:** Committed in `k8s/`, `prometheus/`, `grafana/`
- [x] **Screenshots & Verification Evidence:** Committed in `screenshots/` and `docs/`

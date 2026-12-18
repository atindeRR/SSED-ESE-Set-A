# SSED-ESE-Set-A — Online Bookstore Deployment & Monitoring (AI316B)

Containerized deployment and observability setup for the **Online Bookstore** full-stack application on Kubernetes (KIND), covering **Q1 (Docker & Kubernetes Deployment)** and **Q2 (Prometheus, Grafana Dashboarding & Alerting)**.

---

## 1. Architecture & Technology Stack

| Layer | Technology | Role |
|---|---|---|
| **Frontend** | React 18 + Vite 5, served by Nginx (`nginx:alpine`) | Serves the SPA on port `80` and reverse-proxies `/api/` and `/metrics` to `backend:3000`. |
| **Backend** | Node.js 22 (`node:22-alpine`), Express 4, `pg`, `prom-client` | REST API (`/api/books`, `/api/orders`, `/health`, `/metrics`) on port `3000`. |
| **Database** | PostgreSQL 16 (`postgres:16-alpine`) | Persistent `books` table seeded on startup (`initDb()`), backed by a `1Gi` PVC. |
| **Metrics** | Prometheus (`prom/prometheus:v2.54.1`) | Scrapes `backend.bookstore.svc.cluster.local:3000/metrics` every `15s`. |
| **Dashboards & Alerting** | Grafana (`grafana/grafana:11.1.0`) | Auto-provisioned Prometheus datasource, **Online Bookstore Monitoring** dashboard, and HTTP 5xx Grafana alert rule. |

### Traffic & Scrape Flow
- **Browser → Frontend (Nginx)**: `http://localhost:18080/` (via `kubectl port-forward`) or NodePort `30080` on the KIND node (`ssed-control-plane`).
- **Nginx → Backend**: Requests to `/api/...` are proxied internally to `http://backend:3000/api/...` (`ClusterIP` Service in namespace `bookstore`).
- **Backend → PostgreSQL**: Connects via `DATABASE_URL` over Kubernetes Service DNS `db.bookstore.svc.cluster.local:5432`.
- **Prometheus → Backend**: Cross-namespace scrape from namespace `monitoring` to `http://backend.bookstore.svc.cluster.local:3000/metrics`.
- **Grafana → Prometheus**: Queries `http://prometheus.monitoring.svc.cluster.local:9090`.

---

## 2. Repository Structure

```text
.
├── backend/
│   ├── Dockerfile              # Multi-stage Node 22 Alpine build, non-root user (uid 1001), /health check
│   ├── .dockerignore
│   ├── package.json
│   └── src/server.js           # Express API + prom-client instrumentation
├── frontend/
│   ├── Dockerfile              # Multi-stage Vite build (ARG VITE_API_URL="") + nginx:alpine
│   ├── .dockerignore
│   ├── nginx.conf              # SPA routing + /api/ and /metrics reverse proxy to backend:3000
│   ├── package.json
│   ├── vite.config.js
│   └── src/main.jsx            # Uses relative /api/... paths in production builds
├── docker-compose.yml          # Local multi-container stack (db, backend, frontend)
├── .env.example                # Non-secret environment variable template
├── .gitignore                  # Excludes .env, .env.*, .env.k8s, .env.grafana, k8s/02-secret.yaml
├── k8s/
│   ├── 00-namespace.yaml       # Namespace: bookstore
│   ├── 01-configmap.yaml       # ConfigMap: bookstore-config (PORT=3000, NODE_ENV=production)
│   ├── 02-secret.yaml          # Git-ignored metadata-only Secret template (no credentials)
│   ├── 03-database-pvc.yaml    # PVC: postgres-pvc (1Gi, ReadWriteOnce, StorageClass: standard)
│   ├── 04-database.yaml        # Deployment/db + ClusterIP Service/db (5432)
│   ├── 05-backend.yaml         # Deployment/backend + ClusterIP Service/backend (3000)
│   ├── 06-frontend.yaml        # Deployment/frontend + Service/frontend (80)
│   ├── 07-ingress.yaml         # Updates Service/frontend to type NodePort (80:30080)
│   ├── 08-hpa.yaml             # Unused placeholder (HPA not required; metrics-server absent)
│   └── monitoring/
│       ├── 00-namespace.yaml   # Namespace: monitoring
│       ├── 01-prometheus.yaml  # ConfigMap/prometheus-config + Deployment/prometheus + Service/prometheus (9090)
│       └── 02-grafana.yaml     # Provisioning ConfigMaps + Deployment/grafana + Service/grafana (3000)
├── prometheus/
│   └── prometheus.yml          # Scrape config (15s interval for bookstore-backend & prometheus)
├── grafana/
│   └── dashboards/
│       └── online-bookstore-monitoring.json
└── evidence/                   # CLI outputs and live UI screenshots
```

---

## 3. Q1 — Docker Containerization & Published Images

### Dockerfiles & Compose
- **Frontend (`frontend/Dockerfile`)**: Multi-stage build using `node:22-alpine` (`npm run build` with `ARG VITE_API_URL=""`) copied into `nginx:alpine` with `frontend/nginx.conf`, exposing port `80` and checking `http://127.0.0.1/`.
- **Backend (`backend/Dockerfile`)**: Multi-stage build using `node:22-alpine` (`npm install --omit=dev` / `npm ci --omit=dev`), `NODE_ENV=production`, running as non-root `nodejs` (`uid 1001`), exposing port `3000` with a Node `fetch` `HEALTHCHECK` on `/health`.
- **Docker Compose (`docker-compose.yml`)**: Runs `db` (`postgres:16-alpine`), `backend`, and `frontend` with health-gated `depends_on`, persistent volume `postgres_data`, and bridge network `bookstore-net`.

### Build, Tag & Docker Hub Images
Published images on Docker Hub:
- **Backend**: [`himalaya13/backend:ese-set-a`](https://hub.docker.com/r/himalaya13/backend)
- **Frontend**: [`himalaya13/frontend:ese-set-a`](https://hub.docker.com/r/himalaya13/frontend)

Commands to build, tag, and push locally:
```bash
docker compose build
docker tag ssed-ese-set-a-backend:latest himalaya13/backend:ese-set-a
docker tag ssed-ese-set-a-frontend:latest himalaya13/frontend:ese-set-a
docker push himalaya13/backend:ese-set-a
docker push himalaya13/frontend:ese-set-a
```

Local Compose verification:
```bash
cp .env.example .env   # adjust values locally if needed; .env is git-ignored
docker compose up -d --build --wait
```

---

## 4. Q1 — Kubernetes Deployment (`bookstore` Namespace)

### Implemented Resources

| Resource | Name | Details | Manifest |
|---|---|---|---|
| **Namespace** | `bookstore` | Application namespace | `k8s/00-namespace.yaml` |
| **ConfigMap** | `bookstore-config` | `PORT="3000"`, `NODE_ENV="production"` | `k8s/01-configmap.yaml` |
| **Secret** | `bookstore-secret` | `POSTGRES_USER`, `POSTGRES_DB`, `POSTGRES_PASSWORD`, `DATABASE_URL` (created out-of-band from git-ignored `.env.k8s`) | `k8s/02-secret.yaml` *(template only)* |
| **PVC** | `postgres-pvc` | `1Gi`, `ReadWriteOnce`, `storageClassName: standard` (`rancher.io/local-path`) | `k8s/03-database-pvc.yaml` |
| **Deployment** | `db` | `postgres:16-alpine`, `replicas: 1`, `Recreate`, PVC at `/var/lib/postgresql/data`, `pg_isready` startup/readiness/liveness probes, req `100m`/`256Mi`, lim `500m`/`512Mi` | `k8s/04-database.yaml` |
| **Service** | `db` | `ClusterIP`, port `5432` → `5432` | `k8s/04-database.yaml` |
| **Deployment** | `backend` | `himalaya13/backend:ese-set-a`, `IfNotPresent`, `replicas: 1`, `/health` startup/readiness/liveness probes, req `100m`/`128Mi`, lim `300m`/`256Mi` | `k8s/05-backend.yaml` |
| **Service** | `backend` | `ClusterIP`, port `3000` → `3000` | `k8s/05-backend.yaml` |
| **Deployment** | `frontend` | `himalaya13/frontend:ese-set-a`, `IfNotPresent`, `replicas: 1`, `/` startup/readiness/liveness probes, req `50m`/`64Mi`, lim `200m`/`128Mi` | `k8s/06-frontend.yaml` |
| **Service** | `frontend` | Updated in place to `NodePort`, port `80` → `80`, `nodePort: 30080` | `k8s/06-frontend.yaml` + `k8s/07-ingress.yaml` |

### Step-by-Step Deployment Commands

1. **Create local git-ignored database credentials (`.env.k8s`)** — never commit `.env.k8s`:
   ```bash
   # Populate .env.k8s locally with:
   # POSTGRES_USER=bookstore
   # POSTGRES_DB=bookstore
   # POSTGRES_PASSWORD=<strong-random-password>
   # DATABASE_URL=postgresql://bookstore:<strong-random-password>@db.bookstore.svc.cluster.local:5432/bookstore
   ```
2. **Apply foundation manifests and Secret**:
   ```bash
   kubectl apply -f k8s/00-namespace.yaml
   kubectl apply -f k8s/01-configmap.yaml
   kubectl create secret generic bookstore-secret -n bookstore --from-env-file=.env.k8s --dry-run=client -o yaml | kubectl apply -f -
   kubectl apply -f k8s/03-database-pvc.yaml
   ```
3. **Deploy PostgreSQL, Backend, Frontend, and NodePort**:
   ```bash
   kubectl apply -f k8s/04-database.yaml
   kubectl rollout status deployment/db -n bookstore --timeout=180s

   kubectl apply -f k8s/05-backend.yaml
   kubectl rollout status deployment/backend -n bookstore --timeout=180s

   kubectl apply -f k8s/06-frontend.yaml
   kubectl apply -f k8s/07-ingress.yaml
   kubectl rollout status deployment/frontend -n bookstore --timeout=180s
   ```

> **KIND Networking Note (Windows)**: The `ssed` KIND control-plane container only exposes API server port `6443` to the Windows host (no `extraPortMappings` for `30080`). NodePort `30080` works directly inside the KIND node (`http://127.0.0.1:30080`), while host browser access uses `kubectl port-forward` on port `18080` (host port `8080` is occupied by another local listener on this machine).

---

## 5. Q2 — Monitoring, Dashboarding & Alerting (`monitoring` Namespace)

### Prometheus Setup
- **Manifests**: `k8s/monitoring/00-namespace.yaml` (`monitoring` Namespace) and `k8s/monitoring/01-prometheus.yaml` (`ServiceAccount/prometheus`, `ClusterRole/prometheus-cadvisor-reader`, `ClusterRoleBinding`, `ConfigMap/prometheus-config`, `Deployment/prometheus` using `prom/prometheus:v2.54.1` with `/-/ready` & `/-/healthy` probes and `100m`/`256Mi` req, `500m`/`512Mi` lim, `ClusterIP` Service `prometheus:9090`).
- **Scrape Config (`prometheus/prometheus.yml`)**: `15s` global/job scrape interval with three jobs:
  - `prometheus` (`localhost:9090/metrics`)
  - `bookstore-backend` (`backend.bookstore.svc.cluster.local:3000/metrics`)
  - `kubernetes-cadvisor` (HTTPS scrape of `/api/v1/nodes/<node>/proxy/metrics/cadvisor` via `kubernetes.default.svc:443` using cluster CA verification and the `prometheus` ServiceAccount bearer token, filtering to `container_cpu_usage_seconds_total`)

Deploy Prometheus:
```bash
kubectl apply -f k8s/monitoring/00-namespace.yaml
kubectl apply -f k8s/monitoring/01-prometheus.yaml
kubectl rollout status deployment/prometheus -n monitoring --timeout=180s
```

### Grafana Setup
- **Manifest**: `k8s/monitoring/02-grafana.yaml` (`grafana/grafana:11.1.0`, `/api/health` probes, `100m`/`192Mi` req, `400m`/`384Mi` lim, `ClusterIP` Service `grafana:3000`).
- **Provisioned automatically via ConfigMaps**:
  - `grafana-datasources`: Prometheus datasource (`uid: prometheus`) pointing to `http://prometheus.monitoring.svc.cluster.local:9090`.
  - `grafana-dashboards-provider` + `grafana-dashboard-bookstore`: Auto-loads `grafana/dashboards/online-bookstore-monitoring.json` into folder **Bookstore**.
  - `grafana-alerting`: Auto-loads the Grafana Unified Alerting rule into folder **Bookstore** / group **Bookstore Alerts**.
- **Admin Credentials**: Stored in `Secret/grafana-admin-secret` (`monitoring`), created from git-ignored `.env.grafana` (`GF_SECURITY_ADMIN_USER`, `GF_SECURITY_ADMIN_PASSWORD`).

Deploy Grafana:
```bash
# Populate git-ignored .env.grafana locally with GF_SECURITY_ADMIN_USER and GF_SECURITY_ADMIN_PASSWORD
kubectl create secret generic grafana-admin-secret -n monitoring --from-env-file=.env.grafana --dry-run=client -o yaml | kubectl apply -f -
kubectl apply -f k8s/monitoring/02-grafana.yaml
kubectl rollout status deployment/grafana -n monitoring --timeout=180s
```

### Assignment PromQL Queries & Explanations

1. **Query 1 — HTTP request rate**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   Computes total per-second HTTP request rate across all routes and status codes over a 5-minute rolling window.

2. **Query 2 — HTTP requests grouped by status code**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   Aggregates cumulative HTTP request counts grouped by `status_code` (`200`, `201`, etc.) to track success vs error responses.

3. **Query 3 — CPU usage for containers in the `bookstore` namespace**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   Computes aggregate cgroup CPU usage (cores/s) across application containers (`backend`, `frontend`, `postgres`) in the `bookstore` namespace using kubelet cAdvisor metrics scraped by the `kubernetes-cadvisor` job.

### Provisioned Dashboard Panels (`Online Bookstore Monitoring`)
Defined in `grafana/dashboards/online-bookstore-monitoring.json`:

| Panel | Type | Exact PromQL Query | Metric Source |
|---|---|---|---|
| **Total HTTP Requests** | Stat | `sum(http_requests_total{job="bookstore-backend"})` | `prom-client` counter |
| **Backend Scrape Availability** | Stat | `up{job="bookstore-backend"}` | Prometheus target `up` |
| **HTTP Request Rate Over Time** | Time series | `sum(rate(http_requests_total{job="bookstore-backend"}[5m]))` | `prom-client` counter |
| **HTTP Requests by Status Code** | Bar gauge | `sum by (status_code) (http_requests_total{job="bookstore-backend"})` | `prom-client` counter |
| **Container CPU Usage (bookstore)** | Time series | `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))` | Kubelet cAdvisor (`kubernetes-cadvisor`) |
| **Backend Process Resident Memory** | Time series | `process_resident_memory_bytes{job="bookstore-backend"}` | `prom-client` default metrics |

### Grafana Alert Rule Configuration
Provisioned in `ConfigMap/grafana-alerting` (`k8s/monitoring/02-grafana.yaml`):
- **Rule Name / UID**: `High HTTP 5xx Error Rate (>5% for 2m)` (`bookstore-high-5xx-error-rate`)
- **Folder / Group**: `Bookstore` / `Bookstore Alerts`
- **Evaluation Interval / Pending Duration**: `30s` interval, `for: 2m` (`noDataState: OK`, `execErrState: Error`)
- **Expressions**:
  - **Query A (5xx error %)**:
    ```promql
    ((sum(rate(http_requests_total{job="bookstore-backend",status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total{job="bookstore-backend"}[5m])), 0.001)) * 100
    ```
  - **Query B (minimum traffic guard, req/s)**:
    ```promql
    sum(rate(http_requests_total{job="bookstore-backend"}[5m])) or vector(0)
    ```
  - **Condition C (Grafana Math)**: `($A > 5) && ($B > 0.01)` — prevents false alerts during idle/zero-traffic periods by requiring both >5% 5xx rate and >0.01 req/s total traffic.

### Rubric Audit & Known Gaps
- **Container CPU Panel (`container_cpu_usage_seconds_total`)**: Resolved via secure kubelet `/metrics/cadvisor` scraping (`kubernetes-cadvisor` job with `ClusterRole/prometheus-cadvisor-reader`). Verified that `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))` returns live data and renders in Panel 5.
- **Pod Availability Panel (`kube-state-metrics`)**: `kube-state-metrics` is not installed (`kube_pod_status_ready` is unavailable). Per the rubric (*"if kube-state-metrics is available"*), Panel 2 (`Backend Scrape Availability`) uses `up{job="bookstore-backend"}` to measure Prometheus scrape target reachability (`1` = `UP`, `0` = `DOWN`), rather than Kubernetes Pod `Ready` status.
- **HPA (`k8s/08-hpa.yaml`)**: Not required by the Q1 rubric (0 marks) and `metrics-server` is not installed (`v1beta1.metrics.k8s.io` absent), so `k8s/08-hpa.yaml` was left empty.
- **Alert Firing Demo**: Verified in a controlled temporary test (`vector(20)` / `vector(1)` with `for: 2m` and `($A > 5) && ($B > 0.01)`), transitioning `Normal` → `Pending` → `Firing` (`evidence/09-grafana-alert-firing.png`, `evidence/09b-grafana-alert-firing-detail.png`), then restored to the live `http_requests_total` rule and verified back in `Normal` state (`evidence/08b-grafana-alert-rule-detail.png`).

---

## 6. Accessing Services (`kubectl port-forward`)

Run each command in a separate terminal:

| Service | Command | Local URL |
|---|---|---|
| **Frontend (Bookstore UI)** | `kubectl port-forward -n bookstore svc/frontend 18080:80` | `http://localhost:18080` |
| **Prometheus UI** | `kubectl port-forward -n monitoring svc/prometheus 19090:9090` | `http://localhost:19090` |
| **Grafana UI** | `kubectl port-forward -n monitoring svc/grafana 13000:3000` | `http://localhost:13000` |

*(For Grafana login, retrieve the admin username from `grafana-admin-secret` in namespace `monitoring` or local `.env.grafana`.)*

---

## 7. Verification & Troubleshooting Commands

```bash
# Check workloads, services, and PVC status
kubectl get pods,svc -n bookstore
kubectl get pvc -n bookstore
kubectl get pods,svc -n monitoring

# Validate Prometheus config inside Pod
kubectl exec deployment/prometheus -n monitoring -- promtool check config /etc/prometheus/prometheus.yml

# Check backend health and metrics directly from inside cluster
kubectl exec deployment/backend -n bookstore -- node -e "fetch('http://backend.bookstore.svc.cluster.local:3000/health').then(r=>r.text()).then(console.log)"
kubectl exec deployment/backend -n bookstore -- node -e "fetch('http://frontend.bookstore.svc.cluster.local/api/books').then(r=>r.text()).then(console.log)"

# Inspect pod logs
kubectl logs deployment/db -n bookstore --tail=30
kubectl logs deployment/backend -n bookstore --tail=30
kubectl logs deployment/prometheus -n monitoring --tail=30
kubectl logs deployment/grafana -n monitoring --tail=30
```

If KIND hits Docker Hub `429 Too Many Requests` when pulling images, import locally built/pulled `linux/amd64` images into KIND `containerd` (for example with `docker save --platform linux/amd64 <image> | docker exec -i ssed-control-plane ctr --namespace=k8s.io images import -`).

---

## 8. Evidence Artifacts

Captured outputs and live UI screenshots are stored in `evidence/`:
- `evidence/01-k8s-pods-services.txt` — Verbatim `kubectl get pods,svc` output for `bookstore` and `monitoring`.
- `evidence/02-k8s-pvc-bound.txt` — Verbatim `kubectl get pvc -n bookstore` and `kubectl get pv` showing `postgres-pvc` `Bound`.
- `evidence/03-frontend-books-catalogue.png` — Live application in Chrome (`localhost:18080`) displaying the two PostgreSQL books.
- `evidence/04-frontend-demo-order.png` — Live demo order submission confirmation (`Demo order accepted`).
- `evidence/05-prometheus-targets.png` — Prometheus Targets UI (`localhost:19090/targets`) showing `bookstore-backend`, `kubernetes-cadvisor`, and `prometheus` all `UP`.
- `evidence/06-grafana-dashboard.png` — Grafana **Online Bookstore Monitoring** dashboard (`localhost:13000`) displaying all 6 panels (including `Container CPU Usage (bookstore)`) with live metrics.
- `evidence/07-grafana-prometheus-datasource.png` — Provisioned Prometheus datasource health test (`Successfully queried the Prometheus API.`).
- `evidence/08-grafana-alert-rule.png` & `evidence/08b-grafana-alert-rule-detail.png` — Provisioned Grafana alert rule list and rule detail showing restored `Normal` evaluation state, `30s` interval, and live PromQL/Math condition.
- `evidence/09-grafana-alert-firing.png` & `evidence/09b-grafana-alert-firing-detail.png` — Controlled alert demonstration showing the rule reaching `Firing` after the `2m` pending window before restoration.

# SSED (AI316B) End-Semester Examination — Project Submission (Set A)

**Student Name:** `<YOUR_NAME>`  
**University Roll Number:** `<YOUR_ROLL_NUMBER>`  
**Course:** Software Systems Engineering & Deployment (AI316B)  
**Forked GitHub Repository:** https://github.com/Mahijindal321/SSED-ESE-Set-A  
**Pull Request URL:** `<PULL_REQUEST_URL>`

---

## 1. Project Title and Objective

**Project Title:** Containerized Deployment and Observability of an Online Bookstore on Kubernetes

**Objective:**
- Containerize a three-tier **Online Bookstore** full-stack application (React/Vite frontend, Node.js/Express REST API backend, PostgreSQL database) using optimized Docker images.
- Deploy the application to Kubernetes using standard manifests in a dedicated `bookstore` Namespace with persistent storage, ConfigMap/Secret configuration, Service DNS discovery, resource requests/limits, health probes, NodePort/Ingress exposure, and horizontal autoscaling.
- Instrument and monitor the deployed backend with **Prometheus** and **Grafana**, build the **Online Bookstore Monitoring** dashboard, and configure a **Grafana alert rule** for elevated HTTP `5xx` error rates with false-alert protection.

---

## 2. Project Description and Technologies Used

The **Online Bookstore** allows university students to browse available books, view individual book details, and place demo orders. The backend persists book catalog entries in PostgreSQL and exposes Prometheus metrics at `/metrics`.

| Layer / Tool | Technology | Purpose |
|---|---|---|
| **Frontend** | React 18, Vite 5, Nginx 1.27 Alpine | Catalog UI, book details view, demo order submission, static serving & `/api/` reverse proxy |
| **Backend** | Node.js 20 Alpine, Express 4, `pg`, `prom-client` | REST API (`/api/books`, `/api/books/:id`, `/api/orders`, `/health`, `/metrics`, `/api/simulate-error`) |
| **Database** | PostgreSQL 16 Alpine | Persistent relational storage (`books` table with automatic schema init and seed data) |
| **Containerization** | Docker, Multi-stage Dockerfile, Docker Compose | Reproducible image builds and full local verification stack |
| **Orchestration** | Kubernetes (`apps/v1`, `v1`, `networking.k8s.io/v1`, `autoscaling/v2`) | Production-style deployment, service discovery, persistence, scaling, and ingress |
| **Monitoring** | Prometheus (`prom/prometheus:v2.55.1`) | Scraping `/metrics` and evaluating PromQL time-series queries |
| **Visualization & Alerting** | Grafana (`grafana/grafana:11.3.0`) | Dashboards and unified alerting for HTTP `5xx` error rate |

---

## 3. System Architecture and Working Flow

```text
                    +-------------------------------+
                    |        Client / Browser       |
                    +---------------+---------------+
                                    |
         +--------------------------+--------------------------+
         | (Docker: :8080 / K8s NodePort :30080 / Ingress /)   |
         v                                                     |
+--------+---------+        /api/, /health, /metrics           |
| Frontend (Nginx) +----------------------------------+        |
+------------------+                                  v        |
                                             +--------+--------+
                                             | Backend (Node)  |
                                             |   Port 3000     |
                                             +---+---------+---+
                                                 |         ^
        Service DNS: db.bookstore.svc.cluster.local:5432   | Scrape /metrics (15s)
                                                 v         |
                                        +--------+---+   +-+-----------+
                                        | PostgreSQL |   | Prometheus  |
                                        |  (PVC 1Gi) |   |  Port 9090  |
                                        +------------+   +------+------+
                                                                ^
                                                                | PromQL Data Source
                                                         +------+------+
                                                         |   Grafana   |
                                                         |  Port 3001  |
                                                         | / K8s 30300 |
                                                         +-------------+
```

**Working Flow:**
1. A user accesses the React SPA served by **Nginx** (`frontend`).
2. Browser requests to `/api/books`, `/api/books/:id`, and `/api/orders` are sent to the same origin and proxied by Nginx (`frontend/nginx.conf`) to `http://backend:3000` (which resolves via Docker network DNS or Kubernetes Service DNS in the `bookstore` Namespace).
3. The **Express backend** (`backend/src/server.js`) queries **PostgreSQL** (`db:5432` in Compose or `db.bookstore.svc.cluster.local:5432` in Kubernetes) using `DATABASE_URL` assembled from ConfigMap and Secret values.
4. Every HTTP response updates the `http_requests_total` Prometheus counter (labeled by `method`, `route`, `status_code`) and `http_request_duration_seconds` histogram.
5. **Prometheus** scrapes `GET /metrics` every 15 seconds.
6. **Grafana** queries Prometheus to render the **Online Bookstore Monitoring** dashboard and evaluates the `High HTTP 5xx Error Rate - Online Bookstore` alert rule every 1 minute.

---

## 4. Frontend, Backend, and PostgreSQL Details

### Frontend (`frontend/`)
- **Entry & UI (`frontend/src/main.jsx`, `frontend/src/style.css`):** Fetches `/api/books` using `import.meta.env.VITE_API_URL ?? ''`, renders the book grid, supports **View details** (`GET /api/books/:id`) and **Place demo order** (`POST /api/orders`), and displays an inline confirmation banner with the generated `orderId`.
- **Nginx Proxy (`frontend/nginx.conf`):** Serves static files from `/usr/share/nginx/html` on port `80` with SPA fallback (`try_files $uri $uri/ /index.html`) and proxies `/api/`, `/health`, and `/metrics` to `http://backend:3000`.

### Backend (`backend/`)
- **Server (`backend/src/server.js`):**
  - Connects to PostgreSQL via `process.env.DATABASE_URL` (with fallback construction from `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT`, `DB_NAME`).
  - Retries `initDb()` (up to 15 attempts, 2s apart) so startup waits gracefully for PostgreSQL readiness.
  - Endpoints:
    - `GET /health` — Executes `SELECT 1` on PostgreSQL and returns `200 {"status":"ok","database":"connected"}` (or `503` if DB is unreachable).
    - `GET /api/books` — Returns all books sorted by `id`.
    - `GET /api/books/:id` — Returns a single book by numeric `id` (`400` on invalid ID, `404` if missing).
    - `POST /api/books` — Inserts a new book (`title`, `author`, `price`).
    - `POST /api/orders` — Accepts a demo order and returns `201` with `orderId`.
    - `GET /api/simulate-error` — Returns `500` intentionally for controlled Grafana 5xx alert rule verification.
    - `GET /metrics` — Exposes Prometheus metrics (`http_requests_total`, `http_request_duration_seconds`, and `prom-client` default process/Node.js metrics).

### PostgreSQL
- **Image:** `postgres:16-alpine`
- **Database:** `bookstore`
- **Table:** `books(id SERIAL PRIMARY KEY, title TEXT NOT NULL, author TEXT NOT NULL, price NUMERIC(10,2) NOT NULL DEFAULT 0, created_at TIMESTAMPTZ DEFAULT NOW())`
- **Seed Data:** Automatically seeded with 4 books (`The Kubernetes Book`, `Designing Data-Intensive Applications`, `Prometheus: Up & Running`, `Site Reliability Engineering`) when the table is empty.

---

## 5. Docker Containerization Steps and Image Names

### Backend Image (`backend/Dockerfile`)
- Base image: `node:20-alpine`
- Installs production dependencies (`npm install --omit=dev`)
- Copies `src/` and runs as non-root `USER node`
- Exposes port `3000` with `HEALTHCHECK` against `http://127.0.0.1:3000/health`
- **Image Tag:** `mahijindal/bookstore-backend:1.0.0`

### Frontend Image (`frontend/Dockerfile`)
- **Stage 1 (`builder`):** `node:20-alpine` installs dependencies and runs `npm run build` with `ARG VITE_API_URL=""`
- **Stage 2 (runtime):** `nginx:1.27-alpine` copies `/app/dist` to `/usr/share/nginx/html` and copies `nginx.conf` to `/etc/nginx/conf.d/default.conf`
- Exposes port `80` with `HEALTHCHECK` against `http://127.0.0.1:80/`
- **Image Tag:** `mahijindal/bookstore-frontend:1.0.0`

### Build and Push Commands
```bash
docker build -t mahijindal/bookstore-backend:1.0.0 ./backend
docker build -t mahijindal/bookstore-frontend:1.0.0 ./frontend

docker login
docker push mahijindal/bookstore-backend:1.0.0
docker push mahijindal/bookstore-frontend:1.0.0
```
- **Docker Hub Links:**
  - `https://hub.docker.com/r/mahijindal/bookstore-backend`
  - `https://hub.docker.com/r/mahijindal/bookstore-frontend`

---

## 6. Kubernetes Deployment Architecture and Resources

All Kubernetes manifests are located in `k8s/` and target the `bookstore` Namespace using standard Kubernetes APIs (no cloud-provider-specific resources):

| Manifest | Resource Type(s) | Key Configuration |
|---|---|---|
| `k8s/00-namespace.yaml` | `Namespace` | `bookstore` |
| `k8s/01-configmap.yaml` | `ConfigMap` | Non-sensitive DB host (`db.bookstore.svc.cluster.local`), port, DB name, app port |
| `k8s/02-secret.yaml` | `Secret` | PostgreSQL credentials (`POSTGRES_USER`, `POSTGRES_PASSWORD`, `DB_USER`, `DB_PASSWORD`) |
| `k8s/03-database-pvc.yaml` | `PersistentVolumeClaim` | `postgres-pvc`, `ReadWriteOnce`, `1Gi` |
| `k8s/04-database.yaml` | `Deployment`, `Service` (`ClusterIP`) | `db` (`postgres:16-alpine`), `Recreate` strategy, `PGDATA` subpath, `pg_isready` probes, resource requests/limits, port `5432` |
| `k8s/05-backend.yaml` | `Deployment`, `Service` (`ClusterIP`) | `backend`, `DATABASE_URL` built from ConfigMap + Secret, CPU `100m`/`500m`, Mem `128Mi`/`256Mi`, `/health` readiness & liveness probes, `prometheus.io/*` annotations, port `3000` |
| `k8s/06-frontend.yaml` | `Deployment`, `Service` (`NodePort`) | `frontend`, CPU `50m`/`200m`, Mem `64Mi`/`128Mi`, `/` probes, port `80` -> `nodePort: 30080` |
| `k8s/07-ingress.yaml` | `Ingress` (`nginx`) | Host `bookstore.local`: routes `/api`, `/health`, `/metrics` -> `backend:3000` and `/` -> `frontend:80` |
| `k8s/08-hpa.yaml` | `HorizontalPodAutoscaler` (`v2`) | Targets `backend` Deployment (`minReplicas: 1`, `maxReplicas: 5`, 70% CPU utilization) |
| `k8s/09-monitoring.yaml` | `ServiceAccount`, `ClusterRole`, `ClusterRoleBinding`, `ConfigMap`, `Deployment`, `Service` (`NodePort`) | Deploys Prometheus (`nodePort: 30090`) and Grafana (`nodePort: 30300`) inside `bookstore` |

---

## 7. ConfigMap, Secret, and PVC Explanation

- **ConfigMap (`bookstore-config` in `k8s/01-configmap.yaml`):** Stores non-sensitive runtime settings: `DB_HOST=db.bookstore.svc.cluster.local`, `DB_PORT=5432`, `DB_NAME=bookstore`, `POSTGRES_DB=bookstore`, and `PORT=3000`. Using `db.bookstore.svc.cluster.local` guarantees Kubernetes Service DNS resolution across the cluster.
- **Secret (`bookstore-secret` in `k8s/02-secret.yaml`):** Stores sensitive database credentials (`POSTGRES_USER`, `POSTGRES_PASSWORD`, `DB_USER`, `DB_PASSWORD`) as an `Opaque` Secret. Inside `k8s/05-backend.yaml`, Kubernetes injects these keys and expands `DATABASE_URL` as `postgresql://$(DB_USER):$(DB_PASSWORD)@$(DB_HOST):$(DB_PORT)/$(DB_NAME)` so credentials stay decoupled from manifests and container images.
- **PersistentVolumeClaim (`postgres-pvc` in `k8s/03-database-pvc.yaml`):** Requests `1Gi` with `ReadWriteOnce` access mode. Mounted at `/var/lib/postgresql/data` in `k8s/04-database.yaml` with `PGDATA=/var/lib/postgresql/data/pgdata` so database rows survive Pod restarts or rescheduling.

---

## 8. Prometheus Configuration and Required PromQL Queries

### Scrape Configuration (`prometheus/prometheus.yml`)
Prometheus scrapes at a `15s` interval using:
1. **`bookstore-backend` job:** Directly scrapes `backend.bookstore.svc.cluster.local:3000` at `/metrics`.
2. **`bookstore-pods` job:** Uses `kubernetes_sd_configs` (`role: pod`, namespace `bookstore`) for Pods annotated with `prometheus.io/scrape: "true"`.
3. **`kubernetes-cadvisor` job:** Scrapes kubelet `/metrics/cadvisor` endpoints for container CPU usage metrics (`container_cpu_usage_seconds_total`).
4. **Local Docker Compose (`prometheus/prometheus.docker.yml`):** Scrapes `backend:3000` at `/metrics` so all application queries work locally as well.

### Required PromQL Queries

1. **Query 1 — HTTP request rate:**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   - **Explanation:** Calculates the per-second rate of increase of `http_requests_total` over the last 5 minutes for each label combination (`method`, `route`, `status_code`), then sums them to give the total request throughput (req/s) handled by the backend.

2. **Query 2 — HTTP requests grouped by status code:**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   - **Explanation:** Aggregates cumulative `http_requests_total` counters grouped by `status_code` (e.g., `200`, `201`, `400`, `404`, `500`), showing traffic success vs. error distribution.

3. **Query 3 — CPU usage for containers in the `bookstore` namespace:**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   - **Explanation:** Sums the 5-minute per-second rate of CPU core seconds consumed by all application containers in the `bookstore` Namespace, filtering out empty container labels and Kubernetes `POD` pause containers. *(In local Docker Compose without cAdvisor, `sum(rate(process_cpu_seconds_total{job="bookstore-backend"}[5m]))` measures the Node.js backend process CPU directly.)*

---

## 9. Grafana Dashboard Details and Panels

- **Provisioning Files:** `grafana/provisioning/datasources/prometheus.yml` (datasource UID `prometheus`) and `grafana/provisioning/dashboards/dashboards.yml`
- **Exported Dashboard JSON:** `grafana/dashboards/online-bookstore-monitoring.json`
- **Dashboard Title:** `Online Bookstore Monitoring`

| Panel # | Panel Title | Visualization | PromQL Query |
|---|---|---|---|
| **1** | HTTP Request Rate Over Time | Time series (`reqps`) | `sum(rate(http_requests_total[5m]))` |
| **2** | HTTP Requests Grouped by Status Code | Time series (`bars`, legend table) | `sum by (status_code) (http_requests_total)` |
| **3** | Backend CPU Usage | Time series (`cores`) | `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))` *(plus `sum(rate(process_cpu_seconds_total{job="bookstore-backend"}[5m]))`)* |
| **4** | Backend Pod Availability / Readiness | Stat (`DOWN (0)` / `READY (1)`) | `kube_deployment_status_replicas_available{namespace="bookstore", deployment="backend"} or up{job="bookstore-backend"}` |
| **5 (Bonus)** | HTTP 5xx Error Rate (%) - Alert Threshold | Time series (`percent`, red threshold at `5%`) | `(sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.001) * 100` |

---

## 10. Grafana Alert Rule Explanation

- **Configuration File:** `grafana/provisioning/alerting/alert-rules.yml`
- **Rule Name:** `High HTTP 5xx Error Rate - Online Bookstore`
- **Evaluation Interval:** `1m` | **Pending Duration (`for`):** `2m`
- **Expressions:**
  - **Query `A` (5xx Error Percentage):**
    ```promql
    (sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.001) * 100
    ```
  - **Query `B` (Total Request Rate):**
    ```promql
    sum(rate(http_requests_total[5m])) or vector(0)
    ```
  - **Condition `C` (Math Expression):**
    ```text
    $A > 5 && $B > 0.05
    ```
- **How False Alerts Are Avoided:**
  1. `or vector(0)` prevents `No Data` errors when no `5xx` responses have occurred yet.
  2. `clamp_min(..., 0.001)` prevents division by zero during idle intervals.
  3. Requiring `$B > 0.05` (minimum traffic > 0.05 req/s) ensures an isolated error at near-zero traffic does not trigger a false-positive critical alert.
  4. `for: 2m` ensures transient spikes do not fire unless errors persist above 5% for 2 consecutive minutes.

---

## 11. Commands to Run and Test the Project

### Local Verification with Docker Compose
```bash
# Build images and start all services (db, backend, frontend, prometheus, grafana)
docker compose up -d --build
docker compose ps

# Test frontend, health check, books API, demo order, and metrics
curl -i http://localhost:8080/
curl -s http://localhost:8080/health
curl -s http://localhost:8080/api/books
curl -s http://localhost:8080/api/books/1
curl -s -X POST http://localhost:8080/api/orders -H "Content-Type: application/json" -d '{"bookIds":[1]}'
curl -s http://localhost:3000/metrics | grep http_requests_total

# Verify Prometheus target status and PromQL queries
curl -s http://localhost:9090/api/v1/targets
curl -s "http://localhost:9090/api/v1/query?query=sum(rate(http_requests_total[5m]))"
curl -s "http://localhost:9090/api/v1/query?query=sum%20by%20(status_code)%20(http_requests_total)"

# Controlled 5xx alert trigger test (run across multiple 15s scrape intervals for >2 minutes)
for i in $(seq 1 12); do curl -s http://localhost:8080/api/simulate-error > /dev/null; sleep 15; done
```

### Kubernetes Deployment and Verification
```bash
# Apply application and monitoring manifests
kubectl apply -f k8s/

# Verify Pods, Services, PVC, Ingress, and HPA
kubectl get pods -n bookstore
kubectl get svc -n bookstore
kubectl get pvc -n bookstore
kubectl get ingress -n bookstore
kubectl get hpa -n bookstore

# Optional port-forwards if accessing locally
kubectl port-forward -n bookstore svc/frontend 8080:80
kubectl port-forward -n bookstore svc/prometheus 9090:9090
kubectl port-forward -n bookstore svc/grafana 3001:3000
```

---

## 12. Application, Prometheus, and Grafana URLs

### Local Docker Compose URLs (Verified Running)
- **Online Bookstore Frontend:** `http://localhost:8080`
- **Backend Health Check:** `http://localhost:8080/health` (or `http://localhost:3000/health`)
- **Backend Books API:** `http://localhost:8080/api/books`
- **Backend Metrics:** `http://localhost:3000/metrics`
- **Prometheus UI:** `http://localhost:9090`
- **Grafana UI:** `http://localhost:3001` (Username: `admin`, Password: `admin`)

### Kubernetes Deployment URLs (After Applying `k8s/` to Your Cluster)
- **Application (NodePort):** `http://<NODE_IP>:30080` (or `<CLUSTER_APPLICATION_URL>`)
- **Application (Ingress):** `http://bookstore.local`
- **Prometheus (NodePort):** `http://<NODE_IP>:30090`
- **Grafana (NodePort):** `http://<NODE_IP>:30300`

---

## 13. Screenshots / Evidence Checklist

- [ ] `docker images` and `docker push` output showing `mahijindal/bookstore-backend:1.0.0` and `mahijindal/bookstore-frontend:1.0.0`
- [ ] `kubectl get pods -n bookstore`, `kubectl get svc -n bookstore`, `kubectl get pvc -n bookstore` output
- [ ] Online Bookstore frontend UI showing loaded book catalogue and demo order confirmation
- [ ] `GET /metrics` output from backend showing `http_requests_total` and Node.js process metrics
- [ ] Prometheus **Targets** page showing `bookstore-backend` status `UP`
- [ ] Prometheus **Graph** screenshots for Query 1, Query 2, and Query 3
- [ ] Grafana **Online Bookstore Monitoring** dashboard showing all panels with live data
- [ ] Grafana **Alert rules** page showing `High HTTP 5xx Error Rate - Online Bookstore` configuration and `Pending` / `Firing` state during controlled test

---

## 14. GitHub Repository and Pull Request Links

- **Forked Repository URL:** https://github.com/Mahijindal321/SSED-ESE-Set-A
- **Pull Request URL:** `<PULL_REQUEST_URL>`

---

## 15. Final Submission Checklist

- [x] Source code reviewed and enhanced without removing starter functionality
- [x] Multi-stage frontend Dockerfile and optimized backend Dockerfile created
- [x] `docker-compose.yml` configured and verified locally (`db`, `backend`, `frontend`, `prometheus`, `grafana`)
- [x] All Kubernetes manifests created in `k8s/` (`00` through `09`)
- [x] Prometheus scrape configurations created (`prometheus/prometheus.yml` & `prometheus/prometheus.docker.yml`)
- [x] Grafana datasource, dashboard JSON (`online-bookstore-monitoring.json`), and alert rule (`alert-rules.yml`) created and verified
- [x] `README.md` and `SUBMISSION.md` completed
- [ ] Push Docker images to Docker Hub (`docker push ...`)
- [ ] Deploy `k8s/` manifests on a live Kubernetes cluster and verify `kubectl get pods,svc,pvc -n bookstore`
- [ ] Capture and attach all required screenshots
- [ ] Fill in `<YOUR_NAME>`, `<YOUR_ROLL_NUMBER>`, `<CLUSTER_APPLICATION_URL>`, and `<PULL_REQUEST_URL>`
- [ ] Commit, push to forked GitHub repo, open Pull Request to instructor repo, and submit on Moodle

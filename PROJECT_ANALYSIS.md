# Project Analysis — Online Bookstore (SSED ESE Set A)

## 1. Application Architecture & Inventory

| Component | Tech Stack | Port | Source / Config | Purpose |
|---|---|---|---|---|
| **Frontend** | React 18 + Vite 5 served by Nginx | `80` (container), `5173` (Vite dev) | `frontend/src/main.jsx`, `frontend/nginx.conf` | Displays book catalogue (`GET /api/books`) and places demo orders (`POST /api/orders`) |
| **Backend** | Node.js + Express + `pg` + `prom-client` | `3000` | `backend/src/server.js` | REST API, PostgreSQL schema initialization/seeding, `/health`, `/metrics` |
| **Database** | PostgreSQL 16 (`postgres:16-alpine`) | `5432` | `k8s/04-database.yaml` | Stores `books` table with 2 initial seed books |

### Environment Variables
- `PORT`: Backend HTTP port (default `3000`).
- `DATABASE_URL`: PostgreSQL connection string (`postgresql://<user>:<password>@db:5432/<dbname>`).
- `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `PGDATA`: Database initialization and PVC subpath configuration.
- `VITE_API_URL`: Frontend API base URL (must default to `''` for same-origin Nginx reverse proxy in Docker/Kubernetes).

### Backend Endpoints
- `GET /health` → `200 {"status":"ok"}` (used for Kubernetes liveness & readiness probes).
- `GET /api/books` → `200` JSON array of books ordered by `id`.
- `POST /api/books` → `201` created book (returns `400` if `title`/`author` missing; `500` if `price` is non-numeric).
- `POST /api/orders` → `201 {"message":"Demo order accepted","bookIds":[...],"orderId":"ORD-..."}`.
- `GET /metrics` → Prometheus exposition format (`http_requests_total{method,route,status_code}` + default Node/process metrics).

## 2. Verified Traps & Required Fixes

1. **Frontend API URL bug (`frontend/src/main.jsx`):**
   - Starter code uses `` `${import.meta.env.VITE_API_URL || 'http://localhost:3000'}/api/books` ``.
   - Because `''` is falsy in JS, passing an empty `VITE_API_URL` still falls back to `http://localhost:3000`, which fails in Kubernetes browsers.
   - **Fix:** Change `|| 'http://localhost:3000'` to `?? ''` so requests go to `/api/...` on the same origin and Nginx proxies them to `backend:3000`.
2. **Nginx upstream resolution & `/health` proxy (`frontend/nginx.conf`):**
   - `proxy_pass http://backend:3000/api/;` requires Kubernetes Service `backend` in namespace `bookstore` to exist before Nginx starts.
   - Add `location = /health { proxy_pass http://backend:3000/health; }` so `/health` can also be checked through the frontend ingress/port-forward.
3. **Backend startup crash & DB pool resilience (`backend/src/server.js`):**
   - Starter code exits immediately (`process.exit(1)`) if Postgres isn't ready yet and has no `pool.on('error', ...)` handler.
   - **Fix:** Add `pool.on('error', (err) => console.error('Unexpected PostgreSQL pool error', err))` in `backend/src/server.js` and add a Kubernetes `initContainer` waiting for `db:5432`.
4. **PostgreSQL on PVC (`lost+found` issue):**
   - Minikube hostPath / ext4 volumes can contain a `lost+found` directory, causing `initdb` to fail if `PGDATA` points directly to the mount root.
   - **Fix:** Mount PVC at `/var/lib/postgresql/data` and set `PGDATA=/var/lib/postgresql/data/pgdata`, with `strategy: Recreate` and `replicas: 1`.
5. **5xx Alert Demo Trigger:**
   - Sending malformed JSON fails in `express.json()` before the metrics middleware, so it is not counted in `http_requests_total`.
   - Sending valid JSON with a non-numeric price (`{"title":"t","author":"a","price":"abc"}`) to `POST /api/books` triggers a PostgreSQL numeric cast error, passes through Express error middleware, and increments `http_requests_total{status_code="500"}`.
6. **Minikube Ingress on macOS Docker Driver:**
   - Ingress IP (`minikube` with Docker driver on macOS) is not directly routable without `minikube tunnel` (which requires sudo).
   - **Fix:** Configure `07-ingress.yaml` properly AND document/provide reliable `kubectl port-forward` commands for Frontend, Prometheus, and Grafana.
7. **Empty Stub Files & Missing Ignore Files:**
   - `frontend/Dockerfile`, `backend/Dockerfile`, `docker-compose.yml`, `k8s/*.yaml`, and `prometheus/prometheus.yml` are empty stubs and must all be populated.
   - Add `.gitignore`, `frontend/.dockerignore`, and `backend/.dockerignore`.

## 3. Execution Plan

1. **Phase 0:** Configure git remotes/identity, enable Minikube `ingress` and `metrics-server`, archive question paper to `docs/QUESTION_PAPER_SET_A.md`.
2. **Phase 1 (Q1 Part A):** Fix frontend/backend source, write Dockerfiles & `docker-compose.yml`, smoke test locally, build/tag/push `1.0.0` images to Docker Hub, verify anonymous pull.
3. **Phase 2 (Q1 Part B):** Author `k8s/00`–`08` manifests, deploy to `bookstore` namespace, verify Pods/Services/PVC/Ingress/HPA, run connectivity and Postgres deletion persistence tests, save `evidence/q1/`.
4. **Phase 3 (Q2):** Write `prometheus/prometheus.yml` and `monitoring/` manifests (Prometheus + RBAC + kube-state-metrics + Grafana with provisioned datasource, 4-panel dashboard, and 5xx alert rule), generate traffic, verify PromQL queries, run controlled 5xx alert demo (Normal → Pending → Firing → Normal), capture screenshots and outputs in `evidence/q2/`.
5. **Phase 4:** Write `README.md`, `docs/PROMQL_QUERIES.md`, `VIVA_NOTES.md`, `MOODLE_SUBMISSION.md`, `FINAL_SUBMISSION_REPORT.md`, create submission zip outside repo, push to fork, audit everything, and prepare PR.

## 4. Rubric-to-Evidence Plan

| Question / Row | Marks | Planned Proof Artifact |
|---|---:|---|
| Q1: Dockerfiles/builds | 6 | `frontend/Dockerfile`, `backend/Dockerfile`, `evidence/q1/01-docker-build.txt` |
| Q1: Image tagging & push | 4 | `evidence/image-details.txt`, `evidence/q1/02-docker-push-pull.txt` |
| Q1: Namespace, Deployments, Services | 10 | `k8s/00-namespace.yaml`, `04-database.yaml`, `05-backend.yaml`, `06-frontend.yaml`, `evidence/q1/03-k8s-resources.txt` |
| Q1: ConfigMap & Secret | 4 | `k8s/01-configmap.yaml`, `k8s/02-secret.yaml`, `evidence/q1/03-k8s-resources.txt` |
| Q1: PVC & persistence | 4 | `k8s/03-database-pvc.yaml`, `evidence/q1/05-persistence-test.txt` |
| Q1: Ingress/NodePort & connectivity | 4 | `k8s/07-ingress.yaml`, `evidence/q1/04-connectivity-test.txt`, frontend screenshot |
| Q1: Resources & health probes | 4 | `k8s/05-backend.yaml`, `k8s/06-frontend.yaml`, `k8s/08-hpa.yaml`, `evidence/q1/06-hpa-probes.txt` |
| Q1: Demo & deployment evidence | 4 | `evidence/q1/*` + screenshots |
| Q1: Documentation | 4 | `README.md`, `PROJECT_ANALYSIS.md` |
| Q2: Metrics endpoint & instrumentation | 6 | `backend/src/server.js`, `evidence/q2/01-metrics-endpoint.txt` |
| Q2: Prometheus scrape config & target UP | 6 | `prometheus/prometheus.yml`, `monitoring/`, `evidence/q2/02-prometheus-targets.txt` + screenshot |
| Q2: 3 PromQL queries & interpretation | 8 | `docs/PROMQL_QUERIES.md`, `evidence/q2/03-promql-queries.txt` + screenshots |
| Q2: Grafana datasource & 4-panel dashboard | 15 | `grafana/online-bookstore-monitoring.json`, `monitoring/`, dashboard screenshots |
| Q2: Alert rule & controlled demo | 10 | `grafana/provisioning/alerting/`, `grafana/alert-rule-export.yaml`, `evidence/q2/04-alert-demo.txt` + screenshots |
| Q2: Documentation & evidence | 5 | `README.md`, `evidence/q2/*` |

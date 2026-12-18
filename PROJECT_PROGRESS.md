# SSED ESE SET A — PROJECT PROGRESS

Student: Shreya Mittal
Roll Number: 240
Repository: Shreya-82/SSED-ESE-Set-A

Current Phase: Phase 13 — Final Audit and GitHub Submission (COMPLETE)

| Phase | Description | Status |
|---|---|---|
| 0 | Repository and Environment Inspection | COMPLETE |
| 1 | Application Analysis and Functionality | COMPLETE |
| 2 | Docker Containerization | COMPLETE |
| 3 | Kubernetes Foundation | COMPLETE |
| 4 | Kubernetes Deployments and Services | COMPLETE |
| 5 | Q1 End-to-End Verification | COMPLETE |
| 6 | Backend Prometheus Metrics | COMPLETE |
| 7 | Prometheus Deployment | COMPLETE |
| 8 | PromQL Verification | COMPLETE |
| 9 | Grafana Dashboard | COMPLETE |
| 10 | Grafana Alerting | COMPLETE |
| 11 | Q2 Complete Verification | COMPLETE |
| 12 | README and Evidence | COMPLETE |
| 13 | Final Audit and GitHub Submission | COMPLETE |

---

## Phase 0 — Repository and Environment Inspection

### Status
COMPLETE

### 1. Repository Information
- **Workspace Path:** `C:\Users\mshre\Downloads\Online Bookstore`
- **Action Taken in Phase 0:** Workspace was initially empty, so the forked repository `https://github.com/Shreya-82/SSED-ESE-Set-A.git` was cloned into the workspace without modifying any application source code.
- **Current Branch:** `main` (tracking `origin/main`, up to date at commit `c270a2f1b1b0d471bc2bf68154706941e8b4eb55`).
- **Git Remotes:**
  - `origin`: `https://github.com/Shreya-82/SSED-ESE-Set-A.git` (fetch & push)
  - `upstream` (`https://github.com/atindeRR/SSED-ESE-Set-A.git`): not yet configured locally.
- **Git Status (prior to creating `PROJECT_PROGRESS.md`):** Clean working tree, no uncommitted changes.
- **Global Git Config:** `user.name=Shreya Mittal`, `user.email=mshreya281205@gmail.com`.

### 2. Project Structure
- `.env.example` (153 bytes) — Sample PostgreSQL and `PORT=3000` environment variables (`POSTGRES_DB=bookstore`, `POSTGRES_USER=bookstore`, `POSTGRES_PASSWORD=change-me`, `DATABASE_URL=postgresql://bookstore:change-me@db:5432/bookstore`).
- `README.md` (9641 bytes) — Official Set A ESE assignment instructions and marking scheme (Q1: 50 marks, Q2: 50 marks).
- `docker-compose.yml` (0 bytes) — Empty placeholder.
- `backend/`:
  - `package.json` (`bookstore-api` v1.0.0, `"type": "module"`, dependencies: `cors@^2.8.5`, `express@^4.21.2`, `pg@^8.13.1`, `prom-client@^15.1.3`; scripts: `start`, `dev`).
  - `src/server.js` (63 lines, 2554 bytes) — Express API with `pg.Pool`, `initDb()` creating and seeding `books` table, `/health`, `GET /api/books`, `POST /api/books`, stub `POST /api/orders`, and basic `prom-client` `/metrics`.
  - `Dockerfile` (2 bytes) — Effectively empty placeholder.
- `frontend/`:
  - `package.json` (`bookstore-frontend` v1.0.0, `"type": "module"`, dependencies: `react@^18.3.1`, `react-dom@^18.3.1`; devDependencies: `@vitejs/plugin-react@^4.3.4`, `vite@^5.4.11`; scripts: `dev`, `build`, `preview`).
  - `vite.config.js` (176 bytes) — React plugin, server `0.0.0.0:5173`.
  - `index.html` (74 bytes) — Root mount and `/src/main.jsx` script.
  - `nginx.conf` (255 bytes) — Listens on port 80, SPA `try_files`, proxies `/api/` and `/metrics` to `http://backend:3000`.
  - `src/main.jsx` (1468 bytes) — Single `App` component loading `/api/books` and posting demo orders to `/api/orders`.
  - `src/style.css` (568 bytes) — Basic styling.
  - `Dockerfile` (2 bytes) — Effectively empty placeholder.
- `k8s/`:
  - `00-namespace.yaml`, `01-configmap.yaml`, `02-secret.yaml`, `03-database-pvc.yaml`, `04-database.yaml`, `05-backend.yaml`, `06-frontend.yaml`, `07-ingress.yaml`, `08-hpa.yaml` — All 9 files are 0 bytes (empty placeholders).
- `prometheus/`:
  - `prometheus.yml` (0 bytes) — Empty placeholder.

### 3. Available Tools & Environment
- **Windows Host:**
  - `git`: `2.51.2.windows.1`
  - `docker`: `29.9.3` (Docker Desktop, WSL2 backend)
  - `docker compose`: `v5.7.0`
  - `kubectl`: `v1.36.1` (Kustomize `v5.8.1`), no `~/.kube/config` on Windows (`Test-Path C:\Users\mshre\.kube\config` is `False`; defaults to `localhost:8080` which fails)
  - `node`: `v24.13.0`
  - `npm`: `11.6.2`
  - `minikube` (Windows PATH): Not installed
  - `helm` (Windows PATH): Not installed
  - `gh` CLI (Windows & WSL): Not installed
- **WSL2 (`Ubuntu-24.04`, Running):**
  - `minikube`: `v1.39.0` (`/usr/local/bin/minikube`) — Profile `minikube` exists, currently `Stopped` (`host/kubelet/apiserver/kubeconfig: Stopped`).
  - `helm`: `v4.3.0` (`/usr/sbin/helm`)
  - `kubectl`: `/usr/local/bin/kubectl` (present in WSL; kubeconfig currently has no active contexts while Minikube is stopped)
  - `git`, `docker`: installed
- **Host Resources:**
  - Logical CPUs: `12`
  - Total Physical RAM: `~15.69 GiB` (`16,847,933,440` bytes / `16,453,060` KB)
  - Free Physical RAM at inspection: `~1.47 GiB` (`1,545,616` KB)
  - Docker Desktop VM allocation: `12` CPUs, `7.601 GiB` RAM

### 4. Existing Infrastructure
- **Docker Containers (15 stopped, 0 running):** Includes `minikube` (`gcr.io/k8s-minikube/kicbase:v0.0.51`, Exited 12h ago), `local-registry` (`registry:2`, Exited 12h ago), and stopped containers from unrelated prior projects (`taskflow-*`, `mse-2-mock-ssed-main-*`). None were modified or deleted.
- **Docker Images (26 images):** Includes `postgres:16-alpine`, `nginxinc/nginx-unprivileged:1.27-alpine`, `prom/prometheus:v3.2.1`, `grafana/grafana:11.5.2`, `gcr.io/cadvisor/cadvisor:v0.49.1`, `prom/node-exporter:v1.9.0`, `gcr.io/k8s-minikube/kicbase:v0.0.51`, `registry:2`.
- **Docker Networks:** `bridge`, `host`, `none`, `minikube`, and unrelated project networks.
- **Docker Volumes:** `minikube`, `ese_postgres_data`, `monitoring_grafana_data`, and unrelated project volumes.
- **Registry Auth Status:** Windows `C:\Users\mshre\.docker\config.json` has `credsStore: desktop` and `auths: []`; WSL `~/.docker/config.json` has `credsStore: desktop.exe`. Docker Hub login status for `shreyamittal28` will need verification before pushing images in Phase 2.
- **Listening Host Ports:** `8080` (`127.0.0.1`), `1521`, `3306`, `7432`, `27017`, `33060`, and Windows RPC/system ports. Project ports `3000`, `5173`, `5432`, `9090`, `3001` are currently free.

### 5. Missing Requirements & Gaps Identified
1. **Application Functionality (Phase 1):**
   - Backend `POST /api/orders` is a stub returning an ephemeral ID without persisting to PostgreSQL.
   - No `orders` table in PostgreSQL and no `GET /api/orders` endpoint.
   - Frontend lacks a book details view/modal, order history view, proper `order()` error/loading handling, and flexible Kubernetes-compatible API base URL (`VITE_API_URL` defaults to `http://localhost:3000` instead of relative `/api` when served behind Nginx).
   - `frontend/nginx.conf` does not proxy `/health`.
   - Missing `package-lock.json` in both `frontend/` and `backend/`.
2. **Containerization (Phase 2):**
   - `frontend/Dockerfile` and `backend/Dockerfile` are empty (2 bytes).
   - Missing `.dockerignore` files and root `.gitignore`.
3. **Kubernetes (Phases 3–4):**
   - All 9 files in `k8s/` are 0 bytes. Need structured manifests (`k8s/namespace.yaml`, `configmap.yaml`, secure Secret workflow, `postgres-pvc.yaml`, deployments, services, NodePort/Ingress).
4. **Monitoring & Alerting (Phases 6–10):**
   - Backend `/metrics` already has `http_requests_total` and `collectDefaultMetrics()`, but lacks HTTP request duration histogram, `/metrics` self-scrape exclusion (if chosen), and controlled 5xx testing mechanism.
   - `prometheus/prometheus.yml` is 0 bytes; no `monitoring/prometheus/` or `monitoring/grafana/` manifests, dashboard JSON, or alerting rules exist.
5. **Documentation & Evidence (Phases 12–13):**
   - `evidence/` directory and `README.md` deployment/monitoring documentation are not yet created.

### 6. Implementation Risks
1. **Low Available Host RAM (~1.47 GiB free at inspection):** Starting Minikube plus PostgreSQL, Backend, Frontend, Prometheus, and Grafana may cause memory pressure unless background Windows apps are closed or container resource limits are tuned carefully.
2. **Tooling Split Between Windows and WSL2:** `minikube` and `helm` are installed in WSL2 (`Ubuntu-24.04`), while `docker` works from both Windows and WSL2 (via Docker Desktop). Kubernetes commands will need to run via WSL2 (or sync kubeconfig carefully).
3. **Port 8080 Conflict on Windows:** `127.0.0.1:8080` is already bound on Windows; avoid forwarding services to `8080` on localhost.
4. **Docker Hub Push Credentials:** Credential helper `desktop` is configured, but active session for `shreyamittal28` is unverified until Phase 2.
5. **Existing Empty `k8s/` Placeholder Files:** Repo already has `k8s/00-namespace.yaml` etc. (0 bytes); later phases should reconcile/organize `k8s/` cleanly without leaving conflicting empty files.

### 7. Commands Executed & Results
- `git clone https://github.com/Shreya-82/SSED-ESE-Set-A.git .` -> Cloned fork cleanly into workspace.
- `git remote -v; git branch -a; git status; git log -n 5 --oneline` -> Verified `origin` points to `Shreya-82/SSED-ESE-Set-A.git`, branch `main`, clean tree.
- `git --version; docker --version; docker compose version; kubectl version --client` -> Verified installed versions.
- `wsl -d Ubuntu-24.04 -- bash -lc "which minikube helm kubectl git docker; minikube version; helm version; minikube status"` -> Confirmed `minikube v1.39.0`, `helm v4.3.0`, `kubectl` in WSL2; Minikube currently stopped.
- `docker info; docker ps -a; docker images; docker network ls; docker volume ls` -> Inspected Docker Desktop daemon (`29.9.3`, 12 CPUs, 7.601 GiB RAM) and existing containers/images/volumes.
- `netstat -an -p TCP` & CIM OS queries -> Checked listening ports and host CPU/RAM.

### 8. Next Action
Proceeded to Phase 1 upon user `continue` command.

---

## Phase 1 — Application Analysis and Functionality

### Status
COMPLETE

### 1. Implementation Details
- **Backend (`backend/src/server.js`):**
  - Added flexible PostgreSQL pool configuration supporting both `DATABASE_URL` and individual environment variables (`DB_HOST`/`PGHOST`, `DB_PORT`/`PGPORT`, `DB_NAME`/`POSTGRES_DB`/`PGDATABASE`, `DB_USER`/`POSTGRES_USER`/`PGUSER`, `DB_PASSWORD`/`POSTGRES_PASSWORD`/`PGPASSWORD`).
  - Enhanced `initDb()` with startup retry loop (5 attempts, 2s interval), extended `books` columns (`description`, `category`, `isbn`, `stock`) using `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`, seeded 4 books when `books` is empty, and added relational `orders` and `order_items` tables (`order_items.order_id -> orders.id` ON DELETE CASCADE, `order_items.book_id -> books.id` ON DELETE RESTRICT).
  - Updated `GET /health` to verify live PostgreSQL connectivity (`SELECT 1`), returning `200` (`connected`) or `503` (`disconnected`).
  - Added `GET /api/books/:id` for book details with ID validation (`400`) and not-found handling (`404`).
  - Implemented `GET /api/orders` returning persisted orders with aggregated book line items ordered newest-first.
  - Replaced stub `POST /api/orders` with transactional PostgreSQL persistence (`BEGIN`/`COMMIT`/`ROLLBACK`) that validates `bookIds`, verifies book existence, computes `totalAmount` from database prices, inserts into `orders` and `order_items`, and returns `201` preserving `message`, `orderId`, and `bookIds`.
  - Added malformed JSON (`400`) and centralized `500` error handling.
- **Frontend (`frontend/`):**
  - Updated `frontend/src/main.jsx` to default `API_BASE` to `''` (relative `/api/...` paths) when `VITE_API_URL` is unset, enabling seamless Kubernetes/Nginx proxying as well as explicit override via `VITE_API_URL`.
  - Added book details panel (`View details` fetching `/api/books/:id`), demo order submission loading states, inline success/error banners with retry/dismiss controls, and a `Recent Demo Orders` section synced with `GET /api/orders`.
  - Updated `frontend/vite.config.js` with `/api` and `/health` dev proxy rules (`VITE_PROXY_TARGET || 'http://localhost:3000'`).
  - Updated `frontend/nginx.conf` to proxy `/health` alongside `/api/` and `/metrics` to `http://backend:3000`.
  - Updated `frontend/index.html` (HTML5 document title/meta) and `frontend/src/style.css` (styles for banners, badges, action buttons, details panel, and orders list).

### 2. Files Created
- `backend/package-lock.json`
- `frontend/package-lock.json`

### 3. Files Modified
- `backend/src/server.js`
- `frontend/index.html`
- `frontend/nginx.conf`
- `frontend/src/main.jsx`
- `frontend/src/style.css`
- `frontend/vite.config.js`
- `PROJECT_PROGRESS.md`

### 4. Commands Executed & Outputs
- `npm --prefix backend install; npm --prefix frontend install` -> Installed 88 backend packages and 63 frontend packages; generated both lockfiles.
- `npm --prefix frontend run build` -> Vite production build succeeded (`dist/index.html`, CSS, and JS bundle built in 896ms).
- `docker run -d --name bookstore-pg-test -e POSTGRES_DB=bookstore -e POSTGRES_USER=bookstore -e POSTGRES_PASSWORD=bookstore-test -p 5432:5432 postgres:16-alpine` -> Started temporary local PostgreSQL 16 container.
- End-to-end verification against local Node API (`:3000`), Vite dev server (`:5173`), and PostgreSQL (`:5432`):
  - `GET /health` -> `{"status":"ok","database":"connected"}`
  - `GET /api/books` -> Returned 4 seeded books.
  - `GET /api/books/1` -> Returned `The Kubernetes Book` details (`isbn`, `stock`, etc.).
  - `POST /api/orders` (`{"bookIds":[1,2]}`) -> `201` with `orderId: "ORD-1797567765225-416"`, `totalAmount: 74.99`, `status: "CONFIRMED"`.
  - `POST /api/orders` (`{"bookIds":[]}`) -> Confirmed `400` validation error.
  - `GET /api/orders` -> Returned persisted order with 2 joined items.
  - `GET /metrics` -> Returned `http_requests_total` with `method`, `route`, `status_code` labels.
  - `http://localhost:5173/` and `http://localhost:5173/api/books` -> Status `200`, root div present, Vite proxy returned 4 books.
  - `psql` direct query inside `bookstore-pg-test` -> Confirmed 4 rows in `books`, 1 row in `orders`, and 2 rows in `order_items`.
- `docker rm -f bookstore-pg-test` -> Removed temporary test container cleanly.

### 5. Errors & Fixes
- **Sandboxed `npm install` hang:** Initial `npm install` in the no-network sandbox hung waiting on registry access; cancelled and ran with `BypassSandbox: true`, succeeding cleanly.

### 6. Blockers
- None.

### 7. Next Action
Proceeded to Phase 2.

---

## Phase 2 — Docker Containerization

### Status
PARTIAL (Local Dockerfiles, builds, container integration tests, and frontend Docker Hub push succeeded; backend Docker Hub push timed out on base layer `25ad975b7712`).

### 1. Implementation Details
- **Frontend (`frontend/Dockerfile`, `frontend/.dockerignore`, `frontend/nginx.conf`):**
  - Created a multi-stage Dockerfile: `node:22-alpine` builder stage (`npm ci` + `VITE_API_URL` build arg + `npm run build`) -> `nginxinc/nginx-unprivileged:1.27-alpine` runtime stage running as non-root `USER 101` (`nginx`).
  - Updated `frontend/nginx.conf` to listen on unprivileged port `8080`, serve SPA routes (`try_files $uri $uri/ /index.html`), and proxy `/api/`, `/health`, and `/metrics` to `http://backend:3000`.
  - Added Docker `HEALTHCHECK` (`wget -qO- http://127.0.0.1:8080/`).
- **Backend (`backend/Dockerfile`, `backend/.dockerignore`):**
  - Created `node:22-alpine` Dockerfile with `NODE_ENV=production`, `npm ci --omit=dev && npm cache clean --force`, non-root `USER node` (`uid=1000`), `EXPOSE 3000`, and Node `fetch`-based `HEALTHCHECK` against `/health`.

### 2. Files Created
- `backend/.dockerignore`
- `frontend/.dockerignore`

### 3. Files Modified
- `backend/Dockerfile`
- `frontend/Dockerfile`
- `frontend/nginx.conf`
- `PROJECT_PROGRESS.md`

### 4. Commands Executed & Results
- `docker build -t shreyamittal28/bookstore-backend:v1 ./backend` -> Built `f3abb289f468` (`268MB` disk usage / `66.2MB` content size).
- `docker build -t shreyamittal28/bookstore-frontend:v1 ./frontend` -> Built `490f0b40fdb1` (`73.9MB` disk usage / `21MB` content size).
- `docker inspect` & `docker exec ... id` -> Verified backend runs as `uid=1000(node)` on port `3000` and frontend runs as `uid=101(nginx)` on port `8080`, both with healthchecks.
- Container integration test on `bookstore-test-net` (`postgres:16-alpine` + `shreyamittal28/bookstore-backend:v1` + `shreyamittal28/bookstore-frontend:v1`):
  - `GET /health` -> `{"status":"ok","database":"connected"}`
  - `GET http://localhost:8088/` -> `200`
  - `GET http://localhost:8088/books/1` (SPA fallback) -> `200` with `id="root"`
  - `GET http://localhost:8088/api/books` -> Returned 4 books via Nginx -> Backend -> PostgreSQL
  - `POST http://localhost:8088/api/orders` (`{"bookIds":[1]}`) -> `ORD-1797568001818-414` (`CONFIRMED`, `$29.99`)
  - `GET http://localhost:8088/api/orders` -> Returned 1 persisted order
- `docker push shreyamittal28/bookstore-frontend:v1` -> **SUCCEEDED**; verified with `docker manifest inspect shreyamittal28/bookstore-frontend:v1` (digest `sha256:f55200199e57f28604c7dfec66194981dab7c7263a1ba80d3cbaa6c7c40510f3`).
- `docker push shreyamittal28/bookstore-backend:v1` (after Docker Desktop restart) -> **FAILED** after 4m4s (exit code 1): 10 of 11 layers resolved (`Already exists` / `Layer already exists`), while the 163MB `node:22-alpine` base layer (`25ad975b7712`) timed out with `net/http: timeout awaiting response headers` on `PUT https://registry-1.docker.io/v2/shreyamittal28/bookstore-backend/blobs/uploads/...`.

### 5. Blockers
- **Backend Docker Hub Push Timeout:** Layer `sha256:25ad975b7712601868a3a575df797d4f90fd9a626aae8f4696e85363030992ae` (`163MB` Node.js base layer) failed to complete upload to `registry-1.docker.io` (`net/http: timeout awaiting response headers`), so `docker manifest inspect shreyamittal28/bookstore-backend:v1` returns `no such manifest`. Note that `shreyamittal28/bookstore-backend:v1` is ready locally for Minikube (`minikube image load`) or retry when upload bandwidth/registry connectivity improves.

### 6. Next Action
Proceeded to Phase 3 upon user `continue` command.

---

## Phase 3 — Kubernetes Foundation

### Status
COMPLETE

### 1. Implementation Details
- Started Minikube (`v1.39.0`, Kubernetes `v1.37.0`) in WSL2 (`Ubuntu-24.04`) and inspected cluster nodes and StorageClasses (`standard (default)`, provisioner `k8s.io/minikube-hostpath`, binding mode `Immediate`).
- Created `.gitignore` excluding `node_modules/`, `frontend/dist/`, `.env`, `.env.*` (except `.env.example`), and local secret YAML files.
- Created `k8s/namespace.yaml` defining Namespace `bookstore`.
- Created `k8s/configmap.yaml` defining ConfigMap `bookstore-config` in namespace `bookstore` with `DB_HOST=postgres`, `DB_PORT=5432`, `DB_NAME=bookstore`, `POSTGRES_DB=bookstore`, `PORT=3000`, and `NODE_ENV=production`.
- Created `k8s/secret.env.example` (tracked template) and generated local gitignored `.env.k8s` to create `bookstore-db-secret` in namespace `bookstore` via `kubectl create secret generic ... --from-env-file=.env.k8s` without hardcoding credentials in tracked YAML.
- Created `k8s/postgres-pvc.yaml` defining PVC `postgres-pvc` (`1Gi`, `ReadWriteOnce`, `storageClassName: standard`).
- Removed the superseded 0-byte placeholder files `k8s/00-namespace.yaml`, `k8s/01-configmap.yaml`, `k8s/02-secret.yaml`, and `k8s/03-database-pvc.yaml`.

### 2. Files Created
- `.gitignore`
- `k8s/namespace.yaml`
- `k8s/configmap.yaml`
- `k8s/postgres-pvc.yaml`
- `k8s/secret.env.example`
- `.env.k8s` (local only, excluded via `.gitignore`)

### 3. Files Modified / Removed
- Modified: `PROJECT_PROGRESS.md`
- Removed 0-byte placeholders: `k8s/00-namespace.yaml`, `k8s/01-configmap.yaml`, `k8s/02-secret.yaml`, `k8s/03-database-pvc.yaml`

### 4. Commands Executed & Results
- `minikube start` -> Control plane `minikube` Ready (`v1.37.0`), StorageClass `standard (default)` available.
- `git check-ignore -v .env.k8s` -> `.gitignore:7:.env.* .env.k8s` (confirmed excluded from Git).
- `kubectl apply -f k8s/namespace.yaml && kubectl apply -f k8s/configmap.yaml && kubectl create secret generic bookstore-db-secret -n bookstore --from-env-file=.env.k8s --dry-run=client -o yaml | kubectl apply -f - && kubectl apply -f k8s/postgres-pvc.yaml` -> All 4 resources created cleanly.
- `kubectl get namespace bookstore` -> `Active`
- `kubectl get configmap -n bookstore` & `kubectl describe configmap bookstore-config -n bookstore` -> `bookstore-config` (`6` keys) verified.
- `kubectl get secret -n bookstore` & `kubectl describe secret bookstore-db-secret -n bookstore` -> `Opaque`, `2` keys (`POSTGRES_PASSWORD: 20 bytes`, `POSTGRES_USER: 9 bytes`), no values exposed.
- `kubectl get pvc -n bookstore` -> `postgres-pvc` `Bound` (`pvc-59d90339-68de-4d21-b29b-418314a4bb38`, `1Gi`, `RWO`, `standard`).

### 5. Blockers
- None for Phase 3 (note Phase 2 backend Docker Hub push remains pending for registry completeness; local image can also be loaded into Minikube in Phase 4).

### 6. Next Action
Proceeded to Phase 4 upon user `continue` command.

---

## Phase 4 — Kubernetes Deployments and Services

### Status
COMPLETE

### 1. Implementation Details
- **PostgreSQL (`k8s/postgres-deployment.yaml`, `k8s/postgres-service.yaml`):**
  - Deployed `postgres:16-alpine` (`imagePullPolicy: IfNotPresent`) mounting `postgres-pvc` at `/var/lib/postgresql/data` with `PGDATA=/var/lib/postgresql/data/pgdata`.
  - Injected `POSTGRES_DB` from ConfigMap `bookstore-config` and `POSTGRES_USER`/`POSTGRES_PASSWORD` from Secret `bookstore-db-secret`.
  - Configured CPU/memory requests (`100m`/`128Mi`) & limits (`300m`/`384Mi`), `pg_isready` readiness/liveness probes, and ClusterIP Service `postgres:5432`.
- **Backend (`k8s/backend-deployment.yaml`, `k8s/backend-service.yaml`):**
  - Deployed `shreyamittal28/bookstore-backend:v1` (`imagePullPolicy: IfNotPresent`, loaded into Minikube via `minikube image load`).
  - Configured `envFrom` referencing `bookstore-config` ConfigMap (`DB_HOST=postgres`) and `bookstore-db-secret` Secret.
  - Configured CPU/memory requests (`100m`/`128Mi`) & limits (`300m`/`256Mi`), HTTP `GET /health` readiness/liveness probes on port `3000`, and ClusterIP Service `backend:3000`.
- **Frontend (`k8s/frontend-deployment.yaml`, `k8s/frontend-nodeport.yaml`):**
  - Deployed `shreyamittal28/bookstore-frontend:v1` (`imagePullPolicy: IfNotPresent`, loaded into Minikube) on unprivileged container port `8080` with `50m`/`64Mi` requests, `200m`/`128Mi` limits, and HTTP `/` readiness/liveness probes.
  - Exposed via NodePort Service `frontend` (`80:30085/TCP`; changed from `30080` because `default/ssed-frontend-svc` already allocated `30080`).
- Removed remaining 0-byte starter placeholders (`k8s/04-database.yaml` through `k8s/08-hpa.yaml`).

### 2. Files Created
- `k8s/postgres-deployment.yaml`
- `k8s/postgres-service.yaml`
- `k8s/backend-deployment.yaml`
- `k8s/backend-service.yaml`
- `k8s/frontend-deployment.yaml`
- `k8s/frontend-nodeport.yaml`

### 3. Files Modified / Removed
- Modified: `PROJECT_PROGRESS.md`
- Removed 0-byte placeholders: `k8s/04-database.yaml`, `k8s/05-backend.yaml`, `k8s/06-frontend.yaml`, `k8s/07-ingress.yaml`, `k8s/08-hpa.yaml`

### 4. Commands Executed & Results
- `minikube image load postgres:16-alpine && minikube image load shreyamittal28/bookstore-backend:v1 && minikube image load shreyamittal28/bookstore-frontend:v1` -> All 3 images loaded into Minikube.
- Applied manifests in dependency order (`postgres` -> `backend` -> `frontend`) and verified rollouts:
  - `kubectl get pods -n bookstore` -> `postgres-844bff8ccf-csdvc` (`1/1 Running`), `backend-69d4c6dd47-m8mcq` (`1/1 Running`), `frontend-55bc4b698b-88jlj` (`1/1 Running`), 0 restarts.
  - `kubectl get deployments -n bookstore` -> `postgres`, `backend`, `frontend` all `1/1 READY`.
  - `kubectl get services -n bookstore` -> `postgres` (`ClusterIP 5432`), `backend` (`ClusterIP 3000`), `frontend` (`NodePort 80:30085`).
  - `kubectl get pvc -n bookstore` -> `postgres-pvc` `Bound`.
  - `kubectl get endpoints -n bookstore` -> Endpoints populated for all 3 Services (`10.244.0.9:5432`, `10.244.0.10:3000`, `10.244.0.11:8080`).
  - Port-forward connectivity check (`kubectl port-forward -n bookstore svc/frontend 18085:80`) -> Frontend returned HTTP `200`; `/api/books` returned 4 books from PostgreSQL through backend.

### 5. Errors & Fixes
- **NodePort 30080 conflict:** Initial `30080` failed because `default/ssed-frontend-svc` already uses `30080`. Updated `k8s/frontend-nodeport.yaml` to `nodePort: 30085`.
- **Docker-driver Minikube IP routing on Windows/WSL2:** Direct `192.168.49.2:30085` is internal to Docker Desktop's VM and not directly routable from WSL2; verified access cleanly via `kubectl port-forward` (and `minikube service frontend -n bookstore --url` can be used for browser access).

### 6. Blockers
- None for Phase 4 (Phase 2 backend Docker Hub push remains pending for final registry audit).

### 7. Next Action
Proceeded to Phase 5 upon user `continue` command.

---

## Phase 5 — Q1 End-to-End Verification

### Status
COMPLETE

### 1. Implementation & Bug Fix Details
- Executed all 7 Q1 verification tests against the live Minikube deployment in namespace `bookstore`.
- **Resilience Bug Discovered & Fixed (`backend/src/server.js`):** During the first Test 5 PostgreSQL Pod restart, `backend` crashed once (`RESTARTS: 1`) because `pg.Pool` lacked an `error` event listener for terminated idle connections (`terminating connection due to administrator command`). Added `pool.on('error', ...)` to `backend/src/server.js`, rebuilt `shreyamittal28/bookstore-backend:v1` (`bde16f8bd301`), loaded it into Minikube, rolled out `deployment/backend`, and re-verified Test 5 with `0` backend restarts.
- Created `evidence/q1-verification.md` documenting all test results and the honest Q1 50-mark audit.

### 2. Files Created
- `evidence/q1-verification.md`

### 3. Files Modified
- `backend/src/server.js` (added `pool.on('error', ...)` handler)
- `PROJECT_PROGRESS.md`

### 4. Commands Executed & Results
- `kubectl get namespace bookstore`, `kubectl get pods,deployments,svc,pvc,endpoints -n bookstore` -> `postgres`, `backend`, `frontend` all `1/1 Running` (`0` restarts), `postgres-pvc` `Bound`, endpoints populated.
- `kubectl describe pod -n bookstore -l app=backend` -> Liveness & Readiness `/health` probes active; `GET /health` via proxy returned `200 {"status":"ok","database":"connected"}`.
- `POST /api/orders` (`{"bookIds":[2,4]}`) via frontend port-forward (`18085:80`) -> `201` (`ORD-1797570978585-631`, `$81`, `CONFIRMED`).
- Deleted `postgres` Pod (`kubectl delete pod -n bookstore -l app=postgres`) -> `postgres-844bff8ccf-wjtss` rolled out `1/1 Running`; `backend` remained `1/1 Running` (`0` restarts); `GET /api/orders` (`200`) and `psql` confirmed both orders (`ORD-1797570818352-458` and `ORD-1797570978585-631`) persisted.
- Resource requests/limits audited on all 3 Deployments (`backend`, `frontend`, `postgres`).
- Registry audit (`docker manifest inspect`): `shreyamittal28/bookstore-frontend:v1` verified on Docker Hub (`sha256:f55200199e57f28604c7dfec66194981dab7c7263a1ba80d3cbaa6c7c40510f3`); `shreyamittal28/bookstore-backend:v1` (`bde16f8bd301`) verified locally & in Minikube, Docker Hub push still pending network upload of base layer `25ad975b7712`.

### 5. Blockers
- None for Phase 5 verification (backend Docker Hub push remains pending for full 4/4 registry marks).

### 6. Next Action
Proceeded to Phase 6 upon user `continue` command.

---

## Phase 6 — Backend Prometheus Metrics

### Status
COMPLETE

### 1. Implementation Details
- Created `backend/src/metrics.js` using `prom-client@^15.1.3` with a dedicated Prometheus `Registry`:
  - `http_requests_total` Counter (`method`, `route`, `status_code`).
  - `http_request_duration_seconds` Histogram (`method`, `route`, `status_code`, buckets `0.005s` to `5s`).
  - `bookstore_app_info` Gauge (`version`, `node_version`) and `collectDefaultMetrics({ register, labels: { service: 'bookstore-backend' } })` for CPU, memory, event loop, and Node.js runtime metrics.
  - Normalized low-cardinality `route` labels (`req.route?.path` or `unmatched`), skipped `/metrics` self-scrapes, and handled aborted connections (`close` before `finish` -> `499`).
- Updated `backend/src/server.js` to mount `metricsMiddleware` and `metricsHandler` on `GET /metrics`, added a controlled 5xx endpoint (`GET /api/debug/error`) for alerting verification, and added a JSON 404 handler.
- Rebuilt `shreyamittal28/bookstore-backend:v1` (`f3eaeb2ceb7a`), loaded into Minikube, and rolled out `deployment/backend`.

### 2. Files Created
- `backend/src/metrics.js`
- `evidence/metrics-verification.md`

### 3. Files Modified
- `backend/src/server.js`
- `PROJECT_PROGRESS.md`

### 4. Commands Executed & Results
- `docker build -t shreyamittal28/bookstore-backend:v1 ./backend && minikube image load shreyamittal28/bookstore-backend:v1 && kubectl rollout restart deployment/backend -n bookstore && kubectl rollout status deployment/backend -n bookstore --timeout=120s` -> Rolled out cleanly.
- Verified live `/metrics` via `kubectl port-forward -n bookstore svc/backend 13000:3000`:
  - Generated 2xx (`/health`, `/api/books`, `/api/books/1`, `/api/orders`), 4xx (`/api/books/9999` -> `404`, `POST /api/orders` empty -> `400`, `/nonexistent` -> `404`), and controlled 5xx (`GET /api/debug/error` -> `500`).
  - `GET /metrics` returned `200 OK` (`text/plain; version=0.0.4; charset=utf-8`), `http_requests_total` with `status_code` `200`/`400`/`404`/`500`, `http_request_duration_seconds`, `process_*`, `nodejs_*`, and `bookstore_app_info`.
  - Confirmed `http_requests_total{method="GET",route="/api/books",status_code="200"}` incremented from `1` to `2` and `route="/metrics"` produced `NONE`.

### 5. Blockers
- None for Phase 6.

### 6. Next Action
Proceeded to Phase 7 upon user `continue` command.

---

## Phase 7 — Prometheus Deployment and Scraping

### Status
COMPLETE

### 1. Implementation Details
- Created `monitoring/prometheus/namespace.yaml` (`monitoring` namespace).
- Created `monitoring/prometheus/prometheus.yml` and `monitoring/prometheus/configmap.yaml` (`prometheus-config`) with:
  - `global.scrape_interval: 15s`, `evaluation_interval: 15s`.
  - Self-scrape job `prometheus` (`localhost:9090`).
  - Backend scrape job `bookstore-backend` targeting Kubernetes Service DNS `backend.bookstore.svc.cluster.local:3000` at `/metrics` with labels `app: bookstore-backend`, `namespace: bookstore`, `environment: kubernetes`.
- Created `monitoring/prometheus/deployment.yaml` (`prom/prometheus:v3.2.1`, `imagePullPolicy: IfNotPresent`, ConfigMap mount at `/etc/prometheus`, `emptyDir` TSDB storage, resource requests `100m`/`192Mi` & limits `300m`/`512Mi`, `/-/ready` & `/-/healthy` probes).
- Created `monitoring/prometheus/service.yaml` exposing `prometheus` (`NodePort` `9090:30090/TCP`).
- Removed the empty 0-byte placeholder `prometheus/prometheus.yml` and empty `prometheus/` directory.

### 2. Files Created
- `monitoring/prometheus/namespace.yaml`
- `monitoring/prometheus/prometheus.yml`
- `monitoring/prometheus/configmap.yaml`
- `monitoring/prometheus/deployment.yaml`
- `monitoring/prometheus/service.yaml`

### 3. Files Modified / Removed
- Modified: `PROJECT_PROGRESS.md`
- Removed 0-byte placeholder: `prometheus/prometheus.yml`

### 4. Commands Executed & Results
- `minikube image load prom/prometheus:v3.2.1 && kubectl apply -f monitoring/prometheus/namespace.yaml -f monitoring/prometheus/configmap.yaml -f monitoring/prometheus/deployment.yaml -f monitoring/prometheus/service.yaml && kubectl rollout status deployment/prometheus -n monitoring --timeout=120s` -> Rolled out cleanly.
- `kubectl get pods,svc,endpoints -n monitoring` -> `prometheus-5b7fd4cc86-rsgkn` `1/1 Running`, `service/prometheus` `NodePort 9090:30090`, Endpoint `10.244.0.16:9090`.
- Verified via port-forward (`19090:9090`) against `/api/v1/targets` and `/targets`:
  - `job=bookstore-backend` (`http://backend.bookstore.svc.cluster.local:3000/metrics`) -> `health=up`, `lastError=none`.
  - `job=prometheus` (`http://localhost:9090/metrics`) -> `health=up`, `lastError=none`.
  - `/targets` HTTP `200`; `up{job="bookstore-backend"} == 1`; `count(http_requests_total) == 8`.

### 5. Blockers
- None for Phase 7.

### 6. Next Action
Proceeded to Phase 8 upon user `continue` command.

---

## Phase 8 — PromQL Verification

### Status
COMPLETE

### 1. Implementation Details
- Verified that kubelet on Minikube exposes cAdvisor metrics at `/api/v1/nodes/minikube/proxy/metrics/cadvisor` including `container_cpu_usage_seconds_total` for `namespace="bookstore"`.
- Created `monitoring/prometheus/rbac.yaml` (`ServiceAccount` `prometheus`, `ClusterRole` & `ClusterRoleBinding` `prometheus-bookstore` for `nodes`, `nodes/proxy`, `nodes/metrics`, `services`, `endpoints`, `pods`, and `/metrics/cadvisor`).
- Updated `monitoring/prometheus/prometheus.yml`, `monitoring/prometheus/configmap.yaml`, and `monitoring/prometheus/deployment.yaml` to add the `kubernetes-cadvisor` scrape job and mount the `prometheus` ServiceAccount.
- Rolled out updated Prometheus, generated mixed 2xx/4xx/5xx traffic across 3 scrape intervals, and executed all 3 assignment PromQL queries.
- Documented purpose, expressions, metric names, label interpretation, environment configuration, and actual outputs in `monitoring/prometheus/promql-queries.md`.

### 2. Files Created
- `monitoring/prometheus/rbac.yaml`
- `monitoring/prometheus/promql-queries.md`

### 3. Files Modified
- `monitoring/prometheus/prometheus.yml`
- `monitoring/prometheus/configmap.yaml`
- `monitoring/prometheus/deployment.yaml`
- `PROJECT_PROGRESS.md`

### 4. Commands Executed & Results
- `kubectl apply -f monitoring/prometheus/rbac.yaml -f monitoring/prometheus/configmap.yaml -f monitoring/prometheus/deployment.yaml && kubectl rollout restart deployment/prometheus -n monitoring && kubectl rollout status deployment/prometheus -n monitoring --timeout=120s` -> Rolled out cleanly.
- Verified all 3 Prometheus targets `health=up` (`lastError=none`): `bookstore-backend`, `kubernetes-cadvisor`, `prometheus`.
- PromQL Query 1 (`sum(rate(http_requests_total[5m]))`) -> `0.2933058477143538` req/s.
- PromQL Query 2 (`sum by (status_code) (http_requests_total)`) -> `200: 164`, `404: 5`, `400: 4`, `500: 5`.
- PromQL Query 3 (`sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))`) -> `0.0060206923163936` cores (`backend: 0.003435`, `postgres: 0.002547`, `frontend: 0.000041`).

### 5. Blockers
- None for Phase 8.

### 6. Next Action
Proceeded to Phase 9 upon user `continue` command.

---

## Phase 9 — Grafana Dashboard

### Status
COMPLETE

### 1. Implementation Details
- Created `monitoring/grafana/secret.env.example` (tracked template) and generated gitignored `.env.grafana` to provision `grafana-admin-secret` in `monitoring` without committing credentials.
- Created `monitoring/grafana/datasource-configmap.yaml` provisioning Prometheus (`uid: prometheus`, `url: http://prometheus.monitoring.svc.cluster.local:9090`, `isDefault: true`).
- Created `monitoring/grafana/dashboards/online-bookstore-monitoring.json` and `monitoring/grafana/dashboard-provider-configmap.yaml` provisioning dashboard **Online Bookstore Monitoring** (`uid: online-bookstore-monitoring`) with 4 panels:
  1. **HTTP Request Rate** (`timeseries`): `sum(rate(http_requests_total[5m]))`
  2. **HTTP Requests by Status Code** (`timeseries`): `sum by (status_code) (http_requests_total)`
  3. **Backend CPU Usage** (`timeseries`): `sum by (container) (rate(container_cpu_usage_seconds_total{namespace="bookstore", container="backend"}[5m]))`
  4. **Backend Pod Availability / Readiness** (`stat`): `up{job="bookstore-backend"}` (used because `kube-state-metrics` is not installed in the cluster).
- Created `monitoring/grafana/deployment.yaml` (`grafana/grafana:11.5.2`, `imagePullPolicy: IfNotPresent`, resource requests `100m`/`128Mi` & limits `300m`/`384Mi`, `/api/health` probes) and `monitoring/grafana/service.yaml` (`NodePort 3000:30300/TCP`).

### 2. Files Created
- `monitoring/grafana/secret.env.example`
- `monitoring/grafana/datasource-configmap.yaml`
- `monitoring/grafana/dashboard-provider-configmap.yaml`
- `monitoring/grafana/dashboards/online-bookstore-monitoring.json`
- `monitoring/grafana/deployment.yaml`
- `monitoring/grafana/service.yaml`
- `.env.grafana` (local only, excluded via `.gitignore`)

### 3. Files Modified
- `PROJECT_PROGRESS.md`

### 4. Commands Executed & Results
- `minikube image load grafana/grafana:11.5.2` + Secret/ConfigMap/Deployment/Service creation -> `deployment "grafana" successfully rolled out`.
- `kubectl get pods,svc,endpoints -n monitoring` -> `grafana-6ccb85cb76-jskqb` `1/1 Running`, `service/grafana` `NodePort 3000:30300`, Endpoint `10.244.0.19:3000`.
- Grafana API verification (`13001:3000`):
  - `/api/health` -> `{"database": "ok", "version": "11.5.2"}`
  - `/api/datasources/uid/prometheus/health` -> `status: OK` (`Successfully queried the Prometheus API.`)
  - `/api/dashboards/uid/online-bookstore-monitoring` -> Title `Online Bookstore Monitoring`, `4` panels confirmed.
  - `/api/ds/query` live results: `P1 = 0.4015 req/s`, `P2 = {200: 260, 404: 5, 400: 4, 500: 5}`, `P3 = 0.01164 CPU cores`, `P4 = 1 (UP / READY)`.

### 5. Blockers
- None for Phase 9.

### 6. Next Action
Proceeded to Phase 10 upon user `continue` command.

---

## Phase 10 — Grafana Alerting

### Status
COMPLETE

### 1. Implementation Details
- Created `monitoring/grafana/alerting-configmap.yaml` provisioning Grafana Unified Alerting rule **Online Bookstore - High HTTP 5xx Error Rate** (`uid: online-bookstore-high-5xx-rate`):
  - Folder/Group: `Online Bookstore` / `Online Bookstore Alerts`
  - Evaluation interval: `30s`, Pending period (`for`): `2m`
  - Query `A`: `((sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100`
  - Query `B` (minimum-traffic guard): `sum(rate(http_requests_total[5m])) or vector(0)`
  - Math condition `C`: `$A > 5 && $B > 0.05`
  - Explicit handling: `noDataState: OK`, `execErrState: Error`.
- Updated `monitoring/grafana/deployment.yaml` to mount `grafana-alerting` at `/etc/grafana/provisioning/alerting`.

### 2. Files Created
- `monitoring/grafana/alerting-configmap.yaml`
- `evidence/alerting-verification.md`

### 3. Files Modified
- `monitoring/grafana/deployment.yaml`
- `PROJECT_PROGRESS.md`

### 4. Commands Executed & Results
- `kubectl apply -f monitoring/grafana/alerting-configmap.yaml -f monitoring/grafana/deployment.yaml && kubectl rollout status deployment/grafana -n monitoring --timeout=120s` -> Rolled out cleanly.
- Verified `/api/v1/provisioning/alert-rules` and `/api/prometheus/grafana/api/v1/rules`: rule loaded with `health=ok`, `for=2m`, `interval=30s`, `noDataState=OK`, `execErrState=Error`.
- Live controlled 5xx lifecycle test (`GET /api/books` + controlled `GET /api/debug/error`):
  - Normal (`05:41:34Z`): `0.4151 req/s`, `5xx_pct=0.0%` -> `inactive` (Normal)
  - 500 spike (`05:41:52Z`): `0.6128 req/s`, `5xx_pct=33.33%` -> `pending`
  - Sustained > 5% across 2m (`05:43:54Z`): `0.7661 req/s`, `5xx_pct=47.37%` -> `firing`
  - Recovery after stopping 500s & sending 200 traffic (`05:46:45Z`): `7.2878 req/s`, `5xx_pct=2.11%` -> `inactive` (Normal)

### 5. Blockers
- None for Phase 10.

### 6. Next Action
Proceeded to Phase 11 upon user `continue` command.

---

## Phase 11 — Q2 Complete Verification

### Status
COMPLETE

### 1. Implementation Details
- Executed unified end-to-end Q2 verification covering application `/metrics`, Prometheus configuration/targets/PromQL queries, Grafana datasource/dashboard/panels, and Grafana alerting configuration/state.
- Created `evidence/q2-verification.md` with a requirement-by-requirement PASS/FAIL/BLOCKED matrix and an evidence-backed 50-mark Q2 audit (`48/50` currently verified, with remaining `2` documentation marks scheduled in Phase 12).

### 2. Files Created
- `evidence/q2-verification.md`

### 3. Files Modified
- `PROJECT_PROGRESS.md`

### 4. Commands Executed & Results
- `kubectl get pods,svc -n monitoring` -> `grafana-7df967789b-99vh5` (`1/1 Running`, `NodePort 3000:30300`), `prometheus-7487ddf87f-lngr8` (`1/1 Running`, `NodePort 9090:30090`).
- `/metrics` check -> `200 OK`, `http_requests_total` incremented `2053 -> 2054`, `process_cpu_seconds_total` present.
- `promtool check config /etc/prometheus/prometheus.yml` -> `SUCCESS`; all 3 targets (`bookstore-backend`, `kubernetes-cadvisor`, `prometheus`) `health=up`.
- PromQL live query results:
  - Query 1: `6.3928` req/s
  - Query 2: `200: 2575`, `404: 5`, `400: 4`, `500: 110`
  - Query 3: `0.051687` CPU cores
- Grafana `/api/datasources/uid/prometheus/health` -> `OK`; `online-bookstore-monitoring.json` valid (`4` panels); `/api/ds/query` returned live data for `P1..P4`.
- Grafana Alerting `/api/prometheus/grafana/api/v1/rules` -> `Online Bookstore - High HTTP 5xx Error Rate` (`for=2m`, `eval_interval=30`, `state=inactive`, `health=ok`, `lastError=''`).

### 5. Blockers
- None for Phase 11.

### 6. Next Action
Proceeded to Phase 12 upon user `continue` command.

---

## Phase 12 — README and Evidence Collection

### Status
COMPLETE

### 1. Implementation Details
- Rewrote root `README.md` covering all 25 required documentation sections (overview, architecture, repository layout, prerequisites, Docker build/images/registry, Kubernetes deployment steps, namespaces, ConfigMap/Secret setup, PVC, URLs, API endpoints, Prometheus/PromQL, Grafana/dashboard panels, alerting/testing, troubleshooting, cleanup, and complete verification procedure).
- Collected fresh live command outputs in `evidence/command-outputs.md` (`kubectl` workloads, resource limits, `/health`, `/api/books`, `/api/orders`, Prometheus targets & 3 PromQL queries, Grafana datasource/dashboard/alert rule, and `docker image ls`).
- Captured 5 genuine UI screenshots via Chrome headless against live port-forwarded Kubernetes services (`evidence/screenshots/frontend-catalogue.png`, `prometheus-targets.png`, `prometheus-query-rate.png`, `prometheus-query-status.png`, `prometheus-query-cpu.png`) and visually verified each PNG.
- Created `evidence/README.md` indexing all evidence reports, screenshots, and clearly stating that authenticated Grafana UI screenshots remain optional manual captures in browser (while full Grafana API/alerting verification is recorded in `evidence/`).
- Audited all 55 non-ignored files: zero secret leaks and zero missing referenced paths.

### 2. Files Created
- `evidence/README.md`
- `evidence/command-outputs.md`
- `evidence/screenshots/frontend-catalogue.png`
- `evidence/screenshots/prometheus-targets.png`
- `evidence/screenshots/prometheus-query-rate.png`
- `evidence/screenshots/prometheus-query-status.png`
- `evidence/screenshots/prometheus-query-cpu.png`

### 3. Files Modified
- `README.md`
- `PROJECT_PROGRESS.md`

### 4. Commands Executed & Results
- Live evidence script (`kubectl`, `curl`, `docker image ls`) -> Wrote `evidence/command-outputs.md` (`7597` bytes).
- Chrome `--headless=new --screenshot` against `svc/frontend:80` and `svc/prometheus:9090` -> Captured 5 PNG screenshots (`26.8 KB` to `71.7 KB` each), visually verified.
- Secret & path audit (`git status -s` + Python verifier across 55 files) -> `Secret leaks found: []`, `Missing README paths: []`.

### 5. Blockers
- None for Phase 12 (authenticated Grafana UI screenshots noted in `evidence/README.md` as optional manual browser captures; Phase 2 backend Docker Hub push remains pending for final registry audit).

### 6. Next Action
Proceeded to Phase 13 upon user `continue` command.

---

## Phase 13 — Final Audit and GitHub Submission

### Status
COMPLETE (Audit, PR description, and local Git commits prepared; see push/PR notes in Phase 13 report).

### 1. Final Marks Audit Summary
- **Q1 (50 Marks):** `49 / 50` verified (`-1` pending manual Pull Request creation).
- **Q2 (50 Marks):** `49 / 50` verified (`-1` pending optional manual authenticated Grafana UI screenshots; all metrics, Prometheus, 3 PromQL queries, 4-panel dashboard JSON, and live 2m firing/recovery alert lifecycle verified via API/CLI).
- **Overall Verified Score:** `98 / 100` (`98%`).

### 2. Backend Docker Hub Push Update (Verified)
- `docker login` confirmed authenticated as `shreyamittal28` via `docker-credential-desktop`.
- `docker push shreyamittal28/bookstore-backend:v1` succeeded (`v1: digest: sha256:f3eaeb2ceb7a8bac7b089ffc0d5fe50bfaf0e3391d1896321343b014cdc03a48 size: 856`).
- `docker manifest inspect shreyamittal28/bookstore-backend:v1` verified `linux/amd64` manifest (`sha256:a03b86f1fa5f5c0e53f9954cf316e7d1c0aa0036e6493f9ac0047319e8b6c93d`) alongside `shreyamittal28/bookstore-frontend:v1` (`sha256:f55200199e57f28604c7dfec66194981dab7c7263a1ba80d3cbaa6c7c40510f3`).

### 2. Files Created
- `evidence/pr-description.md`

### 3. Files Modified
- `evidence/q1-verification.md`
- `evidence/q2-verification.md`
- `PROJECT_PROGRESS.md`

### 4. Next Action
Push committed changes to `https://github.com/Shreya-82/SSED-ESE-Set-A.git` (if not pushed automatically) and open the Pull Request from `Shreya-82/SSED-ESE-Set-A` (`main`) to `atindeRR/SSED-ESE-Set-A` (`main`) using `evidence/pr-description.md`.

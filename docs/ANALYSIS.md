# Starter Repo Analysis & Fix Plan

## Findings
- **Backend (`backend/src/server.js`, `package.json`)**: Express API on `PORT` (default `3000`) using `DATABASE_URL` (`pg.Pool`). Auto-creates and seeds `books` table in `initDb()` on startup (exits if DB unreachable). Endpoints `/health`, `/api/books`, `/api/orders` (201 JSON), and `/metrics` (`prom-client` with `collectDefaultMetrics()` + Counter `http_requests_total{method,route,status_code}`). No `package-lock.json` -> use `npm install`.
- **Frontend (`frontend/`)**: Vite+React app (`main.jsx`, `nginx.conf`). `nginx.conf` proxies `/api/` and `/metrics` to `http://backend:3000`, but lacks `/health`.

## Defects Identified
1. **Empty build/deploy files**: `backend/Dockerfile`, `frontend/Dockerfile`, `docker-compose.yml`, `prometheus/prometheus.yml`, and all 9 files in `k8s/*.yaml` are 0-1 byte empty placeholders.
2. **Frontend API URL bug (`frontend/src/main.jsx`)**: Falls back to `http://localhost:3000` when `VITE_API_URL` is unset or empty (`||`), breaking Kubernetes browser access via NodePort/Ingress/port-forward.
3. **Missing `/health` proxy (`frontend/nginx.conf`)**: Proxies `/api/` and `/metrics` to `backend:3000`, not `/health`.
4. **Missing `.dockerignore` & lockfiles**: Needed to keep Docker contexts small and use `npm install` cleanly.
5. **No K8s monitoring manifests**: Need `monitoring/` Helm values + `ServiceMonitor` for Q2.

## Fix List by File
- `backend/Dockerfile` & `backend/.dockerignore`: Pin `node:20-alpine`, `npm install --omit=dev`, non-root user, expose `3000`.
- `frontend/src/main.jsx` & `frontend/vite.config.js`: Use relative API paths (`VITE_API_URL ?? ''`) so Nginx `/api/` proxy works in K8s; add dev proxy in `vite.config.js`.
- `frontend/nginx.conf`: Add `location /health` proxy to `http://backend:3000/health`.
- `frontend/Dockerfile` & `frontend/.dockerignore`: Multi-stage `node:20-alpine` build + `nginx:1.27-alpine` runtime.
- `docker-compose.yml`: Add `db` (`postgres:16-alpine` + healthcheck), `backend`, `frontend` for local smoke testing.
- `k8s/00-namespace.yaml`..`06-frontend.yaml`: Create `bookstore` Namespace, ConfigMap (`DB_HOST`, `POSTGRES_DB`, `PORT`), Secret (`POSTGRES_USER`, `POSTGRES_PASSWORD`), PVC (`1Gi`), Postgres Deployment+ClusterIP, Backend Deployment (probes, limits, `DATABASE_URL` from ConfigMap+Secret)+ClusterIP (`http` named port), Frontend Deployment (limits)+NodePort (`30080`).
- `k8s/07-ingress.yaml` & `k8s/08-hpa.yaml`: Add standard Ingress (documented for `minikube tunnel` fallback) and HPA (enable `metrics-server` addon or remove if unsupported).
- `prometheus/prometheus.yml` & `monitoring/*`: Populate compose scrape config; add `kube-prometheus-stack` values, `ServiceMonitor`, Grafana dashboard ConfigMap/JSON, and alert rule in Q2.

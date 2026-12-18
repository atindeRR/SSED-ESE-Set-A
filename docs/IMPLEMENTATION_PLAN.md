# Implementation Plan — SSED ESE Set A: Online Bookstore Kubernetes Deployment and Monitoring

## 1. Repository Inspection Summary

- **Workspace**: `F:\Desktop\SED-ESE-Set-A` (cloned from fork `https://github.com/mukesh9555/SSED-ESE-Set-A.git`, upstream `https://github.com/atindeRR/SSED-ESE-Set-A.git`)
- **Active Branch**: `feat/bookstore-kubernetes-monitoring` (branched from `main` at `c270a2f`)
- **Application Baseline**:
  - **Frontend** (`frontend/`): React 18 + Vite 5 (`frontend/src/main.jsx`, `frontend/index.html`, `frontend/vite.config.js`, `frontend/nginx.conf`). Currently references `import.meta.env.VITE_API_URL || 'http://localhost:3000'` while `nginx.conf` proxies `/api/` and `/metrics` to `http://backend:3000`.
  - **Backend** (`backend/`): Node.js + Express (`backend/src/server.js`) using `pg` (`DATABASE_URL`), `cors`, and `prom-client` (`http_requests_total` with labels `method`, `route`, `status_code`, plus `collectDefaultMetrics()`). Exposes `GET /health`, `GET /api/books`, `POST /api/books`, `POST /api/orders`, `GET /metrics`.
  - **Database**: PostgreSQL; schema auto-created in `initDb()` (`books` table with `id`, `title`, `author`, `price`, `created_at`) and seeded with 2 books when empty.
- **Empty Starter Files**:
  - `backend/Dockerfile`, `frontend/Dockerfile`, `docker-compose.yml`
  - `k8s/00-namespace.yaml` through `k8s/08-hpa.yaml`
  - `prometheus/prometheus.yml`

---

## 2. Phased Execution Plan

### Phase 0 & 1: Inspection, Dependencies & Git Setup
- Verify installed CLI tools (`git`, `node`, `npm`, `docker`, `kubectl`, `helm`, `kind`/`minikube`, `gh`).
- Confirm fork/upstream configuration and feature branch `feat/bookstore-kubernetes-monitoring`.
- Document tool versions and project dependencies in `docs/DEPENDENCIES.md`.

### Phase 2: Local Application Hardening & Lockfiles
- Add PostgreSQL connection retry/wait logic in `backend/src/server.js` so backend waits gracefully for DB readiness.
- Normalize unmatched routes in `http_requests_total` to avoid high-cardinality label values while keeping `/health` lightweight.
- Update `frontend/src/main.jsx` so empty `VITE_API_URL` uses relative `/api/...` paths through Nginx proxy (with dev proxy fallback in `vite.config.js`), and handle order error responses cleanly.
- Generate `package-lock.json` for `backend/` and `frontend/`.

### Phase 3: Docker Containerization (Q1 Part A)
- Create `backend/Dockerfile`, `backend/.dockerignore`, `frontend/Dockerfile`, `frontend/.dockerignore`, and `docker-compose.yml`.
- Build multi-stage frontend (Vite build + Nginx) and optimized Node.js production backend images.
- Test locally via Docker / Docker Compose.
- Tag and push `<DOCKERHUB_USERNAME>/bookstore-frontend:v1` and `<DOCKERHUB_USERNAME>/bookstore-backend:v1` to Docker Hub after user login.

### Phase 4: Kubernetes Deployment (Q1 Part B)
- Populate organized Kubernetes manifests under `k8s/` (namespace `bookstore`, ConfigMap, Secret template `secret.example.yaml`, PostgreSQL Deployment/ClusterIP Service/PVC, Backend Deployment/ClusterIP Service with resource requests/limits and `/health` probes, Frontend Deployment/Service, and Ingress/NodePort).
- Create local Kubernetes Secret from template (never committed).
- Deploy to local Kubernetes cluster, verify pods/services/PVC, and test book catalogue + demo orders.

### Phase 5: Prometheus Metrics & PromQL (Q2 Part A)
- Deploy Prometheus (and kube-state-metrics / cAdvisor metrics source as needed) configured to scrape `backend.bookstore.svc.cluster.local:3000/metrics`.
- Verify target is `UP` and execute the 3 required PromQL queries:
  1. `sum(rate(http_requests_total[5m]))`
  2. `sum by (status_code) (http_requests_total)`
  3. `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))`

### Phase 6: Grafana Dashboard (Q2 Part B)
- Deploy Grafana connected to Prometheus.
- Create dashboard `Online Bookstore Monitoring` with 4 panels:
  1. HTTP Request Rate
  2. HTTP Requests by Status Code
  3. Backend CPU Usage
  4. Backend Pod Availability
- Export reproducible JSON to `monitoring/grafana/dashboards/online-bookstore-monitoring.json`.

### Phase 7: Grafana Alerting (Q2 Part C)
- Configure Grafana alert rule `BookstoreHighHTTP5xxRate` (> 5% HTTP 5xx error rate for 2 consecutive minutes, with minimum-traffic protection via `clamp_min`).
- Test using controlled HTTP 5xx traffic, capture evaluation/firing state, and restore normal operation.
- Export alert provisioning YAML under `monitoring/grafana/alerts/`.

### Phase 8 & 9: Verification, Screenshots, Documentation & PR
- Capture genuine screenshots for Q1 (`screenshots/q1/`) and Q2 (`screenshots/q2/`).
- Complete `README.md`, `docs/DEPLOYMENT_GUIDE.md`, `docs/MONITORING_GUIDE.md`, `docs/TEST_REPORT.md`, `docs/EVIDENCE_CHECKLIST.md`, and `docs/PR_DESCRIPTION.md`.
- Commit cleanly, push `feat/bookstore-kubernetes-monitoring` to fork, and open PR to upstream once user details and confirmation are provided.

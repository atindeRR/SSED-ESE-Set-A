# Pull Request — SET A ESE (AI316B): Online Bookstore Deployment & Monitoring

- **Student Name:** Abhishek Kumar Maurya
- **Roll No:** `202401100300008`

## Deployment Details
- **Cluster:** Docker Desktop Kubernetes (`docker-desktop`, Kubernetes v1.36.1)
- **Namespaces:** `bookstore` (application stack) and `monitoring` (Prometheus, `kube-state-metrics`, Grafana)

## Docker Hub Images
- **Frontend:** https://hub.docker.com/r/abhishek6387/bookstore-frontend (`abhishek6387/bookstore-frontend:1.0.0`)
- **Backend:** https://hub.docker.com/r/abhishek6387/bookstore-backend (`abhishek6387/bookstore-backend:1.0.1`, initial `1.0.0`)

## Application & Monitoring URLs
- **Online Bookstore Frontend:** http://localhost:30081 (NodePort `30081`; or `kubectl port-forward -n bookstore svc/frontend 8080:80` -> http://localhost:8080)
- **Prometheus:** http://localhost:30090 (NodePort `30090`; or `kubectl port-forward -n monitoring svc/prometheus 9090:9090` -> http://localhost:9090)
- **Grafana (`admin` / `admin`):** http://localhost:30300 (NodePort `30300`; or `kubectl port-forward -n monitoring svc/grafana 3000:3000` -> http://localhost:3000)

## Summary of Completed Tasks

### Q1 — Containerization & Kubernetes Deployment
- **Part A (Docker):** Added optimized `backend/Dockerfile` (`node:20.18-alpine3.20`, `npm install --omit=dev`, non-root `node` user) and multi-stage `frontend/Dockerfile` (`node:20.18-alpine3.20` -> `nginx:1.27.3-alpine`), `.dockerignore` files, relative `/api/` fetch + Nginx reverse proxy to `backend.bookstore.svc.cluster.local:3000`, and env-var DB config (`DATABASE_URL` or `DB_*`/`POSTGRES_*`). Built and pushed images to Docker Hub.
- **Part B (Kubernetes):** Created plain YAML manifests in `./k8s/` for namespace `bookstore`, `ConfigMap`, `Secret` (demo credentials), `postgres-pvc` (`1Gi` `Bound` on `hostpath`), `postgres`, `backend` (with `/health` readiness/liveness probes and CPU/memory requests & limits), `frontend` (NodePort `30081` + `07-ingress.yaml`). Verified `GET /api/books` (`200 OK`) and `POST /api/orders` (`201 Created`).

### Q2 — Monitoring, Dashboarding & Alerting
- **Part A (Metrics & Prometheus):** Confirmed `/metrics` exposes `http_requests_total` (`method`, `route`, `status_code`) and `process_cpu_seconds_total`; added `pg.Pool` idle `'error'` handler in `backend/src/server.js` (`1.0.1`). Deployed Prometheus (`v2.55.1`) and `kube-state-metrics` (`v2.13.0`) in `monitoring`, verified all 4 targets (`bookstore-backend`, `kubernetes-cadvisor`, `kube-state-metrics`, `prometheus`) are `up`, generated 2xx/5xx traffic, and executed all 3 PromQL queries.
- **Part B (Grafana Dashboard):** Deployed Grafana (`11.4.0`), provisioned the Prometheus datasource and `"Online Bookstore Monitoring"` dashboard with 4 panels (HTTP Request Rate Over Time, HTTP Requests by Status Code, Backend CPU Usage, Backend Pod Readiness), and exported JSON to `grafana/online-bookstore-dashboard.json`.
- **Part C (Alerting):** Provisioned `"Bookstore High 5xx Error Rate"` (`1m` evaluation interval, `2m` pending duration, `clamp_min` denominator + `> 0.05 req/s` minimum-traffic guard) in `grafana/alerting.yaml` and verified **Normal -> Pending -> Firing** transitions and recovery by temporarily scaling `postgres` to `0`.
- **Part D (Docs):** Updated `README.md`, created `screenshots/README.md` with the manual screenshot checklist, and prepared `PR_DESCRIPTION.md`.

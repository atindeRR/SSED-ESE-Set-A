# SSED (AI316B) ESE Set-A Submission — Online Bookstore Kubernetes Deployment & Monitoring

## Student Information
- **Name:** Mayank Chaudhary
- **University Roll Number:** 202401100300152
- **Program:** B.Tech
- **Branch:** CSE AI - C
- **Course:** Software System Engineering and DevOps (`AI316B`) — End Semester Examination (Set A)

---

## Published Docker Hub Images
- **Backend API:** `chaudharymayank2544/bookstore-backend:1.0.0` — https://hub.docker.com/r/chaudharymayank2544/bookstore-backend
- **Frontend UI:** `chaudharymayank2544/bookstore-frontend:1.0.0` — https://hub.docker.com/r/chaudharymayank2544/bookstore-frontend

---

## Deployment Details & Application URLs
- **Kubernetes Cluster:** Local `kind` cluster (`bookstore-cluster`, Kubernetes `v1.31.2`) configured via `kind-config.yaml`
- **Online Bookstore Frontend (NodePort `30080`):** `http://localhost:30080`
- **Bookstore API Endpoints (proxied via Nginx to `backend.bookstore.svc.cluster.local:3000`):**
  - `GET http://localhost:30080/health`
  - `GET http://localhost:30080/api/books`
  - `POST http://localhost:30080/api/orders`
  - `GET http://localhost:30080/metrics`
- **Prometheus UI (NodePort `30090`):** `http://localhost:30090`
- **Grafana UI (NodePort `30030`):** `http://localhost:30030` (Dashboard: **Online Bookstore Monitoring**)

---

## Summary of Completed Tasks

### Question 1 — Containerization & Kubernetes Deployment (50 Marks)
- Created optimized multi-stage Dockerfiles for both `frontend` (`node:20-alpine` -> `nginx:1.27-alpine`, 73.8 MB) and `backend` (`node:20-alpine` production-only, non-root `USER node`, `/health` healthcheck, 219 MB) along with `.dockerignore` files and `docker-compose.yml`.
- Built, tagged (`1.0.0` and `latest`), and pushed both images to Docker Hub and verified OCI manifests remotely.
- Implemented all Kubernetes manifests under `k8s/` (`00-namespace.yaml` to `08-hpa.yaml`):
  - Namespace `bookstore`
  - ConfigMap (`bookstore-config`) using Kubernetes Service DNS (`postgres.bookstore.svc.cluster.local`) and Secret (`bookstore-secret`)
  - PersistentVolumeClaim (`postgres-pvc`, `1Gi`, `Bound`) for PostgreSQL persistence
  - Deployments for `postgres` (1/1 Ready), `backend` (2/2 Ready), and `frontend` (2/2 Ready) with CPU/memory requests & limits and HTTP `/health` readiness/liveness probes
  - `ClusterIP` Services for `postgres` and `backend`, `NodePort` Service (`30080`) for `frontend`, Ingress (`bookstore-ingress`), and HorizontalPodAutoscaler (`backend-hpa`)
- Verified live book catalogue retrieval and demo order creation persisted in PostgreSQL.

### Question 2 — Monitoring, Dashboarding & Alerting (50 Marks)
- Verified Prometheus metrics at `/metrics` (`http_requests_total` with `method`, `route`, `status_code` labels, `http_request_duration_seconds`, and default Node.js process metrics).
- Deployed `kube-state-metrics`, Prometheus (`prom/prometheus:v2.54.1`), and Grafana (`grafana/grafana:11.2.0`) in the `monitoring` namespace (`k8s/monitoring/`).
- Verified all 5 Prometheus scrape targets `UP` (`bookstore-backend` 2/2, `kubernetes-cadvisor` 1/1, `kube-state-metrics` 1/1, `prometheus` 1/1) and executed all 3 required PromQL queries with live data.
- Configured Prometheus datasource in Grafana and created & exported the **Online Bookstore Monitoring** dashboard (`grafana/online-bookstore-dashboard.json`) with 5 live panels (HTTP Request Rate, Requests by Status Code, Backend CPU Usage, Backend Pod Availability & Readiness, HTTP 5xx Error Rate %).
- Configured & exported the Grafana alert rule **Bookstore High HTTP 5xx Error Rate** (`grafana/alert-rules.yaml`: HTTP 5xx error rate `> 5%` for `2m`, `30s` evaluation interval, minimum-traffic guard `sum(rate(http_requests_total[5m])) > 0.01`, `noDataState: OK`) and demonstrated live state transition `Normal` -> `Pending` -> `Alerting` (`firing`).

---

## Verification & Evidence Included
- Automated 16-check verification suite (`verify-set-a.ps1`): **16/16 PASS**
- Screenshots in `screenshots/`: frontend UI, Prometheus targets, 3 PromQL queries, Grafana dashboard, and alert rule evaluation
- Complete organized reports and captured live outputs in `EXAM_DELIVERABLES/` (`MASTER_SUMMARY.md`, `VERIFICATION_REPORT.md`, `EXECUTION_COMMANDS.md`, `QUESTION_1/`, `QUESTION_2/`)

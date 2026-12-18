# SSED End-Semester Practical Examination (Set A) — Moodle Submission Report

| Field | Details |
|---|---|
| **Student Name** | Neha Yadav |
| **University Roll Number** | 202401100300159 |
| **Subject** | Software System Engineering and DevOps (SSED / AI316B) |
| **Examination** | End-Semester Practical Examination — Set A (100 Marks) |
| **Application** | Online Bookstore (React/Vite + Node.js/Express + PostgreSQL + Prometheus + Grafana) |
| **Forked GitHub Repository** | https://github.com/neha060705/SSED-ESE-Set-A |
| **Working Branch** | `exam/set-a-complete` |
| **Pull Request URL** | https://github.com/atindeRR/SSED-ESE-Set-A/pull/30 |

---

## 1. GitHub & Registry Links

- **Upstream Repository:** https://github.com/atindeRR/SSED-ESE-Set-A
- **Forked Repository:** https://github.com/neha060705/SSED-ESE-Set-A
- **Pull Request:** https://github.com/atindeRR/SSED-ESE-Set-A/pull/30 (`PR #30`, Title: *SSED End Semester Set A - Online Bookstore Kubernetes and Monitoring Implementation*)
- **Backend Docker Image:** `nehaydv06/bookstore-backend:1.0.0` (https://hub.docker.com/r/nehaydv06/bookstore-backend)
- **Frontend Docker Image:** `nehaydv06/bookstore-frontend:1.0.0` (https://hub.docker.com/r/nehaydv06/bookstore-frontend)

---

## 2. Deployed Application & Monitoring URLs

Active Kubernetes cluster: Kind (`ssed-lab`, Kubernetes `v1.37.0`).  
Local port-forwarding commands used for testing:

```powershell
kubectl port-forward -n bookstore svc/frontend 8088:80 --address 127.0.0.1
kubectl port-forward -n monitoring svc/prometheus 9091:9090 --address 127.0.0.1
kubectl port-forward -n monitoring svc/grafana 3001:3000 --address 127.0.0.1
```

| Service / Endpoint | URL |
|---|---|
| Online Bookstore Frontend (UI) | `http://localhost:8088` |
| Backend Health Check (proxied) | `http://localhost:8088/health` |
| Book Catalogue API | `http://localhost:8088/api/books` |
| Demo Order API (`POST`) | `http://localhost:8088/api/orders` |
| Backend Prometheus Metrics | `http://localhost:8088/metrics` |
| Prometheus UI | `http://localhost:9091` |
| Grafana UI (`admin` / `admin`) | `http://localhost:3001` |
| Grafana Dashboard (*Online Bookstore Monitoring*) | `http://localhost:3001/d/online-bookstore-monitoring/online-bookstore-monitoring` |

---

## 3. Question 1 — Containerization & Kubernetes Deployment (50 Marks)

### 3.1 Docker Containerization
- **`backend/Dockerfile`**: Multi-stage `node:20-alpine` image installing production dependencies (`npm install --omit=dev`), copying `src/`, setting `NODE_ENV=production` and `PORT=3000`, running as non-root user `node`, and starting `node src/server.js` listening on `0.0.0.0:3000` with `DATABASE_URL` support and database startup retry handling.
- **`frontend/Dockerfile`**: Multi-stage build using `node:20-alpine` (`npm install` + `npm run build` with `VITE_API_URL=""`) and `nginx:1.27-alpine` runtime serving `/usr/share/nginx/html` on port `80`.
- **Same-Origin API Fix (`frontend/src/main.jsx` & `frontend/nginx.conf`)**: Removed hardcoded `http://localhost:3000` fallback in `frontend/src/main.jsx` in favor of relative `/api/books` and `/api/orders` requests, and configured Nginx (`frontend/nginx.conf`) to reverse-proxy `/api/`, `/health`, and `/metrics` to `http://backend:3000` (with `/nginx-health` for frontend container probes).
- **Build & Push Evidence**: Both `nehaydv06/bookstore-backend:1.0.0` (219MB) and `nehaydv06/bookstore-frontend:1.0.0` (73.8MB) were built, pushed to Docker Hub, and loaded into Kind (`ssed-lab`).

### 3.2 Kubernetes Manifests (`k8s/`)
- `k8s/00-namespace.yaml`: Namespace `bookstore`.
- `k8s/01-configmap.yaml`: ConfigMap `bookstore-config` (`DB_HOST=db.bookstore.svc.cluster.local`, `DB_PORT=5432`, `POSTGRES_DB=bookstore`, `PORT=3000`).
- `k8s/02-secret.yaml`: Secret `bookstore-secret` (`POSTGRES_USER`, `POSTGRES_PASSWORD` dev/exam-only credentials).
- `k8s/03-database-pvc.yaml`: PersistentVolumeClaim `postgres-pvc` (`1Gi`, `ReadWriteOnce`, `storageClassName: standard`) — status **`Bound`**.
- `k8s/04-database.yaml`: Deployment `db` (`postgres:16-alpine`, PVC mount at `/var/lib/postgresql/data`, `pg_isready` readiness/liveness probes) + ClusterIP Service `db:5432`.
- `k8s/05-backend.yaml`: Deployment `backend` (2 replicas, `100m`/`128Mi` requests, `300m`/`256Mi` limits, `/health` probes, `prometheus.io/scrape: "true"` annotations) + ClusterIP Service `backend:3000`.
- `k8s/06-frontend.yaml`: Deployment `frontend` (2 replicas, `50m`/`64Mi` requests, `200m`/`128Mi` limits, `/nginx-health` probes) + ClusterIP Service `frontend:80`.
- `k8s/07-ingress.yaml`: NodePort Service `frontend-nodeport` (`80:30088/TCP`) used as fallback because no Ingress Controller is installed in `ssed-lab`.
- `k8s/08-hpa.yaml`: `HorizontalPodAutoscaler` `backend-hpa` (`minReplicas: 2`, `maxReplicas: 5`, target `70%` CPU). Note: `metrics-server` is not installed in `ssed-lab`, so HPA reports `cpu: <unknown>/70%`.

### 3.3 Q1 Functional Verification Results
- **Pods (`kubectl get pods -n bookstore`)**: All 5 Pods (`db`, 2x `backend`, 2x `frontend`) `1/1 Running` with `0` restarts.
- **Persistence**: Deleted PostgreSQL pod (`kubectl delete pod -n bookstore -l app=db`); after rollout, `GET /api/books` returned the exact original rows (`created_at: 2026-12-18T04:32:17.107Z`).
- **Health (`GET /health`)**: HTTP `200`, `{"status":"ok"}`.
- **Catalogue (`GET /api/books`)**: HTTP `200`, JSON array of books from PostgreSQL.
- **Demo Order (`POST /api/orders` with `{"bookIds":[1]}`)**: HTTP `201 Created`, `{"message":"Demo order accepted","bookIds":[1],"orderId":"ORD-1797568516961"}`.
- **Browser UI Test**: Headless Chrome verified *Campus Bookstore* renders both books and clicking *Place demo order* displays `Demo order accepted for "The Kubernetes Book" (Order ID: ORD-1797568922825)`.

---

## 4. Question 2 — Monitoring, Dashboarding & Alerting (50 Marks)

### 4.1 Metrics & Prometheus (`prometheus/prometheus.yml`)
- Backend uses `prom-client` (`collectDefaultMetrics()` + `http_requests_total` Counter with `method`, `route`, `status_code` labels) exposed at `/metrics`.
- Prometheus (`prom/prometheus:v2.55.1` in `monitoring` namespace) discovers `bookstore` backend Pods via Kubernetes `pod` SD (`prometheus.io/scrape: "true"`), scrapes Kubelet `/metrics/cadvisor` via Kubernetes `node` SD, and scrapes `kube-state-metrics` (`v2.13.0`).
- **Targets Status**: All 5 targets (`bookstore-backend` x2, `kube-state-metrics`, `kubernetes-cadvisor`, `prometheus`) verified **`UP`**.

### 4.2 PromQL Queries Verified Live
1. **HTTP Request Rate:** `sum(rate(http_requests_total[5m]))` → Verified live (`0.2905` req/s baseline, `8.46` req/s peak).
2. **Requests by Status Code:** `sum by (status_code) (http_requests_total)` → Verified live (`200`, `201`, `304`, `500` status series).
3. **Namespace Container CPU Usage:** `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))` → Verified live (`0.0138` cores across `backend`, `frontend`, `postgres` containers).

### 4.3 Grafana Dashboard & Provisioning (`grafana/`)
- **Datasource (`grafana/provisioning/datasources/prometheus.yml`)**: Provisioned `Prometheus` (`http://prometheus.monitoring.svc.cluster.local:9090`, default).
- **Dashboard (`grafana/online-bookstore-dashboard.json`)**: Exported dashboard titled **Online Bookstore Monitoring** with 4 live panels:
  1. *HTTP Request Rate* (Time series, `reqps`)
  2. *HTTP Requests by Status Code* (Time series)
  3. *Backend CPU Usage* (Time series per backend Pod from cAdvisor)
  4. *Backend Pod Availability* (Stat panel showing `2` Available / `2` Ready backend Pods via `kube-state-metrics`)

### 4.4 Grafana Alerting Demonstration (`grafana/provisioning/alerting/high-5xx-alert.yml`)
- **Rule Name:** `OnlineBookstoreHighHTTP5xxRate` (`severity: critical`, evaluation `30s`, pending period `for: 2m`)
- **Condition:** `(sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.001) * 100 > 5` AND `sum(rate(http_requests_total[5m])) > 0.01`
- **Observed Lifecycle:**
  1. Baseline (`04:41:20Z`): `Normal` (`inactive`, 0% 5xx)
  2. Controlled HTTP 500 traffic (`36.81%` 5xx rate): transitioned to **`Pending`** (`04:43:50Z`)
  3. Sustained >5% for 2 consecutive minutes: transitioned to **`Firing`** (`04:45:50Z`)
  4. Healthy `200` recovery traffic (`0%` 5xx rate): returned to **`Normal`** (`04:48:50Z`)

---

## 5. Automated Verification Summary (`scripts/verify.sh`)

```text
Summary: PASSED=16 FAILED=0 SKIPPED=0
```

All 16 automated checks (`CHK-01` through `CHK-16`) passed and are logged in `submission/reports/verification-report.txt`.

---

## 6. Submission File Index

- `README.md` — Complete project, architecture, setup, verification, and GitHub documentation
- `submission/documentation/written-answers.md` — Detailed Q1 (13 questions) & Q2 (15 questions) written answers
- `submission/reports/verification-report.txt` & `.json` — Automated 16/16 check results
- `submission/reports/cli-evidence.txt` — Verbatim Docker, Kubernetes, API, and `/metrics` outputs
- `submission/screenshots/` — 12 genuine browser screenshots (`05-bookstore-frontend.png` through `16-grafana-alert-firing.png`)
- `SSED_SET_A_FINAL_SUBMISSION.zip` — Complete, validated submission archive

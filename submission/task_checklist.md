# Examination Task Completion Checklist — SSED End Semester Makeup (Set A)

- **Student Name:** Taranjeet Singh Bagga
- **University Roll Number:** 2400291520262
- **Forked Repository:** https://github.com/Taran790/SSED-ESE-Set-A

## Q1. Containerization and Kubernetes Deployment of the Online Bookstore

| Task / Subtask | Status | Verification Evidence |
|---|---|---|
| Fork `atindeRR/SSED-ESE-Set-A` & configure remotes | Done | `origin` -> `Taran790/SSED-ESE-Set-A`, `upstream` -> `atindeRR/SSED-ESE-Set-A` |
| Review & configure frontend/backend for containerization | Done | `frontend/src/main.jsx` uses relative `/api/...` via Nginx proxy; `backend/src/server.js` uses `DATABASE_URL` |
| Create multi-stage `frontend/Dockerfile` & optimized `backend/Dockerfile` | Done | Built `tarrrrannnnnn/bookstore-frontend:1.0` & `tarrrrannnnnn/bookstore-backend:1.0` |
| Push images to Docker Hub | Done | Pushed `:1.0` and `:latest` tags for both images to `docker.io/tarrrrannnnnn` |
| Create `bookstore` Namespace, ConfigMap, Secret | Done | `k8s/00-namespace.yaml`, `k8s/01-configmap.yaml`, `k8s/02-secret.yaml` applied |
| Create PostgreSQL PVC & Deployment/ClusterIP Service | Done | `postgres-pvc` Bound (`1Gi`, `standard`), `postgres` Pod `1/1 Running` |
| Create Backend Deployment (probes + resources) & ClusterIP Service | Done | `backend` Pod `1/1 Running`, `/health` liveness & readiness probes, requests/limits |
| Create Frontend Deployment (resources) & NodePort Service | Done | `frontend` Pod `1/1 Running`, NodePort `30081`, port-forward `8088:80` |
| Kubernetes Service DNS backend-to-DB communication | Done | `DB_HOST=postgres.bookstore.svc.cluster.local` in `bookstore-config` |
| Verify book catalogue & demo order submission | Done | `GET /api/books` returned 2 seeded books; `POST /api/orders` returned `201` |
| Configure HPA (`k8s/08-hpa.yaml`) & `metrics-server` | Done | `backend-hpa` active reporting `cpu: 12%/70%` |

## Q2. Monitoring, Dashboarding and Alerting

| Task / Subtask | Status | Verification Evidence |
|---|---|---|
| Verify `/metrics` endpoint on backend | Done | Exposes `http_requests_total` (`method`, `route`, `status_code`) & Node.js metrics |
| Configure Prometheus (`prometheus/prometheus.yml`) & deploy stack | Done | Deployed Prometheus, `kube-state-metrics`, and Grafana in `monitoring` namespace |
| Verify `bookstore-backend` target is `UP` | Done | All 4 targets (`bookstore-backend`, `kube-state-metrics`, `kubernetes-cadvisor`, `prometheus`) `up` |
| Execute & capture 3 PromQL queries | Done | Query 1 (`sum(rate(http_requests_total[5m]))`), Query 2 (`sum by (status_code)`), Query 3 (`container_cpu_usage_seconds_total`) |
| Create Grafana dashboard **Online Bookstore Monitoring** | Done | 4 panels created; exported to `grafana/online-bookstore-dashboard.json` |
| Configure Grafana Alert Rule (`High Backend HTTP 5xx Error Rate`) | Done | `> 5%` for `2m` with minimum traffic `> 0.05 req/s`; `30s` evaluation interval |
| Demonstrate alert firing under controlled 5xx test | Done | Controlled 500 traffic transitioned alert from `Pending` to `Firing` (`53.125%` 5xx at `0.786 req/s`) |
| Collect screenshots, verification logs, Word report & push | Done | 12 genuine screenshots (6 Q1 + 6 Q2), verification logs, ZIP archive, and `.docx` report generated |

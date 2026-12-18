# Final Submission Report — SSED (AI316B) ESE Set A

**Student Name:** Vidisha Goel
**University Roll No.:** `2400291520277`
**Forked Repository:** https://github.com/Vidisha21Goel/SSED-ESE-Set-A
**PR Target:** https://github.com/atindeRR/SSED-ESE-Set-A (`main`)

---

## 1. Completion Status Summary

### Question 1 — Containerization & Kubernetes Deployment (50/50 Tasks Completed)
- **App Fixes & Hygiene:** Fixed relative API routing in `frontend/src/main.jsx` (`?? ''`), added `/health` proxy in `frontend/nginx.conf`, added PostgreSQL pool error handler + startup retry in `backend/src/server.js`, added `.gitignore`, `frontend/.dockerignore`, and `backend/.dockerignore`.
- **Dockerfiles & Local Smoke Test:** Built multi-stage `frontend/Dockerfile` (`node:20.18-alpine` -> `nginx:1.27-alpine`) and non-root `backend/Dockerfile` (`node:20.18-alpine`, `USER node`), verified full `docker-compose.yml` stack (`200` on `/health` & `/api/books`, `201` on `/api/orders`).
- **Docker Hub Registry:** Built, tagged, and pushed multi-architecture (`linux/amd64`, `linux/arm64`) images:
  - `vidishagoel/bookstore-backend:1.0.0` — ID `096cf04a3ccb`, Digest `sha256:096cf04a3ccbdef85d0809c017ee8bc025677496d225cd27ef8ab9688207b502`
  - `vidishagoel/bookstore-frontend:1.0.0` — ID `fc3edccbcb70`, Digest `sha256:fc3edccbcb7093db6f6682eee8cc18ef9e5df639a3384fc83cf2af9d8125cc50`
  - Verified anonymous public pull without credentials (`evidence/q1/02-docker-push-pull.txt`).
- **Kubernetes Manifests (`k8s/00`–`08`):** Deployed `bookstore` namespace, ConfigMap, local-demo Secret, 1Gi PVC (`postgres-pvc`, `Bound`), PostgreSQL Deployment (`postgres:16-alpine`, `PGDATA=/var/lib/postgresql/data/pgdata`, `Recreate`) + `db` ClusterIP Service, Backend Deployment (dependent `DATABASE_URL`, `initContainer`, probes, requests/limits) + `backend` Service, Frontend Deployment (`initContainer`, probes, requests/limits) + `frontend` Service, Nginx Ingress (`bookstore-ingress`), and `autoscaling/v2` HPA (`cpu: 11%/70%`).
- **Persistence & Connectivity Proof:** Verified browser UI (`Campus Bookstore`, demo order `Demo order accepted`), API curls, and PostgreSQL Pod deletion persistence (`Kubernetes Up and Running` survived `kubectl delete pod -l app=postgres -n bookstore`).

### Question 2 — Monitoring, Dashboarding & Alerting (50/50 Tasks Completed)
- **Metrics & Prometheus:** Verified `/metrics` exposes `http_requests_total` + Node/process metrics; configured `prometheus/prometheus.yml` (loaded directly into `prometheus-config` ConfigMap) with `bookstore-backend`, `kube-state-metrics`, `kubernetes-cadvisor` (RBAC + API proxy), and `prometheus`. All 4 targets verified `UP`.
- **PromQL Queries:** Executed and documented all 3 queries in `docs/PROMQL_QUERIES.md` with live values and screenshots (`0.60–1.42 req/s`; status codes `200`/`201`/`500`; `~0.011–0.025` CPU cores).
- **Grafana Dashboard:** Deployed `grafana/grafana:11.2.2` with provisioned Prometheus datasource and 4-panel **Online Bookstore Monitoring** dashboard (`grafana/online-bookstore-monitoring.json`).
- **Grafana Alerting:** Provisioned `Bookstore HTTP 5xx error rate > 5%` (`for: 2m`, interval `1m`, minimum traffic `$B > 0.02`, `noDataState: OK`, `execErrState: OK`) and demonstrated full lifecycle **`inactive` (Normal) -> `pending` -> `firing` -> `inactive` (Normal)** using counted HTTP 500s (`POST /api/books` with `"price":"abc"`).

---

## 2. Files Created & Modified

- **Source & Docker:** `frontend/src/main.jsx`, `frontend/nginx.conf`, `frontend/Dockerfile`, `frontend/.dockerignore`, `backend/src/server.js`, `backend/Dockerfile`, `backend/.dockerignore`, `docker-compose.yml`, `.gitignore`
- **Kubernetes (`k8s/`):** `00-namespace.yaml`, `01-configmap.yaml`, `02-secret.yaml`, `03-database-pvc.yaml`, `04-database.yaml`, `05-backend.yaml`, `06-frontend.yaml`, `07-ingress.yaml`, `08-hpa.yaml`
- **Monitoring (`prometheus/`, `monitoring/`, `grafana/`):** `prometheus/prometheus.yml`, `monitoring/00-namespace.yaml`, `monitoring/01-prometheus.yaml`, `monitoring/02-kube-state-metrics.yaml`, `monitoring/03-grafana.yaml`, `grafana/provisioning/datasources/prometheus.yaml`, `grafana/provisioning/dashboards/dashboards.yaml`, `grafana/provisioning/alerting/bookstore-alerts.yaml`, `grafana/online-bookstore-monitoring.json`, `grafana/alert-rule-export.yaml`
- **Documentation & Evidence:** `README.md`, `PROJECT_ANALYSIS.md`, `PROGRESS.md`, `VIVA_NOTES.md`, `MOODLE_SUBMISSION.md`, `FINAL_SUBMISSION_REPORT.md`, `docs/QUESTION_PAPER_SET_A.md`, `docs/PROMQL_QUERIES.md`, `evidence/image-details.txt`, `evidence/q1/*`, `evidence/q2/*`

---

## 3. Honest Notes & Limitations

- Local-demo Secrets in `k8s/02-secret.yaml` and `monitoring/03-grafana.yaml` use clearly labeled demo values; `.env` is excluded via `.gitignore` and never committed.
- On macOS Minikube (Docker driver), Ingress requires `minikube tunnel` (`sudo`), so `kubectl port-forward` is provided as the dependable local access method.
- Pull Request creation against `atindeRR/SSED-ESE-Set-A` is left for your explicit confirmation / manual submission per assignment rule 3.

---

## 4. Key Verification Output Excerpts

- **Persistence Test (`evidence/q1/05-persistence-test.txt`):**
  - Added book id `3` (`Kubernetes Up and Running`), deleted `postgres-66f486cf59-g485m`, new Pod `postgres-66f486cf59-4pqc9` became `1/1 Running`, and `GET /api/books` returned all 3 books with `HTTP 200`.
- **Alert Lifecycle (`evidence/q2/04-alert-demo.txt`):**
  - `10:21:17` → `inactive` (Normal)
  - `10:22:49` → `pending` (`error_pct: 6.36%`, `activeAt: 04:52:40Z`)
  - `10:25:15` → `firing` (`activeAt: 04:54:40Z`)
  - `10:28:15` → `inactive` (Recovered to Normal)

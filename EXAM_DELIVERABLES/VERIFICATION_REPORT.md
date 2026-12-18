# Final Verification Report — SSED ESE Set-A

- **Student:** Mayank Chaudhary (`202401100300152`, B.Tech — CSE AI - C)
- **Date:** 2026-12-18
- **Cluster:** `kind-bookstore-cluster` (Kubernetes `v1.31.2`, Docker Engine `29.9.3`, `metrics-server v0.7.2`)
- **Automated Technical Scorecard (`verify-set-a.ps1`):** **18 / 18 Technical Checks PASSED (0 FAILED)**
- **Submission Scorecard:** **1 / 1 GitHub Fork & PR Check PASSED** (`https://github.com/atindeRR/SSED-ESE-Set-A/pull/84`)

---

## 1. Automated Technical Checks (18 / 18 PASS)

### Question 1 — Containerization & Kubernetes Deployment (12 Technical Checks)

| Check ID | Requirement | Status | Verified Execution Evidence |
|---|---|---|---|
| **Q1.A.1** | Frontend multi-stage Dockerfile & Backend optimized non-root Dockerfile | **PASS** | `frontend/Dockerfile` (`node:20-alpine` -> `nginx:1.27-alpine`, 73.8 MB); `backend/Dockerfile` (`node:20-alpine`, `USER node`, `/health` HEALTHCHECK, 219 MB). |
| **Q1.A.2** | Local Docker images built & tagged `1.0.0` | **PASS** | `chaudharymayank2544/bookstore-backend:1.0.0` and `chaudharymayank2544/bookstore-frontend:1.0.0` present locally. |
| **Q1.A.3** | Remote Docker Hub OCI manifests pullable | **PASS** | `docker manifest inspect` verified live OCI manifests on Docker Hub (`backend:1.0.0` index `sha256:61fec325...`, `frontend:1.0.0` index `sha256:e1d331c6...`). |
| **Q1.A.4** | `docker-compose.yml` syntax valid | **PASS** | `docker compose config --quiet` passed with 0 errors. |
| **Q1.B.1** | Namespace `bookstore` Active | **PASS** | `kubectl get ns bookstore` -> `Active`. |
| **Q1.B.2** | ConfigMap (`bookstore-config`) & Secret (`bookstore-secret`) + Service DNS | **PASS** | `POSTGRES_HOST=postgres.bookstore.svc.cluster.local`; Secret keys `POSTGRES_USER`, `POSTGRES_PASSWORD` verified (values redacted). |
| **Q1.B.3** | PostgreSQL PVC (`postgres-pvc`) Bound | **PASS** | `postgres-pvc` -> `Bound`, `1Gi`, `ReadWriteOnce`, `standard`. |
| **Q1.B.4** | All Deployments Running & Ready with `0` Pod restarts | **PASS** | `postgres` (1/1), `backend` (2/2), `frontend` (2/2) all `Running` with `0` restarts after adding `wait-for-postgres` initContainer and `pg.Pool` error handler. |
| **Q1.B.5** | Services (`ClusterIP` + `NodePort 30080`) & live HPA CPU metric | **PASS** | `postgres`/`backend` ClusterIP, `frontend` NodePort `30080`; `backend-hpa` reports live `cpu: 11%–18%/70%` via `metrics-server v0.7.2`. |
| **Q1.B.6** | Resource requests/limits, `/health` probes & `wait-for-postgres` initContainer | **PASS** | Verified on live Deployment JSON specs for `frontend` & `backend`. |
| **Q1.B.7** | Live Frontend UI (`NodePort 30080`), `/health` & `/api/books` | **PASS** | `GET /` HTTP 200; `/health` `{"status":"ok","database":"connected"}`; `/api/books` returns 4 seeded books. |
| **Q1.B.8** | Demo Order submission (`POST /api/orders`) persisted in PostgreSQL (`GET /api/orders`) | **PASS** | Confirmed newly created order (`ORD-1797573238788-495`, DB row `id=12`) persisted in PostgreSQL via `GET /api/orders`. |

### Question 2 — Monitoring, Dashboarding & Alerting (6 Technical Checks)

| Check ID | Requirement | Status | Verified Execution Evidence |
|---|---|---|---|
| **Q2.A.1** | Backend `/metrics` exports `http_requests_total`, `http_request_duration_seconds` & process CPU metrics | **PASS** | Verified all 3 metric families at `http://localhost:30080/metrics` (`screenshots/metrics-endpoint.png`). |
| **Q2.A.2** | Prometheus healthy & scraping `bookstore-backend` (2/2), cAdvisor, `kube-state-metrics` | **PASS** | All 5 active targets `UP` (`bookstore-backend` 2/2, `kubernetes-cadvisor` 1/1, `kube-state-metrics` 1/1, `prometheus` 1/1). |
| **Q2.A.3** | All 3 required PromQL queries return live numeric series | **PASS** | Q1 (`0.9118 req/s`), Q2 (`status_code` breakdown), Q3 (`0.0413 cores`). |
| **Q2.B.1** | Grafana healthy & Prometheus datasource verified `OK` | **PASS** | `/api/health` DB `ok`; datasource health `OK` & UI **Save & test** `"Successfully queried the Prometheus API."` (`screenshots/grafana-prometheus-datasource.png`). |
| **Q2.B.2** | Grafana Dashboard **Online Bookstore Monitoring** provisioned | **PASS** | 5 live panels, 7 active PromQL queries (`screenshots/04-grafana-dashboard.png`). |
| **Q2.C.1** | Grafana Alert Rule (>5% HTTP 5xx for `2m` + min-traffic guard) | **PASS** | Rule `Bookstore High HTTP 5xx Error Rate` (`for=2m`, eval `30s`, `health=ok`) verified transitioning live `Normal -> Pending (9.90%) -> Firing (33.51%)` (`screenshots/grafana-alert-firing.png`, `screenshots/grafana-alert-rule.png`). |

---

## 2. Additional Live Verification & Optional Component Notes

| Item | Status | Notes |
|---|---|---|
| **PostgreSQL PVC Persistence Across Pod Restart** | **PASS** | Order `ORD-1797572825749-316` (`id=11`, `{1,3}`) verified in `postgres-7d65884f69-sjt74`, Pod deleted without touching `postgres-pvc`, and exact row verified intact in new Pod `postgres-7d65884f69-ch9w4` (`screenshots/postgres-persistence-before.png` & `postgres-persistence-after.png`). |
| **Backend Pod Restart Investigation & Permanent Fix** | **PASS** | Historical 4 restarts traced to (1) initial cold-start race while `postgres:16-alpine` pulled and (2) uncaught `pg.Pool` idle client error during DB Pod restart. Permanently fixed via `wait-for-postgres` initContainer (`k8s/05-backend.yaml`) and `pool.on('error', ...)` (`backend/src/server.js`), verified at `0` restarts (`screenshots/pods-stable.png`). |
| **GitHub Fork & Pull Request (Submission Check: 1/1)** | **PASS** | Forked to `https://github.com/Mayankchaudhary2004/SSED-ESE-Set-A`; open PR #84 at `https://github.com/atindeRR/SSED-ESE-Set-A/pull/84`. |
| **Optional Ingress (`k8s/07-ingress.yaml`)** | **Optional / Not Active** | Manifest included for NGINX Ingress clusters; no Ingress controller is installed in local `kind`. Frontend access is verified via **NodePort `30080`** (`http://localhost:30080`). |

# SSED (AI316B) Practical Exam Report — Online Bookstore on Kubernetes

**Cluster:** `kind-bookstore` (Kubernetes `v1.32.2` on WSL2 Ubuntu + Docker Desktop `29.9.3`)  
**Repository:** `https://github.com/saumyad19/ese_SSED` (Starter baseline: `https://github.com/atindeRR/SSED-ESE-Set-A`)  
**Verification Timestamp:** `2026-12-18T04:52:04Z` (`verification-results.json`)

---

## 1. Executive Scorecard

| Area | Check ID / Component | Status | Observed Result |
|---|---|---|---|
| Q1.A Containerization | Backend & Frontend Dockerfiles + Builds | **PASS** | Multi-stage React/Vite + Nginx (`saummyaahh19/bookstore-frontend:1.0.0`) & Node 20 Alpine non-root (`saummyaahh19/bookstore-backend:1.0.0`) |
| Q1.A Registry Push | Docker Hub Push (`docker.io`) | **PASS** | Both images pushed as `:1.0.0` and `:latest` (`sha256:955d1639...` backend, `sha256:4bd816ff...` frontend) |
| Q1.B K8s Core | Namespace, Deployments, ClusterIP Services | **PASS** | `bookstore` namespace; `db` (1/1), `backend` (2/2), `frontend` (2/2) all `Running`; `db:5432` & `backend:3000` ClusterIP |
| Q1.B Config & Secrets | ConfigMap & Secret Injection | **PASS** | `bookstore-config` (`DB_HOST=db.bookstore.svc.cluster.local`); `bookstore-secret` created out-of-band via `.env` (not committed) |
| Q1.B Persistence | `Q1-PVC` (`postgres-pvc`) | **PASS** | `postgres-pvc` `Bound` (`1Gi`, `RWO`, `standard`); seeded books survived `db` Pod deletion & rollout |
| Q1.B Connectivity | `Q1-HEALTH`, `Q1-BOOKS`, `Q1-ORDER`, `Q1-INGRESS` | **PASS** | NodePort `30080` (`localhost:8090`) & `ingress-nginx` (`bookstore.local` on `localhost:8081`) returned `200`/`201` |
| Q1.B HPA | `backend-hpa` (`k8s/08-hpa.yaml`) | **PARTIAL / CAVEAT** | HPA resource created (`2`–`5` replicas, 70% CPU), but `metrics-server` (`metrics.k8s.io`) was not installed (`cpu: <unknown>/70%`) |
| Q2.A Metrics & Targets | `Q2-METRICS`, `Q2-PROM-TARGETS` | **PASS** | `/metrics` exposes `http_requests_total` + Node process metrics; both backend Pods (`10.244.0.6:3000`, `10.244.0.7:3000`), `kubelet/cadvisor`, & `kube-state-metrics` are `UP` |
| Q2.A PromQL | `Q2-PROMQL` (3 Exam Queries + Readiness) | **PASS** | All 3 required PromQL queries + `kube_pod_status_ready` returned live cluster time-series data |
| Q2.B Grafana Dashboard | **Online Bookstore Monitoring** | **PASS** | Provisioned with 5 live panels (Request Rate, Status Codes, Container CPU, Pod Availability, 5xx %) |
| Q2.C Alerting | `Q2-ALERT-FIRE` (`>5%` 5xx for `2m`) | **PASS** | Controlled 5xx burst (`~30.5%` 5xx at `3.05 req/s`) transitioned alert `Normal` -> `Pending` (`t=30s`) -> `Firing` (`t=150s`) |
| Local Compose Run | `docker compose up` | **SKIPPED** | Skipped to keep focus on Kubernetes verification and avoid host port conflicts with pre-existing `mse-2-ssed-morning` containers |
| GitHub Fork PR | Push & PR to `atindeRR/SSED-ESE-Set-A` | **SKIPPED (Manual)** | `saumyad19/ese_SSED` was initialized empty (not a GitHub fork); requires student push + GitHub fork PR with Roll No. |

**Automated Verification Summary (`verification-results.json`):** **9 / 9 automated runtime checks PASSED**, 0 failed.

---

## 2. Architecture & Changes Made

1. **Docker Containerization (`Q1.A`):**
   - [backend/Dockerfile](file:///c:/Users/dsaum/OneDrive/Desktop/ese_SSED/backend/Dockerfile): Multi-stage `node:20-alpine` image installing production dependencies only, running as unprivileged user `node`, exposing port `3000` with `/health` healthcheck.
   - [frontend/Dockerfile](file:///c:/Users/dsaum/OneDrive/Desktop/ese_SSED/frontend/Dockerfile): Multi-stage build (`node:20-alpine` Vite build -> `nginx:1.27-alpine` static serving + `/api/`, `/health`, and `/metrics` reverse proxy to `http://backend:3000`).
   - [frontend/src/main.jsx](file:///c:/Users/dsaum/OneDrive/Desktop/ese_SSED/frontend/src/main.jsx): Fixed `import.meta.env.VITE_API_URL || 'http://localhost:3000'` (which forced browser calls to `localhost:3000` even when `VITE_API_URL` was empty) to `import.meta.env.VITE_API_URL ?? ''` so Kubernetes Ingress/NodePort requests route cleanly through Nginx `/api/`, and added an inline order confirmation banner.
   - [backend/src/server.js](file:///c:/Users/dsaum/OneDrive/Desktop/ese_SSED/backend/src/server.js): Preserved all endpoints (`/health`, `/api/books`, `/api/orders`, `/metrics`) and `http_requests_total` labels (`method`, `route`, `status_code`), while supporting either `DATABASE_URL` or individual ConfigMap/Secret PG env vars.

2. **Kubernetes Deployment (`Q1.B`):**
   - Applied [00-namespace.yaml](file:///c:/Users/dsaum/OneDrive/Desktop/ese_SSED/k8s/00-namespace.yaml) through [08-hpa.yaml](file:///c:/Users/dsaum/OneDrive/Desktop/ese_SSED/k8s/08-hpa.yaml) to `kind-bookstore` (configured via [kind-config.yaml](file:///c:/Users/dsaum/OneDrive/Desktop/ese_SSED/k8s/kind-config.yaml) with non-conflicting host ports `8081`, `8090`, `9090`, `3002`).
   - **Secret Hygiene:** [02-secret.yaml](file:///c:/Users/dsaum/OneDrive/Desktop/ese_SSED/k8s/02-secret.yaml) stores only placeholder defaults matching `.env.example`. At deploy time, strong random PostgreSQL and Grafana passwords were generated into a gitignored `.env` and injected directly into Kubernetes Secrets (`bookstore-secret` and Helm `--set grafana.adminPassword`). No credentials or `.kube/config` are committed to Git.

3. **Monitoring, Dashboarding & Alerting (`Q2`):**
   - Deployed `prometheus-community/kube-prometheus-stack` (`96.7.0`) via Helm (`oci://ghcr.io/prometheus-community/charts/kube-prometheus-stack`) in `monitoring` with [kube-prometheus-values.yaml](file:///c:/Users/dsaum/OneDrive/Desktop/ese_SSED/k8s/monitoring/kube-prometheus-values.yaml) and [bookstore-servicemonitor.yaml](file:///c:/Users/dsaum/OneDrive/Desktop/ese_SSED/k8s/monitoring/bookstore-servicemonitor.yaml).
   - Populated standalone [prometheus/prometheus.yml](file:///c:/Users/dsaum/OneDrive/Desktop/ese_SSED/prometheus/prometheus.yml) targeting `backend.bookstore.svc.cluster.local:3000/metrics`.
   - Provisioned [online-bookstore-dashboard.json](file:///c:/Users/dsaum/OneDrive/Desktop/ese_SSED/grafana/online-bookstore-dashboard.json) and [alert-rule.json](file:///c:/Users/dsaum/OneDrive/Desktop/ese_SSED/grafana/alert-rule.json).

---

## 3. PromQL Queries & Observed Results

1. **Query 1 — HTTP Request Rate:**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   - **Observed (`verification-results.json`):** `0.935 req/s` during baseline load (rising to `3.05 req/s` during fault test).
   - **Interpretation:** Aggregates the per-second rate of HTTP requests across all backend pods, methods, routes, and status codes over a 5-minute sliding window.

2. **Query 2 — HTTP Requests Grouped by Status Code:**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   - **Observed (`verification-results.json`):** Baseline `{"200": 625, "201": 37, "500": 1}`; post-fault test `{"200": 1103, "201": 54, "500": 289}`.
   - **Interpretation:** Cumulative request counts partitioned by HTTP status code (`200` reads/health/metrics, `201` demo orders, `500` controlled invalid-numeric insert errors).

3. **Query 3 — Bookstore Namespace Container CPU Usage:**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   - **Observed (`verification-results.json`):** `0.0275 cores` (~27.5m CPU across `backend`, `postgres`, and `frontend` containers, peaking near `0.058 cores` under load).
   - **Interpretation:** Sums actual container CPU core utilization from kubelet cAdvisor while excluding empty/pause (`POD`) cgroups.

---

## 4. Alert Rule Configuration & False-Alert Prevention

- **Rule Name:** `High HTTP 5xx Error Rate (>5% for 2m)` (`bookstore-alerts` group, `10s` evaluation interval, `2m` pending period).
- **Condition (`C`):** `$A > 5 && $B > 0.05`
  - `A` (5xx %): `((sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100`
  - `B` (Total traffic): `sum(rate(http_requests_total[5m]))`
- **False-Alert Avoidance:** Using `or vector(0)` prevents `NoData` when zero 5xx series exist, `clamp_min(..., 0.001)` prevents division by zero, and requiring `$B > 0.05` ensures the alert does not fire during idle periods when a single stray error would otherwise look like a high percentage.
- **Controlled Demonstration:** Sending invalid numeric prices (`POST /api/books`) triggered HTTP `500` responses without mutating database rows. The alert transitioned from `Normal` (`0%` at `t=0s`, `4.56%` at `t=20s`) to `Pending` (`6.37%` at `t=30s`) and `Firing` (`30.49%` at `t=150s`, 2 consecutive minutes above 5%).

---

## 5. Evidence Gallery

### 5.1 Online Bookstore Frontend & Demo Order (Live Chrome Screenshot)
![Campus Bookstore Frontend](screenshots/01-bookstore-frontend.png)

### 5.2 Prometheus Scrape Targets (`bookstore-backend`, `kubelet`, `cadvisor`)
![Prometheus Targets](screenshots/02-prometheus-targets.png)

### 5.3 PromQL Query 1 — HTTP Request Rate
![PromQL Query 1](screenshots/03-promql-query1-request-rate.png)

### 5.4 PromQL Query 2 — HTTP Requests by Status Code (`200`, `201`, `500`)
![PromQL Query 2](screenshots/04-promql-query2-status-codes.png)

### 5.5 PromQL Query 3 — Bookstore Container CPU Usage
![PromQL Query 3](screenshots/05-promql-query3-cpu-usage.png)

### 5.6 Grafana Dashboard — Online Bookstore Monitoring
![Grafana Dashboard](screenshots/06-grafana-dashboard.png)

### 5.7 Grafana Alert Rule — Firing State (`>5%` 5xx for `2m`)
![Grafana Alert Rule Firing](screenshots/07-grafana-alert-rule.png)

### 5.8 Kubernetes & Curl Verification Transcript *(Rendered from Saved Terminal Output)*
![Saved Terminal Verification Transcript](screenshots/08-terminal-k8s-verification.png)

---

## 6. Caveats & Environment Notes

1. **Port Isolation:** Pre-existing containers (`mse-2-ssed-morning-*`) occupied host ports `3000`, `5432`, `6379`, and `8080`, and were left untouched. Kind port mappings were configured on `8081` (Ingress), `8090` (Bookstore Frontend NodePort `30080`), `9090` (Prometheus NodePort `30090`), and `3002` (Grafana NodePort `30300`).
2. **HPA Metrics Server:** `k8s/08-hpa.yaml` is deployed (`2`–`5` replicas), while `metrics-server` was not installed in Kind (`kubectl get hpa` shows `cpu: <unknown>/70%`). Container CPU is actively collected via cAdvisor in Prometheus.
3. **GitHub Fork & PR:** `saumyad19/ese_SSED` was cloned empty rather than forked on GitHub. Changes are committed locally on `main`; pushing and opening a PR to `atindeRR/SSED-ESE-Set-A` requires pushing from a GitHub fork with student details.
4. **Transcript Image Labeling:** `screenshots/08-terminal-k8s-verification.png` is explicitly rendered from the saved verification output captured in `verification-results.json`. Screenshots `01`–`07` are live headless Chrome captures against the running Kind cluster.

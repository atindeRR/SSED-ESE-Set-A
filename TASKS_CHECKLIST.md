# TASKS_CHECKLIST — SET A, ESE SSED (AI316B)

Student: **Ayush Pandey** · Roll No: **202401100300085**
Task: Online Bookstore on Kubernetes + Monitoring

Legend: `[ ]` not done · `[x]` done and verified with real output in `evidence/`

---

## General Instructions (README lines 14–41)

- [x] Both questions attempted on the **same** Online Bookstore application
- [x] Standard Kubernetes cluster used (Kind v0.33.0, `ssed-control-plane`, Kubernetes v1.37.0 — Minikube was not installed on the machine; task allows Kind)
- [x] Application images built and pushed to an accessible registry (Docker Hub `ayushpandeyap975`)
- [x] Only standard Kubernetes resources and YAML; **no cloud-provider-specific services**
- [x] Ingress used where available (ingress-nginx + `Ingress/bookstore` verified on port 30081); NodePort `30080` also provided
- [x] Supplied React frontend, Node.js/Express backend, PostgreSQL used as baseline
- [x] Source code and configuration modified only as needed
- [x] Deliverables: source, Dockerfiles, manifests, Prometheus config, Grafana dashboard export, screenshots guide, README with URLs
- [x] Repository forked into own GitHub account (`ayushpandeyap975/SSED-ESE-Set-A`) via `gh repo fork --clone`
- [x] Fork cloned locally and all work done on the fork
- [x] Changes committed regularly with meaningful messages and pushed
- [x] Pull Request created from fork to `atindeRR/SSED-ESE-Set-A` — <https://github.com/atindeRR/SSED-ESE-Set-A/pull/95> (OPEN, fork `main` → upstream `main`)
- [x] PR description contains name, roll number, deployment details, application URL, task summary
- [ ] Moodle submission prepared (repo URL, PR URL, source, screenshots, README) — **manual**

---

## Q1 — Containerization and Kubernetes Deployment (50 marks)

### Part A — Docker Containerization (10 marks)

- [x] Frontend and backend source code reviewed in full (`server.js`, `main.jsx`, `nginx.conf`, `vite.config.js`, `package.json` files, placeholders)
- [x] Frontend Dockerfile created/optimised as **multi-stage** (`node:22-alpine` build → `nginx:1.27-alpine` serve) — `frontend/Dockerfile`
- [x] Backend Dockerfile created/optimised (`node:22-alpine`, `npm ci --omit=dev`, `USER node` uid 1000 verified with `docker exec id`) — `backend/Dockerfile`
- [x] `/api` from the browser reaches the backend (nginx `location /api/` proxy **and** Ingress `/api` path to `Service/backend`; frontend defaults to same-origin `API_BASE = ''`)
- [x] `.dockerignore` added for frontend and backend
- [x] Both images built and tagged `ayushpandeyap975/bookstore-frontend:v1` and `ayushpandeyap975/bookstore-backend:v1`
- [x] Both images pushed to Docker Hub; registry links recorded in README
- [x] Backend reads DB connection from env vars (`DB_HOST/DB_PORT/DB_NAME/DB_USER/DB_PASSWORD`, with `DATABASE_URL` override) supplied by ConfigMap + Secret (`backend/src/server.js` `buildConnectionString`)
- [x] **No hardcoded passwords in application code** (Secret manifest / values.yaml hold demo values only)

### Part B — Kubernetes Deployment (30 marks)

- [x] Namespace `bookstore` (`k8s/00-namespace.yaml`)
- [x] Deployment: frontend (`k8s/06-frontend.yaml`)
- [x] Deployment: backend (`k8s/05-backend.yaml`)
- [x] Deployment: PostgreSQL (`k8s/04-database.yaml`)
- [x] ClusterIP Service: backend — named port `http` → 3000 (`k8s/05-backend.yaml`)
- [x] ClusterIP Service: postgres (`k8s/04-database.yaml`)
- [x] Frontend Service type **NodePort** `80:30080/TCP` (`k8s/06-frontend.yaml`)
- [x] Ingress for the frontend works with ingress-nginx on Kind (`k8s/07-ingress.yaml`, host `bookstore.local`, verified HTTP 200/201 via port 30081)
- [x] ConfigMap with DB host (`postgres.bookstore.svc.cluster.local`), DB name, DB port, app PORT (`k8s/01-configmap.yaml`)
- [x] Secret with PostgreSQL user and password (`k8s/02-secret.yaml`)
- [x] PVC for PostgreSQL 1Gi, mounted at `/var/lib/postgresql/data` with `subPath: pgdata` (`k8s/03-database-pvc.yaml`, `04-database.yaml`)
- [x] CPU and memory **requests and limits** on frontend (50m/64Mi → 200m/128Mi) and backend (100m/128Mi → 500m/256Mi); postgres bounded too
- [x] Backend **liveness** probe on `/health` (`httpGet :http/health`, initial 15s, period 20s)
- [x] Backend **readiness** probe on `/health` (`httpGet :http/health`, initial 5s, period 10s) + `startupProbe` to survive DB startup
- [x] DB init (schema + seed books) handled by the app on startup with retry loop (`initDbWithRetry`, 30 × 2s)
- [x] Backend→DB communication uses Kubernetes Service DNS (`DB_HOST` from ConfigMap)
- [x] `kubectl apply -f k8s/` succeeds for every manifest
- [x] `kubectl get pods,svc,pvc,ingress -n bookstore`: all pods Ready (0 restarts), PVC **Bound** — `evidence/01_q1_cluster_and_deployment.txt`
- [x] `GET /api/books` returns books through the frontend URL (NodePort 30080, HTTP 200) — `evidence/02_q1_api_books_and_order.txt`
- [x] `POST /api/orders` returns success (HTTP 201, `Demo order accepted`) through the frontend URL — `evidence/02_q1_api_books_and_order.txt`
- [x] Frontend UI loads the catalogue (verified by curl HTML + API through nginx proxy; manual browser screenshot in SCREENSHOTS_GUIDE 05)
- [x] Frontend UI can place a demo order (browser alert wired to `POST /api/orders`; manual screenshot 06)

### Q1 deliverables

- [x] Frontend and backend Dockerfiles committed
- [x] Image names + registry links in README
- [x] Namespace/Deployment/Service/ConfigMap/Secret/PVC/Ingress manifests committed
- [x] Command output of successful deployment in `evidence/` (screenshots to be taken manually per guide)
- [x] Application URL + book/order test evidence in `evidence/` and README

---

## Q2 — Monitoring, Dashboarding and Alerting (50 marks)

### Part A — Application metrics and Prometheus (20 marks)

- [x] `/metrics` endpoint verified on the backend (HTTP 200 via `http://localhost:30080/metrics`) — `evidence/08_q2_metrics_endpoint.txt`
- [x] `http_requests_total` present **with a `status_code` label**
- [x] Backend instrumented with `prom-client`: default process metrics + request counter middleware labelled `method`, `route`, `status_code` (already present in starter; confirmed and extended in v2)
- [x] Rebuilt and pushed as `:v2` (`ayushpandeyap975/bookstore-backend:v2`, adds `/api/test-error`, duration histogram, longer retry); Deployment updated; Q1 re-verified on v2 — `evidence/01`, `evidence/02`
- [x] Prometheus installed in namespace `monitoring`
- [x] Grafana installed in namespace `monitoring`
- [x] kube-prometheus-stack used via Helm (`kube-prometheus-stack-96.7.0`, release `monitoring`, `STATUS deployed`); values saved to `monitoring/values.yaml`
- [x] kube-state-metrics included (pod Running; `kube_deployment_status_replicas_available` returns data)
- [x] cAdvisor (kubelet) metrics included (`kubelet.serviceMonitor.enabled: true`; `container_cpu_usage_seconds_total` returns data)
- [x] Prometheus configured to scrape the backend Service in `bookstore`
- [x] `monitoring/prometheus-scrape-config.yaml` saved (ServiceMonitor `bookstore-backend`, `release: monitoring`)
- [x] Backend Service has a **named port** (`http`)
- [x] Scrape target shows **UP** in Prometheus — `evidence/04_q2_prometheus_targets.txt` (`serviceMonitor/monitoring/bookstore-backend/0`, health `up`)
- [x] PromQL 1 `sum(rate(http_requests_total[5m]))` executed, output saved → `evidence/05_q2_promql_query1.txt` (3.23 req/s)
- [x] PromQL 2 `sum by (status_code) (http_requests_total)` executed, output saved → `evidence/06_q2_promql_query2.txt` (200/201/500)
- [x] PromQL 3 `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))` executed, output saved → `evidence/07_q2_promql_query3.txt` (0.0338 cores)
- [x] 2–3 line explanation of each query written in `docs/PROMQL.md`
- [x] Label-name deviations documented (none needed — labels matched; noted in `docs/PROMQL.md`)

### Part B — Grafana dashboard (15 marks)

- [x] Prometheus data source configured in Grafana (auto-provisioned `Prometheus`, uid `prometheus`)
- [x] Dashboard named exactly **`Online Bookstore Monitoring`** (uid `online-bookstore-monitoring`, folder `Bookstore`)
- [x] Panel (a): **HTTP Request Rate (req/s)** (time series) — data verified (3.75 req/s)
- [x] Panel (b): **HTTP Requests by Status Code** (bar gauge) — data verified (200/201/500)
- [x] Panel (c): **Backend CPU Usage (cores) by Pod** (time series, filtered `namespace="bookstore", container="backend"`) — data verified
- [x] Panel (d): **Backend Pod Availability (Available Replicas)** (stat, `kube_deployment_status_replicas_available{namespace="bookstore", deployment="backend"}`) — data verified = 1
- [x] Every panel has a meaningful title
- [x] Every panel shows data — `evidence/09_q2_grafana_dashboard_panels.txt`
- [x] Dashboard created via API and exported to `monitoring/grafana-dashboard.json`

### Part C — Alerting (10 marks)

- [x] Grafana alert rule named **`Bookstore High 5xx Error Rate`** (uid `bookstore-high-5xx`, folder `Bookstore`)
- [x] Condition: 5xx error rate > 5% for 2 consecutive minutes (`for: 2m`)
- [x] Pending period = 2m
- [x] Evaluation interval = 1m (rule group `bookstore-alerts`, `interval: 60` s)
- [x] Minimum-traffic guard applied: `$A > 5 && $B > 0.05` with `clamp_min(..., 0.001)` denominator
- [x] Rule exported to `monitoring/alert-rule.yaml` (and `monitoring/alert-rule.json`)
- [x] `/api/test-error` demo endpoint returns HTTP 500 (verified)
- [x] Alert demonstrated: **Normal (10:40:43) → Pending (10:41:45) → Firing (10:43:55) → Normal (10:53:40)** — `evidence/10_q2_alert_state_transitions.txt`, `evidence/11_q2_alert_recovery.txt`
- [x] False-alert avoidance with zero traffic documented (README §7, `docs/PROMQL.md`) — `clamp_min` gives 0% at zero traffic, `B > 0.05 req/s` guard, `noDataState: OK`

### Part D — Verification and documentation (5 marks)

- [x] Prometheus target status demonstrated — `evidence/04_q2_prometheus_targets.txt`
- [x] All dashboard panels demonstrated with data — `evidence/09_q2_grafana_dashboard_panels.txt`
- [x] Alert rule + evaluation status demonstrated — `evidence/10`, `evidence/11`, `monitoring/alert-rule.yaml`
- [x] Prometheus config, Grafana dashboard JSON, PromQL queries submitted (`monitoring/`, `docs/PROMQL.md`)
- [x] Traffic generator for `/api/books` and `/api/orders` committed (`monitoring/traffic.ps1`, `monitoring/traffic.sh`)
- [x] Prometheus and Grafana UI access documented (port-forward commands + admin credentials in README §6.3)

---

## Documentation and submission

- [x] Top-level `README.md` with: project overview, image names + Docker Hub links, repo structure, setup/deploy steps, application URL, monitoring reproduction steps, verification commands, Prometheus and Grafana URLs, alert demo steps, student name + roll number (original task paper preserved in `docs/ASSIGNMENT.md`)
- [x] `SCREENSHOTS_GUIDE.md` with exact command/URL, what must be visible, and file name for every required screenshot
- [x] Real command outputs saved under `evidence/` (12 files)
- [x] Everything committed and pushed to the fork (`ayushpandeyap975/SSED-ESE-Set-A` `main`)
- [x] PR opened against `atindeRR/SSED-ESE-Set-A` — PR #95
- [ ] Manual: take screenshots per `SCREENSHOTS_GUIDE.md`
- [ ] Manual: submit repo URL, PR URL and screenshots on Moodle

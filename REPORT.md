# Practical Exam Report — Online Bookstore Kubernetes Deployment & Monitoring (SSED AI316B Set A)

**Cluster Environment:** Docker Desktop Kubernetes (`kind` mode, Kubernetes `v1.36.1`, single node `desktop-control-plane`)  
**Docker Hub Repository:** `saumyaa0318/bookstore-backend:1.0.0`, `saumyaa0318/bookstore-frontend:1.0.0`  
**Verification Evidence JSON:** [evidence/verification_results.json](evidence/verification_results.json)

---

## 1. Execution Scorecard

| Exam Component | Max Marks | Status | Verified Outcome & Notes |
|---|---:|---|---|
| **Q1.A — Dockerfiles, builds, tagging & Docker Hub push** | 10 | **PASSED** | Multi-stage React/Vite + Nginx frontend (`73.8 MB`) and Node 20 non-root backend (`219 MB`) built, tagged (`1.0.0`, `latest`), and pushed to Docker Hub (`saumyaa0318`). |
| **Q1.B — Namespace, Deployments, Services** | 10 | **PASSED** | `bookstore` namespace; `postgres`, `backend`, `frontend` Deployments (`1/1 Running`); ClusterIP Services for `postgres:5432` and `backend:3000`; NodePort `frontend:30080`. |
| **Q1.B — ConfigMap & Secret** | 4 | **PASSED** | `bookstore-config` (`DB_HOST=postgres.bookstore.svc.cluster.local`, `DB_PORT=5432`, `DB_NAME=bookstore`, `PORT=3000`) and `postgres-secret` (`POSTGRES_USER`, `POSTGRES_PASSWORD`, demo placeholder matching `.env.example`). |
| **Q1.B — PostgreSQL PVC & Persistence** | 4 | **PASSED** | `postgres-pvc` (`1Gi`, `RWO`, `standard` StorageClass) `Bound`. Verified persistence across `kubectl delete pod -n bookstore -l app=postgres`: book #4 (`Site Reliability Engineering`) remained intact. |
| **Q1.B — Connectivity, Probes, Requests/Limits** | 8 | **PASSED** | CPU/memory requests & limits configured on all Deployments; `/health` DB-backed liveness & readiness probes active; frontend catalogue load and `POST /api/orders` verified in browser. |
| **Q1.B — Ingress (`07-ingress.yaml`)** | — | **PASSED** | Installed `ingress-nginx` (`1/1 Running`), removed `rewrite-target` conflict, and verified `bookstore-ingress` (`ADDRESS: localhost`) routing `/`, `/health`, `/api/books`, `/api/orders`, and `/metrics` for `Host: bookstore.local`. |
| **Q1.B — HPA (`08-hpa.yaml`)** | — | **PASSED** | Installed `metrics-server` (`--kubelet-insecure-tls`, `1/1 Running`); `kubectl top pods -n bookstore` (`backend 7m`, `frontend 1m`, `postgres 5m`) and `backend-hpa` now report `cpu: 7%/70%`. |
| **Q1 — Documentation & Submission** | 4 | **PARTIAL (PR Pending)** | `README.md`, `REPORT.md`, `REPORT.docx`, GitHub fork (`https://github.com/saumyagupta34/SSED-ESE-Set-A`), and `origin/main` push completed. PR to `atindeRR/SSED-ESE-Set-A` awaits student roll number confirmation. |
| **Q2.A — Backend `/metrics` & Prometheus Scrape** | 12 | **PASSED** | `prom-client` exposes `http_requests_total` and Node default metrics at `/metrics`; Prometheus (`monitoring` namespace) targets `bookstore-backend`, `kube-state-metrics`, and `kubernetes-cadvisor` are all `UP`. |
| **Q2.A — Three PromQL Queries & Explanation** | 8 | **PASSED** | Executed and captured all 3 PromQL queries in Prometheus UI and via `/api/v1/query` with live series data. |
| **Q2.B — Grafana Datasource & Dashboard (4 Panels)** | 15 | **PASSED** | Provisioned `Prometheus` datasource and `Online Bookstore Monitoring` dashboard (`grafana/online-bookstore-dashboard.json`) with all 4 panels populated with real data. |
| **Q2.C — Grafana Alert Rule (>5% 5xx for 2m)** | 10 | **PASSED** | Provisioned `High HTTP 5xx Error Rate (> 5%)` (`interval: 10s`, `for: 2m`, minimum traffic `> 0.05 req/s`). Demonstrated live `Normal -> Pending (15s) -> Alerting (136s)` transition via `/api/simulate-error`. |
| **Q2.D — Monitoring Verification & Documentation** | 5 | **PASSED** | Exported `prometheus/prometheus.yml`, `grafana/online-bookstore-dashboard.json`, `grafana/alert-rule.json`, screenshots, and instructions. |

---

## 2. Q1 Implementation Details & Evidence

### Containerization & Registry Push
- **Backend ([backend/Dockerfile](backend/Dockerfile)):** Multi-stage `node:20-alpine` build installing production dependencies (`npm install --omit=dev`), running as non-root `node` user on port `3000`. Supports `DATABASE_URL` or individual `DB_HOST`, `DB_PORT`, `DB_NAME`, `POSTGRES_USER`, `POSTGRES_PASSWORD` environment variables with startup retry logic (`initDb`).
- **Frontend ([frontend/Dockerfile](frontend/Dockerfile)):** Multi-stage build (`node:20-alpine` Vite production bundle -> `nginx:1.27-alpine`). Updated [frontend/src/main.jsx](frontend/src/main.jsx) to use `import.meta.env.VITE_API_URL ?? ''` so Nginx proxies `/api/` to `http://backend:3000/api/` via Kubernetes Service DNS.
- **Pushed Images:**
  - `saumyaa0318/bookstore-backend:1.0.0` (`sha256:a3bbc0a8285ea57e0a9ac4c642d9f2a4d7cdf8656058457bb107f45d39af4922`, `219MB`)
  - `saumyaa0318/bookstore-frontend:1.0.0` (`sha256:1de58134afcbcf3802eb0bad07c40f44f667ec353e83e5acb5916eab8d4b63ff`, `73.8MB`)

### Kubernetes Deployment, Ingress, HPA & Persistence
- Applied manifests `k8s/00-namespace.yaml` through `k8s/08-hpa.yaml`, plus `ingress-nginx` (Kind provider) and `metrics-server` (`--kubelet-insecure-tls`).
- **Verification (`http://localhost` with `Host: bookstore.local`, and `http://localhost:18080`):**
  - `GET /health` -> `200 {"status":"ok","db":"connected"}`
  - `GET /api/books` -> `200` returning 4 books (including persisted book #4 `Site Reliability Engineering` after PostgreSQL pod deletion & recreation).
  - `POST /api/orders` -> `201 {"message":"Demo order accepted","bookIds":[1],"orderId":"ORD-1797571855608"}`
  - `GET /metrics` via Ingress -> `200`
  - `kubectl get ingress -n bookstore` -> `bookstore-ingress   nginx   bookstore.local   localhost   80`
  - `kubectl get hpa -n bookstore` -> `backend-hpa   Deployment/backend   cpu: 7%/70%   1   3   1`
  - `kubectl top pods -n bookstore` -> `backend 7m / 23Mi`, `frontend 1m / 13Mi`, `postgres 5m / 21Mi`

![Campus Bookstore UI and Order Confirmation](screenshots/01-bookstore-ui-order.png)

*Figure 1: Live Campus Bookstore UI (`http://localhost:18080/`) showing the book catalogue and confirmed demo order.*

![Terminal Output Rendered from Saved Verification JSON](screenshots/09-terminal-k8s-evidence.png)

*Figure 2: Terminal evidence image rendered from saved `evidence/verification_results.json` outputs (`docker images`, `kubectl get nodes`, `kubectl get all,pvc,ingress,cm,secret -n bookstore`, `kubectl get pods,svc,cm -n monitoring`).*

---

## 3. Q2 Monitoring, PromQL, Dashboard & Alerting

### Prometheus Scrape Verification
- `monitoring/01-prometheus.yaml` deploys Prometheus (`quay.io/prometheus/prometheus:v2.54.1`) with RBAC (`ClusterRole` + `ServiceAccount`) so it scrapes:
  - `bookstore-backend` (`http://backend.bookstore.svc.cluster.local:3000/metrics`) — **UP**
  - `kube-state-metrics` (`http://kube-state-metrics.monitoring.svc.cluster.local:8080/metrics`) — **UP**
  - `kubernetes-cadvisor` (`https://kubernetes.default.svc:443/api/v1/nodes/desktop-control-plane/proxy/metrics/cadvisor`) — **UP**

![Prometheus Targets UP](screenshots/02-prometheus-targets.png)

*Figure 3: Prometheus Targets page showing `bookstore-backend`, `kube-state-metrics`, and `kubernetes-cadvisor` all `UP`.*

### PromQL Queries & Interpretation

1. **Query 1 — HTTP Request Rate:** `sum(rate(http_requests_total[5m]))`  
   Computes total backend HTTP requests per second across all routes and status codes over a 5-minute window (observed `~0.36–0.67 req/s`).
   ![PromQL Query 1](screenshots/03-promql-q1-req-rate.png)

2. **Query 2 — HTTP Requests Grouped by Status Code:** `sum by (status_code) (http_requests_total)`  
   Breaks down cumulative request volume by HTTP response status (`200`, `201`, `500`), enabling immediate visibility into error spikes.
   ![PromQL Query 2](screenshots/04-promql-q2-status-codes.png)

3. **Query 3 — Namespace Container CPU Usage:** `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))`  
   Aggregates actual container CPU core utilization across all workloads in `bookstore`, excluding pause (`POD`) and empty cgroup entries (`~0.0115 cores`).
   ![PromQL Query 3](screenshots/05-promql-q3-cpu-usage.png)

### Grafana Dashboard (`Online Bookstore Monitoring`)
- Provisioned automatically via `monitoring/03-grafana.yaml` & `monitoring/04-grafana-dashboards.yaml` (exported in [grafana/online-bookstore-dashboard.json](grafana/online-bookstore-dashboard.json)).
- Displays all 4 required panels with live collected metrics: HTTP Request Rate Over Time, HTTP Requests Grouped by Status Code, Backend CPU Usage (Bookstore Namespace), and Backend Pod Availability / Readiness (`1`).

![Grafana Dashboard](screenshots/06-grafana-dashboard.png)

*Figure 4: Grafana `Online Bookstore Monitoring` dashboard showing all four populated panels.*

### Grafana Alert Rule (`High HTTP 5xx Error Rate (> 5%)`)
- **Query A (Error Rate %):** `((sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100`
- **Query B (Traffic Volume):** `sum(rate(http_requests_total[5m]))`
- **Condition C (Math):** `$A > 5 && $B > 0.05` (`interval: 10s`, `for: 2m`, `noDataState: OK`)
- **False-Alert Prevention:** Requiring `$B > 0.05` (minimum 3 requests/min) and `or vector(0)` + `noDataState: OK` ensures zero false positives during idle periods or when no `5xx` series exists yet.
- **Controlled Firing Demonstration:** Triggered `/api/simulate-error` over 2.5 minutes:
  - `t=0s`: `A=0.00%`, `B=0.457/s`, `state=Normal`
  - `t=15s`: `A=21.79%`, `B=0.583/s`, `state=Pending`
  - `t=121s`: `A=39.77%`, `B=0.618/s`, `state=Pending`
  - `t=136s`: `A=41.21%`, `B=0.639/s`, `state=Alerting` (`Firing`)
  - After error traffic stopped, rule returned to `Normal`.

![Grafana Alert Firing Detail](screenshots/07-grafana-alert-firing.png)

*Figure 5: Grafana alert rule detail view showing `High HTTP 5xx Error Rate (> 5%)` actively `Firing` (`A=12.09677%`, `B=0.43509 req/s`).*

![Grafana Alert Rules List](screenshots/08-grafana-alert-list.png)

*Figure 6: Grafana Alert rules summary showing `1 firing`.*

---

## 4. Caveats & Remaining Manual Steps

1. **GitHub Pull Request:** Fork `https://github.com/saumyagupta34/SSED-ESE-Set-A` is configured and pushed; opening the Pull Request to `atindeRR/SSED-ESE-Set-A` awaits confirmation of the student's **University Roll Number** for the PR description.
2. **Cluster Addons Installed for Verification:** `ingress-nginx` (Kind provider) and `metrics-server` (`--kubelet-insecure-tls`) were installed into the cluster (`ingress-nginx` and `kube-system` namespaces) so Ingress routing and HPA CPU metrics work end-to-end.
3. **Demo Secrets:** `k8s/02-secret.yaml` and `monitoring/03-grafana.yaml` use demo credentials (`bookstore`/`change-me` and `admin`/`admin`) for local verification; replace them before any shared/production deployment.

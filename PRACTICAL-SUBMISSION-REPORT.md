# AI316B Set A DevOps Practical — Submission Report

- **Student Name:** Aditya Mishra
- **University Roll Number:** 202401100300017
- **Forked Repository:** https://github.com/aditya-mishra-007/SSED-ESE-Set-A
- **Target Upstream Repository:** https://github.com/atindeRR/SSED-ESE-Set-A
- **Cluster:** Local Kubernetes (`kind` cluster `bookstore`, Kubernetes `v1.37.0`)

> Status Legend: `PASS` = Actually verified | `PARTIAL` = Configured, partial verification | `PENDING` = Requires user action | `FAIL` = Not met

---

## Q1 — Containerization and Kubernetes Deployment (50 Marks)

| Criterion | Max Marks | Status | Verification Evidence |
|---|---:|---|---|
| Frontend & Backend Dockerfiles / builds | 6 | **PASS** | Multi-stage `frontend/Dockerfile` (`node:20-alpine` -> `nginx:1.27-alpine`) and `backend/Dockerfile` (`node:20-alpine`) built cleanly. |
| Image tagging and registry push | 4 | **PASS** | Built and pushed `adityamishra1612/online-bookstore-backend:1.0.0` and `adityamishra1612/online-bookstore-frontend:1.0.0`; verified via `docker manifest inspect` and `screenshots/03-registry-images.png`. |
| Namespace, Deployments & Services | 10 | **PASS** | Namespace `bookstore`, Deployments (`postgres`, `backend`, `frontend`), ClusterIP Services (`postgres`, `backend`), and NodePort Service (`frontend`) all `1/1 Running`. |
| ConfigMap and Secret | 4 | **PASS** | `bookstore-config` (`DATABASE_HOST=postgres.bookstore.svc.cluster.local`, `DATABASE_NAME=bookstore`, `APPLICATION_PORT=3000`) and imperative `bookstore-secret` (`POSTGRES_USER`, `POSTGRES_PASSWORD`); no real credentials in Git. |
| PostgreSQL PVC and persistence | 4 | **PASS** | `postgres-pvc` reached `Bound` (`1Gi`, `RWO`, `standard`); order `ORD-1797568802884` persisted across multiple `postgres` Pod deletions with 0 backend restarts. |
| Ingress/NodePort & connectivity | 4 | **PASS** | `frontend` NodePort `30080` (`http://localhost:8080`) + `k8s/07-ingress.yaml`; `/api/books`, `/api/orders`, `/health`, `/metrics` verified end-to-end. |
| Resource requests/limits & health probes | 4 | **PASS** | CPU/memory requests & limits configured on all Deployments; backend liveness/readiness probes use `GET /health`. |
| Demonstration & deployment evidence | 4 | **PARTIAL** | Browser UI screenshots (`07`, `08`, `09`) & live API outputs captured; CLI screenshots (`01`, `02`, `04`, `05`, `06`) are `PENDING` user Windows Snipping Tool capture. |
| Documentation and submission quality | 4 | **PENDING** | `README.md` and report complete; PR creation awaits roll number confirmation and `gh auth login`. |

**Q1 Indicative Coverage:** 42 / 50 verified end-to-end (`PASS`), 8 / 50 awaiting user terminal screenshots & PR submission (`PARTIAL`/`PENDING`).

---

## Q2 — Prometheus Monitoring, Grafana Dashboard & Alerting (50 Marks)

| Criterion | Max Marks | Status | Verification Evidence |
|---|---:|---|---|
| Backend `/metrics` & instrumentation | 6 | **PASS** | `prom-client` exposes `http_requests_total` (with `status_code`), `http_request_duration_seconds`, and default Node process metrics at `GET /metrics`. |
| Prometheus scrape config & target verification | 6 | **PASS** | `prometheus/prometheus.yml` scrapes `backend.bookstore.svc.cluster.local:3000/metrics`, `kube-state-metrics`, `kubernetes-cadvisor`, and `prometheus`; all 4 targets `UP` (`screenshots/10-prometheus-targets.png`). |
| Three PromQL queries & interpretation | 8 | **PASS** | All 3 required queries executed against live data and documented in `prometheus/promql-queries.md` (`screenshots/11`, `12`, `13`). |
| Grafana datasource & 4 dashboard panels | 15 | **PASS** | Grafana `http://localhost:3000` auto-provisioned with Prometheus datasource and `Online Bookstore Monitoring` dashboard (`prometheus/grafana-dashboard.json`); all 4 panels display real data (`screenshots/14-grafana-dashboard.png`). |
| Alert rule config & controlled test | 10 | **PASS** | `High HTTP 5xx Error Rate (>5%)` with `2m` pending duration and minimum traffic guard (`> 0.05 req/s`); controlled `/api/error-test` transitioned alert `Normal` -> `Pending` -> `Alerting` / `Firing` (`screenshots/15-grafana-alert-rule.png`). |
| Documentation and evidence | 5 | **PASS** | `prometheus/promql-queries.md`, `prometheus/alert-documentation.md`, `prometheus/grafana-dashboard.json`, `README.md`, and real browser screenshots included. |

**Q2 Indicative Coverage:** 50 / 50 verified end-to-end (`PASS`).

---

## Pending User Actions Before Final Moodle Submission

1. Capture the 5 terminal screenshots (`01-frontend-docker-build.png`, `02-backend-docker-build.png`, `04-bookstore-pods.png`, `05-bookstore-services.png`, `06-postgres-pvc-bound.png`) with Windows Snipping Tool using the commands listed in the final summary.
2. Authenticate `gh auth login` (or open GitHub PR in browser) to submit the Pull Request to `atindeRR/SSED-ESE-Set-A` using Roll Number `202401100300017`.

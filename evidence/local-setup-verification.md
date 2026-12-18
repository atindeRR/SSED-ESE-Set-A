# Local setup and runtime verification (2026-12-18)

## Environment

- Docker CLI/Engine 29.9.3; `docker info` and daemon connectivity verified. Docker Desktop was signed in as `atomvice`.
- kubectl v1.36.1, Kustomize v5.8.1 (bundled with kubectl), Minikube v1.39.0, Kubernetes v1.37.0.
- Node.js v24.22.1, npm 11.19.1, PowerShell 7.7.0.
- Kind and standalone Kustomize/promtool are not installed. Prometheus v3.17.0's bundled `promtool` validated the static config/rules.

## Root causes and fixes

- **Backend CrashLoopBackOff:** previous logs showed PostgreSQL `28P01 password authentication failed` for `bookstore_user`. PostgreSQL logs confirmed it initialized its cluster on the existing PVC. Its startup password authenticated successfully, but an in-memory comparison proved it differed from the current `bookstore-db` Secret; the username matched. The Secret had been changed after PostgreSQL initialized, leaving backend `DATABASE_URL` with a password PostgreSQL did not use. I synchronized the Kubernetes Secret to the password already active in the PostgreSQL Pod. The DB password itself was not changed, and the PVC/database were not deleted or recreated. Backend Pods were restarted to reload the corrected Secret.
- **Grafana 0/1:** logs showed provisioning failed because the 15-second alert-group interval did not divide evenly into Grafana's default 10-second evaluation scheduler. Changed the group interval to 10 seconds in both the standalone Grafana provisioning file and Kubernetes ConfigMap, patched only that ConfigMap, and restarted Grafana.
- Updated `scripts/create-secret.ps1` to preserve an existing `bookstore-db` Secret on reruns. It only prompts for database credentials when that Secret is absent, preventing accidental drift from the password persisted in PostgreSQL. Grafana credentials remain separately prompted.

## Runtime verification

- Backend health: HTTP 200, `{"status":"ok"}`.
- Catalogue: HTTP 200, 2 books returned.
- Demo order: HTTP 201, `ORD-1`; PostgreSQL query confirmed 2 books and 1 persisted order.
- Frontend Nginx `/api/books` proxy: returned 2 books through the backend Service.
- Prometheus backend scrape: both backend targets UP at `/metrics`.
- All three required PromQL expressions returned successful Prometheus API responses: request rate (1 series), requests by status code (2 series), container CPU cores (1 series).
- Grafana `/api/health`: database `ok`, version 13.4.0. Logs confirm alert provisioning completed. Grafana Deployment rollout succeeded and Pod is Ready.
- Current Pods: backend 2/2, frontend 2/2, PostgreSQL 1/1, Prometheus 1/1, kube-state-metrics 1/1, Grafana 1/1. `postgres-data` remains Bound to its existing 2 GiB volume.

## Checks and remaining evidence

- Kubernetes API server-side dry-run passed before deployment. Prometheus `promtool check config` and `check rules` passed.
- Docker Compose config with placeholder variables, Node syntax, PowerShell parser, dashboard JSON, and `git diff --check` passed.
- Docker images were built and pushed previously: backend digest `sha256:30ffd042e6defb1dacb025b03de97721f302de925f9bc9fd9e165dbb9d2e2da7`; frontend digest `sha256:86bc4765a5b23745e8d5bcab83d18292d7f5a6bdd904a57215b54675d3eb654b`. No rebuild was needed for these config/script changes.
- See the final verification section below and [`README.md`](README.md) for the screenshots collected and the two evidence gaps. No credentials are recorded in this evidence file.

## Final monitoring verification and order evidence (2026-12-18)

- Grafana administrator authentication succeeded using the current Kubernetes Secret held only in memory; the API reported `isGrafanaAdmin=true`. No credential value was printed or added to a file.
- Grafana's Prometheus datasource health returned `OK` and `Successfully queried the Prometheus API`.
- Grafana search returned one dashboard named `Online Bookstore Monitoring`. The deployed dashboard displayed actual request rate, status-code groups, backend CPU, and backend readiness (2) across the two dashboard screenshots in this folder.
- The Grafana-managed rule `Bookstore HTTP 5xx rate above 5%` was present. Its PromQL compares the 5-minute HTTP 5xx fraction to `> 5` percent and includes minimum traffic `> 0.1 requests/second`; `for` is `2m`. The configuration and pending-duration screenshots show these settings. A controlled outage test previously caused the Grafana-managed alert to enter Firing. PostgreSQL was restored to one replica afterward; the alert is no longer active. The current post-test Prometheus 5xx series can remain visible briefly because the rate query uses a 5-minute window.
- The final Prometheus target API returned both `bookstore-backend` targets with `health=up` and no last error.
- All three live PromQL API queries returned data: request rate (1 series, about `0.744 req/s` at the final query), grouped status rates (3 series; test-time 5xx history remains inside the 5-minute range), and container CPU (8 returned container series across current/recent pods). The saved query screenshots were captured during the live test window.
- The deployed frontend was opened at `http://localhost:18080/` and showed the two books. A demo order submission through the real frontend succeeded; its JavaScript confirmation said `Demo order accepted`. The frontend screenshot documents the catalogue. The confirmation alert could not be captured by the available browser screenshot interface while it was open.
- Backend route inspection found `POST /api/orders`, which inserts and returns the created row with HTTP 201, but no GET order retrieval or status route. The earlier API call returned HTTP 201 for `ORD-1`. A later read-only query against PostgreSQL confirmed the persisted `ORD-1` row with book IDs `{1}` and UTC creation time `2026-12-18 06:03:33`. No new order was created for evidence collection. Consequently, `03-bookstore-demo-order.png` is explicitly missing; no synthetic response or screenshot was made.
- Final Kubernetes API output showed both backend Pods, both frontend Pods, PostgreSQL, Prometheus, Grafana, and kube-state-metrics Ready. `postgres-data` stayed Bound to its existing `pvc-099bc02a-d2f9-4cb2-a0ec-869125242d5b` 2 GiB volume. The terminal tool returned the live `kubectl get pods,svc,pvc -n bookstore -o wide` output, but the desktop UI bridge did not expose a terminal window for a genuine resource screenshot; none was fabricated.
- Evidence files and known screenshot gaps are indexed in [`README.md`](README.md).

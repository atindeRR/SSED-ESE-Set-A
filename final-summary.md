# Final Submission Summary

- **Project:** Online Bookstore — SSED ESE Set A
- **Branch:** `submission/online-bookstore-monitoring`
- **Submission date:** 2026-12-18

## Verified deployment

- Frontend: `http://127.0.0.1:8081/`
- Prometheus: `http://127.0.0.1:19090/`
- Grafana: `http://127.0.0.1:3001/` (admin password remains in the Kubernetes Secret)
- Docker Hub: [frontend image](https://hub.docker.com/r/akashkush24/bookstore-frontend/tags) and [backend image](https://hub.docker.com/r/akashkush24/bookstore-backend/tags)
- GitHub fork: https://github.com/akashh-create/SSED-ESE-Set-A
- Existing PR: [atindeRR/SSED-ESE-Set-A#186](https://github.com/atindeRR/SSED-ESE-Set-A/pull/186) — open; no new PR was created and it was not merged.

The published `v1` images support `linux/amd64` and `linux/arm64`. The current
backend replica, both frontend replicas, PostgreSQL, Grafana, Prometheus, and
kube-state-metrics were running and Ready in the captured status outputs.
PostgreSQL's 1Gi PVC was Bound. The post-demo health check returned
`{"status":"ok","database":"ok"}`, `/api/demo-error` returned HTTP 404, and all
four Prometheus targets were UP. One older backend Pod remained Terminating
after the environment-reset rollout; the replacement replica was Ready and the
deployment rollout succeeded. All four dashboard panels displayed live data:

| Panel/query | Captured result |
|---|---:|
| HTTP request rate | 1.4381 requests/second |
| HTTP requests by status | 200: 303; 500: 115 |
| Backend CPU | 0.01014 cores |
| Backend Pods Ready | 1 |

During the controlled error demonstration, the alert expression returned
26.3698%, above its 5% threshold, and the Grafana rule evaluation API reported
`state: firing`, `health: ok`. The rule evaluates every 30 seconds, requires at
least 20 requests in the previous 5 minutes, and has a 2-minute pending period.
See [the populated dashboard screenshot](evidence/grafana-dashboard-panels.png),
[alert configuration screenshot](evidence/grafana-alert-configuration.png),
[Firing-state screenshot](evidence/grafana-alert-firing.png), and
[captured rule evaluation response](evidence/grafana-alert-state.json).

## Q1 marking-criteria audit — 50 marks

| Criterion | Weight | Audit |
|---|---:|---|
| Frontend/backend Dockerfiles and image builds | 6 | **PASS** — both images built and the local API was exercised. |
| Image tagging and Docker Hub push | 4 | **PASS** — public `v1` tags under `akashkush24`; architecture manifests are in `evidence/dockerhub-*-v1.json`. |
| Namespace, Deployments and Services | 10 | **PASS** — workloads Ready in `bookstore`; deployment and service outputs are included in `evidence/`. |
| ConfigMap and Secret configuration | 4 | **PASS** — application configuration is in Kubernetes resources; sensitive values are not committed. |
| PVC and persistence | 4 | **PARTIAL** — 1Gi PostgreSQL PVC is Bound; persistence across a deliberate Pod recreation was not tested. |
| NodePort and application connectivity | 4 | **PASS** — frontend NodePort 30080 is configured; the app is reachable through the running local port-forward. |
| Resource limits and health probes | 4 | **PASS** — workload manifests define requests/limits and backend health probes. |
| Deployment demonstration and evidence | 4 | **PASS** — cluster status, health, API, storefront and monitoring evidence are saved. |
| Documentation and submission | 4 | **PASS** — README, this audit, evidence archive, fork and existing PR are provided. |

## Q2 marking-criteria audit — 50 marks

| Criterion | Weight | Audit |
|---|---:|---|
| Metrics endpoint and application instrumentation | 6 | **PASS** — `/metrics` exposes application HTTP metrics; sample output is in `evidence/backend-metrics.txt`. |
| Prometheus scrape configuration and target | 6 | **PASS** — backend, Kubernetes and cAdvisor targets are included in `evidence/prometheus-targets.json` and target screenshot. |
| Three PromQL queries and interpretation | 8 | **PASS** — request rate, status totals and CPU queries/results and UI screenshots are included. |
| Grafana datasource and dashboard panels | 15 | **PASS** — provisioned dashboard has four populated panels; see `monitoring/grafana-dashboard.json` and the dashboard screenshot. |
| Alert rule configuration and demonstration | 10 | **PASS** — provisioned >5% 5xx rule and live Firing state are evidenced above. |
| Documentation and monitoring evidence | 5 | **PASS** — README, query results, rule outputs and UI screenshots are included. |

## Evidence included

`evidence/` contains the genuine storefront, Prometheus, Grafana and PromQL
screenshots; live Prometheus query responses; Kubernetes resource/PVC outputs;
application health, metrics, catalogue and demo-order responses; Docker Hub
image manifests; and provisioned Grafana dashboard/alert API data. Deployment
manifests, scripts, Prometheus configuration and Grafana dashboard/alert
configuration are included in the repository and submission ZIP.

## Remaining limitations

- PVC binding is verified, but a destructive Pod-recreation persistence test was intentionally not performed.
- The demo order endpoint is a non-persistent example by design.
- Grafana rule evaluation reached **Firing**; delivery to an external notification receiver was not configured or tested.
- The API provides `GET /api/books/:id`, but the current frontend has no dedicated book-details control.
- An older backend Pod remained Terminating after the controlled-demo environment reset; the replacement Pod is Ready and service health is OK.

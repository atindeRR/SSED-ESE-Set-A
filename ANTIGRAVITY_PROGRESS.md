# Antigravity Recovery — SSED-ESE-Set-A

## Project
- Student fork: https://github.com/Praveersi/SSED-ESE-Set-A
- Upstream: https://github.com/atindeRR/SSED-ESE-Set-A
- Default branch: main
- Task: Set A ESE (AI316B), Online Bookstore deployment and monitoring
- Marks: Q1 50 (Docker + Kubernetes), Q2 50 (Prometheus + Grafana + alerting)
- Official spec currently in repository README.md. If the student also supplies an official PDF, read the complete PDF and treat it as the authoritative assessment specification; compare it with README and report discrepancies.
- Do not assume this repo is the old TaskFlow mock.

## Known repository state (inspected 2026-12-18)
- React + Vite frontend, Node.js/Express backend, PostgreSQL database.
- backend/src/server.js already has /health, /api/books, /api/orders, /metrics; uses pg and prom-client.
- Backend initializes books table and seeds two books.
- Frontend calls API with VITE_API_URL or defaults to http://localhost:3000. Configure production/browser API via same-origin Nginx reverse proxy (/api -> backend service); avoid embedding localhost in built production bundle.
- backend/package.json includes express, cors, pg, prom-client.
- frontend/package.json includes React, React DOM, Vite and React plugin.
- .env.example uses POSTGRES_DB=bookstore, POSTGRES_USER=bookstore, POSTGRES_PASSWORD=change-me, DATABASE_URL=postgresql://bookstore:change-me@db:5432/bookstore, PORT=3000.
- Empty placeholders in starter: backend/Dockerfile, frontend/Dockerfile, docker-compose.yml; all k8s/*.yaml (00 namespace, 01 configmap, 02 secret, 03 PVC, 04 DB, 05 backend, 06 frontend, 07 ingress, 08 HPA); prometheus/prometheus.yml.
- Existing frontend/nginx.conf proxies /api/ and /metrics to backend:3000 (verify proxy paths and Kubernetes service DNS).
- GitHub fork permissions were verified writable by connected GitHub integration; local Antigravity still needs working git credentials.

## User environment (reuse; inventory before changes)
- Windows 11 + WSL2 Ubuntu 22.04.
- Docker Desktop with WSL integration; Docker CLI and Compose available in WSL.
- Git, Node/npm, VS Code available.
- Minikube installed in WSL using Docker driver; cluster has been stopped, not deleted. Run `minikube start` and verify; do not recreate unnecessarily.
- kubectl v1.38.0, Minikube v1.39.0, Helm v4.3.0, Terraform v1.17.3 in WSL.
- Prometheus and Grafana were previously deployed in Minikube namespace `monitoring`; user has used Grafana port-forward `kubectl port-forward -n monitoring svc/grafana 3000:80` and Prometheus DNS `http://prometheus-server.monitoring.svc.cluster.local`. Verify current cluster state before relying on these.
- VirtualBox Ubuntu Server 22.04 VM exists (2 GB RAM, 2 CPUs, NAT + Host-only); Docker installed inside VM. Guest host-only IP previously 192.168.56.101, host IP 192.168.56.1. Do not use unless required.
- Minikube consumes significant resources; WSL memory ~7.6 GiB total, 16 threads. Avoid unnecessary duplicate clusters/monitoring installations.
- Prior Docker cleanup removed old TaskFlow project resources. Keep Minikube and other unrelated reusable images/volumes. Do not run broad prune commands.

## Assessment checklist — complete every requirement and verify
### Q1 (50)
1. Review app source and correct any genuine integration bugs while preserving baseline behavior.
2. Build optimized backend Dockerfile; frontend must use multi-stage Vite build + Nginx runtime.
3. Build and tag both images; push to Docker Hub or another accessible registry. Use user's authenticated registry namespace; never assume credentials. If login is required, ask user to authenticate in terminal without sharing tokens.
4. Namespace `bookstore`.
5. Deploy frontend, backend, PostgreSQL.
6. ClusterIP services for backend and PostgreSQL; frontend Ingress if feasible, otherwise NodePort or port-forward.
7. ConfigMap for non-sensitive settings; Secret for DB credentials. Never commit real credentials. Use safe placeholders/sample values or documented secret creation commands; ensure generated local secret files are gitignored.
8. PostgreSQL PVC and persistence; verify Bound if dynamic provisioning available.
9. CPU/memory requests and limits for frontend/backend.
10. Backend liveness + readiness probes on /health.
11. DB DNS/service connection from backend.
12. Verify pods/services/PVC, browser-accessible frontend, book catalogue and successful POST demo order.
13. Save exact image names, URLs, and verification evidence.

### Q2 (50)
1. Verify /metrics exposes Prometheus metrics. HTTP request counter must include status_code label; avoid unbounded path labels (normalize routes).
2. Ensure HTTP request counts and default process metrics; use cAdvisor/container metrics for CPU if present. Do not claim process metrics are container metrics.
3. Configure Prometheus to scrape backend Service in bookstore namespace; target must be UP.
4. Execute and document:
   - sum(rate(http_requests_total[5m]))
   - sum by (status_code) (http_requests_total)
   - sum(rate(container_cpu_usage_seconds_total{namespace="bookstore",container!="",container!="POD"}[5m]))
   Explain missing data if cAdvisor or relevant metrics are unavailable and implement a suitable monitoring path.
5. Grafana data source Prometheus and dashboard exactly named "Online Bookstore Monitoring".
6. Dashboard panels: HTTP request rate; requests grouped by status; backend CPU; Pod availability/readiness if kube-state-metrics is available. Export dashboard JSON into repository.
7. Grafana alert: HTTP 5xx percentage >5% for 2 minutes, minimum-traffic guard to avoid zero-traffic false positives, evaluation interval, meaningful name. Demonstrate by controlled synthetic/test requests or simulated metric where practical. No external email required.
8. Evidence: metrics endpoint, target UP, queries/results, dashboard panels, alert rule and evaluation status; screenshots saved in repo.

## Execution rules
- Work only in the student's fork. Create/use a feature branch, never commit assessment work directly to main. Do not push to upstream.
- First run git status, inspect branch/remotes, and preserve any student changes. Never overwrite or reset uncommitted work.
- Read the entire README and any supplied PDF including tables, screenshots, appendices. Make a concise requirement-to-file checklist.
- Inspect installed tools, current Minikube profile/context, namespace, monitoring resources, Docker images, volumes and network before changing anything. Reuse existing setup.
- Use standard Kubernetes resources; no cloud-provider-specific services.
- Do not install duplicate Prometheus/Grafana if existing monitoring stack is usable. Use Helm only if needed and compatible with installed Helm version.
- Do not expose secrets, commit passwords/tokens, use unsafe public NodePorts, or put secrets into image layers.
- Do not run destructive commands (delete namespaces, PVCs, volumes, clusters, VM, Docker prune) without explaining impact and getting user approval.
- Build and test locally first where efficient, then deploy. Use readiness waits, inspect events/logs, troubleshoot and retry.
- Never fabricate successful builds, image pushes, live URLs, screenshots or test results. Mark blocked items honestly and give exact required user action.
- Capture genuine screenshots/terminal outputs only. Keep screenshots organized under evidence/.
- Make progress commits after coherent milestones; push feature branch frequently.
- Keep concise, detailed records in this file after every milestone: completed, pending, exact commands, current environment/context, resource names, image tags, app URL, monitoring URLs, test results, commit SHA, blockers and next action.
- If usage limit/session interruption occurs: stop, save all files, write this file, commit/push safely if possible. On restart, read this file, run git status/log/branch/remote, inspect actual cluster state, then continue from first incomplete checklist item. Never restart from scratch without checking.

## Required repository deliverables
- Dockerfiles, docker-compose.yml (useful local reproducible baseline if appropriate), Kubernetes YAML manifests.
- Prometheus configuration and scrape verification notes.
- Grafana dashboard JSON export; alert provisioning/configuration if practical.
- PromQL query explanations/results.
- Updated README with fork links, architecture, prerequisites, exact commands, image names, secrets setup, deployment/app/Prometheus/Grafana URLs, verification, cleanup, and limitations.
- evidence/ screenshots and test outputs.
- This recovery file updated throughout.

## GitHub finalization
- Fork: Praveersi/SSED-ESE-Set-A
- Upstream PR base: atindeRR/SSED-ESE-Set-A:main
- Feature branch in fork (e.g. `feat/bookstore-k8s-monitoring`).
- Commit/push to fork; verify remote points to Praveersi fork.
- Create PR from `Praveersi:feature-branch` to `atindeRR:main` only after implementation is complete and checked.
- PR description needs student's name, university roll number (ask user; do not invent), deployment details, app URL, task summary, tests/evidence.
- Do not merge PR. Capture PR URL.
- Moodle deliverables: fork URL, PR URL, source/config, screenshots/evidence, README.

## Current progress
- **Branch:** `feat/bookstore-k8s-monitoring` (fork `origin` = `https://github.com/Praveersi/SSED-ESE-Set-A.git`, read-only `upstream` = `https://github.com/atindeRR/SSED-ESE-Set-A.git`).
- **Student:** Praveer Singh (`202401100300181`).
- **Completed:**
  - Inspected environment in WSL `Ubuntu`: Docker `29.9.3`, kubectl `v1.38.0`, Minikube `v1.39.0` (started existing cluster), Helm `v4.3.0`, existing `monitoring` namespace (`prometheus-31.3.1` + `grafana-10.5.15`).
  - Fixed `backend/src/server.js` (supports `DB_HOST`/`DB_PORT`/`DB_NAME`/`DB_USER`/`DB_PASSWORD` or `DATABASE_URL`, normalized unmatched routes in `http_requests_total`, DB retry loop in `initDb()`, DB check in `/health`).
  - Fixed `frontend/src/main.jsx`, `frontend/vite.config.js`, `frontend/nginx.conf` (same-origin `/api` requests in production bundle, verified no `localhost:3000` in built `/usr/share/nginx/html`).
  - Created `backend/Dockerfile`, `backend/.dockerignore`, `frontend/Dockerfile` (multi-stage Node + Nginx), `frontend/.dockerignore`, `docker-compose.yml`, `.gitignore`.
  - Built, tagged, and pushed images to Docker Hub (`falcon122`):
    - `falcon122/bookstore-backend:1.0.0` & `:latest` (`sha256:6ac9b6d671e6f3aae3adb0c02a4f27ea2e971b8f1a4e0f74181082eafb381685`)
    - `falcon122/bookstore-frontend:1.0.0` & `:latest` (`sha256:3fb812bd40e2c9e1709249aaf67e7413638087aff30364481e822deeac51a6d3`)
  - Deployed `k8s/00-namespace.yaml` through `k8s/06-frontend.yaml` in `bookstore` namespace (plus validated `07-ingress.yaml` and `08-hpa.yaml` via `kubectl apply --dry-run=client`).
  - Verified `postgres-6559d78784-v5f5q`, `backend-668c9544b7-nn7j4`, `frontend-8c9b97f58-xxfl9` Pods `1/1 Running` (`0` restarts), `postgres-pvc` `Bound` (`1Gi`, `RWO`, `standard`), `/health`, `/api/books`, `POST /api/orders`, and `/metrics`.
  - Configured Prometheus (`prometheus-server` ConfigMap in `monitoring`) with `15s` scrape/evaluation interval and saved `prometheus/prometheus.yml`; verified `kubernetes-service-endpoints` (`bookstore/backend`) `UP`, cAdvisor `UP`, `kube-state-metrics` `UP`, and all 3 required PromQL queries returning real data.
  - Imported Grafana dashboard `Online Bookstore Monitoring` (`uid: online-bookstore-monitoring`) with all 4 panels; exported JSON to `grafana/online-bookstore-dashboard.json` and provisioning files to `grafana/provisioning/`.
  - Created Grafana alert rule `Online Bookstore High HTTP 5xx Error Rate` (`uid: fg7m3bgrz0sn4d`, `for: 2m`, `interval: 30s`, minimum-traffic guard `$B > 0.01`, `noDataState: OK`) and exported to `grafana/alert-rule-5xx.json`.
  - Demonstrated alert rule firing via controlled synthetic invalid-price `POST /api/books` requests (`Normal` -> `Pending` -> `Firing` at `24.89%` error rate / `0.8175` req/s, then resolved back to `Normal`); saved `evidence/alert-firing-state.json`.
  - Captured all 10 screenshots and 5 CLI/API verification logs in `evidence/`:
    - `01-bookstore-catalogue.png`, `02-bookstore-demo-order.png`, `03-k8s-pods-services-pvc.png`, `04-prometheus-targets-up.png`, `05-promql-request-rate.png`, `06-promql-status-codes.png`, `07-promql-cpu-usage.png`, `08-grafana-dashboard.png`, `09-grafana-alert-firing.png`, `10-grafana-alert-rule-detail.png`
    - `alert-firing-state.json`, `api-and-metrics-check.txt`, `docker-images.txt`, `k8s-deployment-status.txt`, `promql-verification.txt`
  - Validated all `k8s/*.yaml`, `docker-compose.yml`, `prometheus/prometheus.yml`, and `grafana/*.json`.
  - Updated `README.md` preserving all official assessment instructions.
- **URLs:**
  - Application: `http://localhost:8080` (port-forward to `svc/frontend:80`) / NodePort `30080`
  - Prometheus: `http://localhost:9090` (in-cluster `http://prometheus-server.monitoring.svc.cluster.local`)
  - Grafana: `http://localhost:3000`
- **Git & Submission:**
  - Fork branch URL: `https://github.com/Praveersi/SSED-ESE-Set-A/tree/feat/bookstore-k8s-monitoring`
  - Implementation commit SHA: `eabbb41a6f72fe04d2134bb1afb0fedd258e66ec`
  - Pull Request URL: `https://github.com/atindeRR/SSED-ESE-Set-A/pull/45` (open, unmerged)
- **Next Action:** All Q1, Q2, evidence, documentation, push, and PR requirements are complete. Ready for Moodle submission (fork URL, PR URL, repo contents, screenshots, README).

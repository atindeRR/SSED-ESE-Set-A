# SSED ESE Set A — Progress Tracker

**Student:** Vidisha Goel (`2400291520277`)
**Fork:** https://github.com/Vidisha21Goel/SSED-ESE-Set-A
**Instructor Repo:** https://github.com/atindeRR/SSED-ESE-Set-A (branch: `main`)
**Started:** 2026-12-18 09:59 IST

## Checklist

- [x] **Phase 0: Preflight & Analysis**
  - [x] Inspect all starter files and verify traps
  - [x] Verify Docker, kubectl, minikube, helm, jq, curl, gh, hey
  - [x] Enable minikube `ingress` and `metrics-server` addons
  - [x] Configure `upstream` remote and git `user.name`
  - [x] Move original `README.md` to `docs/QUESTION_PAPER_SET_A.md`
  - [x] Write `PROJECT_ANALYSIS.md`
- [x] **Phase 1: Q1 Part A — Dockerization & Local Smoke Test**
  - [x] Fix `frontend/src/main.jsx`, `frontend/nginx.conf`, `backend/src/server.js`
  - [x] Add `.gitignore`, `frontend/.dockerignore`, `backend/.dockerignore`
  - [x] Write `frontend/Dockerfile`, `backend/Dockerfile`, `docker-compose.yml`
  - [x] Local `docker compose` smoke test (books + demo order 201)
  - [x] Tag and push `1.0.0` multi-arch images to Docker Hub & verify anonymous pull
- [x] **Phase 2: Q1 Part B — Kubernetes Deployment**
  - [x] Write `k8s/00-namespace.yaml` through `k8s/08-hpa.yaml`
  - [x] Apply manifests to `bookstore` namespace & verify Running/Ready/Bound
  - [x] Verify frontend catalogue, demo order, curl tests, and DB persistence
  - [x] Save Q1 evidence under `evidence/q1/`
- [x] **Phase 3: Q2 — Prometheus, Grafana & Alerting**
  - [x] Verify `/metrics` endpoint
  - [x] Write `prometheus/prometheus.yml` and monitoring manifests (`monitoring/`)
  - [x] Deploy Prometheus + kube-state-metrics + Grafana in `monitoring` namespace
  - [x] Generate traffic and verify `/targets` UP and 3 PromQL queries
  - [x] Provision `Online Bookstore Monitoring` dashboard (4 panels) & alert rule (`Bookstore HTTP 5xx error rate > 5%`)
  - [x] Run controlled 5xx alert demo (`Normal -> Pending -> Firing -> Normal`)
  - [x] Capture screenshots and command outputs under `evidence/q2/`
- [x] **Phase 4: Documentation, Packaging & PR**
  - [x] Write `docs/PROMQL_QUERIES.md`, `VIVA_NOTES.md`, `MOODLE_SUBMISSION.md`, `README.md`
  - [x] Write `FINAL_SUBMISSION_REPORT.md`
  - [x] Create zip `../Vidisha_Goel_2400291520277_SetA_Submission.zip`
  - [x] Commit & push all changes to `origin` (`Vidisha21Goel/SSED-ESE-Set-A`)
  - [ ] Create Pull Request to `atindeRR/SSED-ESE-Set-A` (awaiting user confirmation / manual PR)

# Moodle Submission — SSED (AI316B) ESE Set A

**Student Name:** Vidisha Goel
**University Roll No.:** 2400291520277
**Course / Exam:** SSED (AI316B) — End Semester Examination (Set A: Online Bookstore)

---

## 1. Ready-to-Paste Moodle Submission Text

- **Forked GitHub Repository URL:** https://github.com/Vidisha21Goel/SSED-ESE-Set-A
- **Pull Request URL (to Instructor Repo):** `https://github.com/atindeRR/SSED-ESE-Set-A/pull/<PR_NUMBER>` *(create via `gh pr create` or GitHub Compare URL in Section 6 of `FINAL_SUBMISSION_REPORT.md` and paste the final PR URL here before submitting on Moodle)*
- **Docker Hub Images:**
  - Frontend: `vidishagoel/bookstore-frontend:1.0.0` (https://hub.docker.com/r/vidishagoel/bookstore-frontend)
  - Backend: `vidishagoel/bookstore-backend:1.0.0` (https://hub.docker.com/r/vidishagoel/bookstore-backend)

### Short Project Summary
Containerized the Online Bookstore application (React/Vite + Nginx frontend, Node.js/Express + `prom-client` backend, PostgreSQL 16 database) with pinned multi-stage/non-root Dockerfiles and deployed it on Minikube in the `bookstore` namespace with ConfigMap, Secret, 1Gi PVC (`PGDATA` subpath), ClusterIP Services, `initContainers`, resource requests/limits, liveness/readiness probes, Ingress (`nginx`), and HPA (`autoscaling/v2`). Deployed Prometheus, `kube-state-metrics`, and Grafana in the `monitoring` namespace with provisioned data sources, the 4-panel `Online Bookstore Monitoring` dashboard, and the `Bookstore HTTP 5xx error rate > 5%` alert rule (`for: 2m`), verified through live traffic and controlled HTTP 500 testing (`Normal -> Pending -> Firing -> Normal`).

### Application & Monitoring URLs (Local Minikube Port-Forward)
- **Online Bookstore Frontend:** `http://localhost:8080` (`kubectl port-forward -n bookstore svc/frontend 8080:80`)
- **Prometheus UI & Targets:** `http://localhost:9090` (`kubectl port-forward -n monitoring svc/prometheus 9090:9090`)
- **Grafana UI:** `http://localhost:3001` (`kubectl port-forward -n monitoring svc/grafana 3001:3000`, demo login `admin` / `bookstore-grafana-demo`)

---

## 2. Moodle Attachment Checklist

- [ ] **Archive Zip:** `Vidisha_Goel_2400291520277_SetA_Submission.zip` (created in parent directory outside the repo; excludes `.git`, `node_modules`, `dist`, `.env`)
- [ ] **Fork URL pasted:** https://github.com/Vidisha21Goel/SSED-ESE-Set-A
- [ ] **PR URL pasted:** Confirmed open against `atindeRR/SSED-ESE-Set-A` (`main`)
- [ ] **Evidence Included:**
  - `evidence/q1/` (Docker build/push/pull logs, Kubernetes resources, API/frontend connectivity, Postgres pod deletion persistence proof, HPA/probes, Frontend UI screenshot)
  - `evidence/q2/` (`/metrics` output, Prometheus targets text & screenshot, PromQL query outputs & screenshots, Grafana dashboard & alert rule `Pending`/`Firing`/`Normal` screenshots and log)
  - `evidence/image-details.txt`
- [ ] **README & Docs Included:** `README.md`, `PROJECT_ANALYSIS.md`, `docs/PROMQL_QUERIES.md`, `docs/QUESTION_PAPER_SET_A.md`, `FINAL_SUBMISSION_REPORT.md`

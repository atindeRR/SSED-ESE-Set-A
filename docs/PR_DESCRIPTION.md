# Online Bookstore — Kubernetes Deployment & Monitoring (Set A)

- **Name:** Aryan Singh
- **University Roll Number:** 202401100300071
- **Fork Repository:** https://github.com/Aryansingh-ai/SSED-ESE-Set-A
- **Target Repository:** https://github.com/atindeRR/SSED-ESE-Set-A

## Deployment Details
- **Cluster:** Minikube (`bookstore` profile, Docker driver, Kubernetes v1.37.0) with `metrics-server` enabled
- **Namespaces:** `bookstore` (application workloads), `monitoring` (`kube-prometheus-stack`)
- **Container Images (Docker Hub):**
  - Backend: `aryan0826/bookstore-backend:1.0.1` (https://hub.docker.com/r/aryan0826/bookstore-backend)
  - Frontend: `aryan0826/bookstore-frontend:1.0.0` (https://hub.docker.com/r/aryan0826/bookstore-frontend)
  - Database: `postgres:16-alpine`
- **Application URL:** http://localhost:8000 (via `kubectl port-forward -n bookstore svc/frontend 8000:80`; any free local port, e.g. 8000; NodePort `30080` via `minikube -p bookstore service frontend -n bookstore --url`)
- **Monitoring URLs:**
  - Prometheus: http://localhost:9090 (`kubectl port-forward -n monitoring svc/monitoring-kube-prometheus-prometheus 9090:9090`)
  - Grafana: http://localhost:3002 (`kubectl port-forward -n monitoring svc/monitoring-grafana 3002:80`, login `admin` / `bookstore-admin`)

## Summary of Completed Tasks
- **Q1 Part A (Docker):** Fixed frontend relative API routing (`frontend/src/main.jsx`), added `/health` Nginx proxy (`frontend/nginx.conf`), created optimized multi-stage `frontend/Dockerfile` (`node:20-alpine` -> `nginx:1.27-alpine`) and non-root `backend/Dockerfile` (`node:20-alpine`), added `.dockerignore` and `docker-compose.yml`, smoke-tested, and pushed pinned images to Docker Hub.
- **Q1 Part B (Kubernetes):** Created all manifests in `k8s/` (`bookstore` Namespace, ConfigMap, Secret, 1Gi PVC, Postgres/Backend/Frontend Deployments & Services, Ingress, HPA with `metrics-server`), verified `Running/Ready` pods, `Bound` PVC, `/api/books`, `POST /api/orders`, and data persistence across PostgreSQL pod deletion.
- **Q2 Part A (Prometheus):** Verified `prom-client` `/metrics` (`http_requests_total{method,route,status_code}` + default process metrics), installed `kube-prometheus-stack` via Helm (`monitoring/kube-prometheus-stack-values.yaml`), created `ServiceMonitor` (`monitoring/servicemonitor-backend.yaml`), confirmed backend target `UP`, and ran & documented all 3 PromQL queries (`docs/PROMQL.md`).
- **Q2 Part B (Grafana Dashboard):** Provisioned the 4-panel **Online Bookstore Monitoring** dashboard via ConfigMap (`monitoring/grafana-dashboard-configmap.yaml`) showing HTTP request rate, requests by status code, backend CPU usage, and backend Pod readiness (`kube-state-metrics`), and exported `monitoring/grafana-dashboard.json`.
- **Q2 Part C (Alerting):** Created Grafana alert rule **Bookstore High 5xx Error Rate** (`> 5%` for `2m`, `30s` interval, `clamp_min(..., 0.001)` minimum-traffic guard, exported to `monitoring/grafana-alert-rule.json`), tested real HTTP 500 generation by scaling Postgres to `0` (`Normal -> Pending -> Firing`), and restored Postgres and `Normal` state.
- **Q2 Part D (Documentation & Evidence):** Added comprehensive `README.md`, `docs/ANALYSIS.md`, `docs/PROMQL.md`, `docs/PR_DESCRIPTION.md`, command-output logs in `docs/evidence/`, and project documentation & screenshots (`docs/Aryan_singh_project_documentation_Online Bookstore.docx` and `docs/Aryan_singh_project_documentation_Online Bookstore.pdf`).

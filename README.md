# SSED End-Semester Practical Examination — Online Bookstore

**Student:** Vibhor Gupta  
**Roll Number:** 202401100300277  
**Section:** AI - D  

## Q1: Containerization & Kubernetes Deployment
- **Docker Images (`vibhorgupta01`):**
  - `vibhorgupta01/bookstore-backend:1.0.0` (Node 20 Alpine, non-root `node` user, port `3000`)
  - `vibhorgupta01/bookstore-frontend:1.0.0` (Multi-stage Node 20 -> Nginx 1.27 Alpine, port `80`)
- **Kubernetes (`k8s/`, namespace `bookstore`):**
  - `00-namespace.yaml`, `01-configmap.yaml`, `02-secret.yaml`, `03-database-pvc.yaml` (`1Gi` Bound PVC), `04-database.yaml` (PostgreSQL 16), `05-backend.yaml` (readiness/liveness probes + resource limits), `06-frontend.yaml` (NodePort `30080`), `07-ingress.yaml`.
- **Verification:** Verified pods/services/PVC, live books catalogue (`GET /api/books`), demo order (`POST /api/orders`), and `/metrics` via `kubectl port-forward svc/frontend -n bookstore 8081:80`.

## Q2: Observability — Prometheus, Grafana & Alerting
- **Prometheus (`prometheus/prometheus.yml`, `k8s/09-monitoring.yaml`, namespace `monitoring`):**
  - Scrapes `backend.bookstore.svc.cluster.local:3000/metrics` (`15s` interval) — verified **UP**.
  - Verified PromQL: `sum(rate(http_requests_total[5m]))`, `sum by (status_code) (http_requests_total)`, `rate(process_cpu_seconds_total{job="bookstore-backend"}[5m])`.
- **Grafana (`grafana/bookstore-dashboard.json`):**
  - Auto-provisioned Prometheus datasource; imported 4-panel **Online Bookstore Monitoring** dashboard.
- **5xx Alerting:**
  - Rule `High HTTP 5xx Error Rate` (> 5% for `2m`), tested via `/api/simulate-error`, verified **Pending -> Firing**.

## Evidence
All verification screenshots are saved in `screenshots/`.
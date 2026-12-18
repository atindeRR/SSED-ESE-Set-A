# SSED ESE Set A — Project Implementation Report

## 1. Objectives
1. Containerize the Online Bookstore (React 18/Vite/Nginx frontend, Node.js/Express/PostgreSQL backend) using optimized Dockerfiles and publish both images to Docker Hub.
2. Deploy the application on Kubernetes (`bookstore` namespace) with persistent PostgreSQL storage, ConfigMap, Secret, ClusterIP/NodePort Services, resource requests/limits, and `/health` probes.
3. Implement end-to-end observability using Prometheus, `kube-state-metrics`, kubelet cAdvisor metrics, a 4-panel Grafana dashboard (`Online Bookstore Monitoring`), and a 5xx error-rate alert rule with minimum-traffic protection.

---

## 2. Implementation Summary

### Application & Containerization (Q1 Part A)
- Fixed `frontend/src/main.jsx` so API calls use relative `/api/books` and `/api/orders` paths routed through Nginx (`frontend/nginx.conf`).
- Added `initDbWithRetry()` in `backend/src/server.js` for resilient PostgreSQL startup in Kubernetes.
- Built and pushed:
  - `aastha685/bookstore-backend:1.0` (`node:22-alpine`, non-root `node` user, `268 MB`)
  - `aastha685/bookstore-frontend:1.0` (multi-stage `node:22-alpine` → `nginx:alpine`, `102 MB`)

### Kubernetes Deployment (Q1 Part B)
- Deployed `bookstore` namespace, `bookstore-config` ConfigMap, `bookstore-secret` Secret, `postgres-pvc` (`1Gi`, `Bound`), PostgreSQL `Deployment` + `db` ClusterIP (`5432`), Backend `Deployment` + `backend` ClusterIP (`3000`), and Frontend `Deployment` + `frontend` NodePort (`30081`, chosen to avoid conflict with pre-existing `default/ssed-frontend-svc` on `30080`).
- Configured backend `livenessProbe` and `readinessProbe` on `/health:3000` and CPU/memory requests & limits on all Deployments.

### Monitoring, Dashboarding & Alerting (Q2)
- Deployed Prometheus (`prom/prometheus:v2.55.1`), `kube-state-metrics` (`v2.13.0`), and Grafana (`grafana/grafana:11.3.0`) in the `monitoring` namespace.
- Configured `prometheus/prometheus.yml` to scrape `bookstore-backend`, `kube-state-metrics`, and kubelet `/metrics/cadvisor` via the Kubernetes API node proxy.
- Created the **Online Bookstore Monitoring** dashboard (`evidence/grafana/online-bookstore-monitoring.json`) with all 4 required panels.
- Configured and exported the **High HTTP 5xx Error Rate (>5% for 2m)** alert rule (`evidence/alerting/bookstore-5xx-alert-rule.yaml`) with a `30s` evaluation interval, `2m` pending duration, and minimum-traffic protection (`sum(rate(http_requests_total[5m])) > 0.05`).

---

## 3. Verification & Results
- **Bookstore Pods:** `backend`, `frontend`, and `postgres` all `1/1 Running` (`0` restarts); `postgres-pvc` `Bound`.
- **Application Functional Tests:** `GET /api/books` returned both seeded books (`The Kubernetes Book`, `Designing Data-Intensive Applications`); `POST /api/orders` returned `201` (`Demo order accepted`).
- **Prometheus Targets:** `bookstore-backend`, `kube-state-metrics`, `kubernetes-cadvisor`, and `prometheus` all `health=up`.
- **PromQL Queries:** Verified non-empty live results for HTTP request rate (`sum(rate(http_requests_total[5m]))`), status code breakdown (`sum by (status_code) (http_requests_total)`), and namespace container CPU usage (`sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))`).
- **Alert Test:** Temporarily scaling `postgres` to `0` produced genuine HTTP `500` responses, transitioning the alert rule through `pending` to `firing` (`Alerting`). Scaling `postgres` back to `1` restored `/api/books` (`200 OK`) and `1/1 Running` status.

---

## 4. Conclusion
All Q1 and Q2 technical requirements are implemented, verified on Minikube, and documented with reproducible manifests, dashboard/alert exports, and terminal evidence under `evidence/`.

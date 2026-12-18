# Online Bookstore — Kubernetes Deployment & Observability (ESE Set A)

- **Student Name:** Aashish Pandey
- **University Roll Number:** 202401100300002
- **Forked Repository:** https://github.com/Aashish-05/SSED-ESE-Set-A
- **Docker Hub Images:**
  - Frontend: `aashish005/bookstore-frontend:v1.0.0` (`aashish005/bookstore-frontend:latest`)
  - Backend: `aashish005/bookstore-backend:v1.0.0` (`aashish005/bookstore-backend:latest`)

## Access URLs (via Port-Forward / NodePort)
- **Frontend (NodePort in cluster):** `http://<node-ip>:30081` (or `kubectl port-forward -n bookstore svc/frontend 8081:80` -> `http://localhost:8081`)
- **Prometheus:** `kubectl port-forward -n monitoring svc/monitoring-kube-prometheus-prometheus 9090:9090` -> `http://localhost:9090`
- **Grafana:** `kubectl port-forward -n monitoring svc/monitoring-grafana 3000:80` -> `http://localhost:3000` (`admin` / `admin`)

## Q1: Deployment Steps & Verification
1. Built and pushed `frontend` (multi-stage Node.js build + Nginx) and `backend` (Node.js/Express + `prom-client`) images to Docker Hub (`aashish005`).
2. Applied Kubernetes manifests in the `bookstore` namespace (`k8s/00-namespace.yaml` to `k8s/06-frontend.yaml`), including ConfigMap, Secret, PostgreSQL PVC (`1Gi`), ClusterIP Services (`postgres`, `backend`), NodePort Service (`frontend`), CPU/memory requests and limits, and `/health` liveness and readiness probes.
3. Verified pods, services, PVC, and `/api/books` + `/api/orders` endpoints.

## Q2: Monitoring, PromQL Queries, Dashboard & Alerting
1. Scraped backend `/metrics` (`http_requests_total` and default process metrics) via `ServiceMonitor` (`k8s/09-servicemonitor.yaml`) and `prometheus/prometheus.yml`.
2. **PromQL Queries & Explanations:**
   - **HTTP request rate:** `sum(rate(http_requests_total[5m]))` — per-second rate of incoming HTTP requests averaged over a 5-minute window.
   - **HTTP requests grouped by status code:** `sum by (status_code) (http_requests_total)` — cumulative HTTP requests grouped by `status_code`.
   - **CPU usage for containers in `bookstore`:** `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))` — per-second CPU core usage of non-pause containers in `bookstore` over 5 minutes.
3. **Grafana Dashboard (`Online Bookstore Monitoring`):** Import `grafana/online-bookstore-monitoring-dashboard.json` in Grafana (`http://localhost:3000`, `admin` / `admin`) with the Prometheus data source (`http://monitoring-kube-prometheus-prometheus.monitoring:9090`).
4. **Alert Rule (HTTP 5xx > 5% for 2m):** Configured in `k8s/10-alerting-rule.yaml` and Grafana using `(sum(rate(http_requests_total{namespace="bookstore",status_code=~"5.."}[5m])) / clamp_min(sum(rate(http_requests_total{namespace="bookstore"}[5m])), 0.001)) * 100 > 5` for `2m` with a minimum traffic condition (`sum(rate(http_requests_total{namespace="bookstore"}[5m])) > 0.01`) to avoid false alerts when there is no traffic.

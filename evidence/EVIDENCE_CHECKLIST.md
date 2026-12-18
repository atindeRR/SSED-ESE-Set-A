# Evidence Checklist — SSED-ESE Set A (AI316B)

> **Note:** All CLI, API, Kubernetes, Prometheus, Grafana, and Alerting checks below have been executed and verified. Visual browser/terminal screenshots must be captured manually on your machine using the exact URLs/commands listed below.

## Q1 — Containerization & Kubernetes Deployment

| # | Evidence Item | Status | Capture Command or Browser URL |
|---|---|---|---|
| 1 | Docker frontend image build (`achin55/bookstore-frontend:latest`) | Verified (CLI) / Screenshot needed | `docker build -t achin55/bookstore-frontend:latest -f frontend/Dockerfile frontend` |
| 2 | Docker backend image build (`achin55/bookstore-backend:latest`) | Verified (CLI) / Screenshot needed | `docker build -t achin55/bookstore-backend:latest -f backend/Dockerfile backend` |
| 3 | Docker Hub images pushed & verified | Verified (CLI) / Screenshot needed | `https://hub.docker.com/r/achin55/bookstore-frontend` & `https://hub.docker.com/r/achin55/bookstore-backend` |
| 4 | Kubernetes namespace (`bookstore`) | Verified (CLI) / Screenshot needed | `kubectl get namespaces` |
| 5 | Kubernetes pods running (`postgres`, `backend`, `frontend`) | Verified (CLI) / Screenshot needed | `kubectl get pods -n bookstore` |
| 6 | Kubernetes services (`postgres-service`, `backend-service`, `frontend-service`) | Verified (CLI) / Screenshot needed | `kubectl get svc -n bookstore` |
| 7 | PostgreSQL PVC Bound (`postgres-pvc`) | Verified (CLI) / Screenshot needed | `kubectl get pvc -n bookstore` |
| 8 | ConfigMap and Secret resources | Verified (CLI) / Screenshot needed | `kubectl get configmap,secret -n bookstore` |
| 9 | Frontend application running | Verified (HTTP 200) / Screenshot needed | Run `kubectl port-forward svc/frontend-service -n bookstore 8081:80` and open `http://127.0.0.1:8081` |
| 10 | Book catalogue displayed | Verified (API) / Screenshot needed | Visible on `http://127.0.0.1:8081` |
| 11 | Demo order successfully submitted | Verified (API + DB persistence) / Screenshot needed | Click **Place demo order** at `http://127.0.0.1:8081` |
| 12 | Backend health endpoint | Verified (API) / Screenshot needed | `Invoke-RestMethod http://127.0.0.1:8081/health` |

## Q2 — Prometheus, PromQL, Grafana & Alerting

| # | Evidence Item | Status | Capture Command or Browser URL |
|---|---|---|---|
| 13 | Backend `/metrics` output | Verified (API) / Screenshot needed | `http://127.0.0.1:8081/metrics` |
| 14 | Prometheus targets showing `UP` | Verified (API) / Screenshot needed | Run `kubectl port-forward svc/prometheus-service -n monitoring 9091:9090` and open `http://127.0.0.1:9091/targets` |
| 15 | PromQL Query 1 output (`sum(rate(http_requests_total[5m]))`) | Verified (API: `0.0546 req/s`) / Screenshot needed | `http://127.0.0.1:9091/graph` |
| 16 | PromQL Query 2 output (`sum by (status_code) (http_requests_total)`) | Verified (API) / Screenshot needed | `http://127.0.0.1:9091/graph` |
| 17 | PromQL Query 3 output (`sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))`) | Verified (API: `0.00445 cores`) / Screenshot needed | `http://127.0.0.1:9091/graph` |
| 18 | Grafana dashboard (`Online Bookstore Monitoring`) with 4 panels | Verified (Provisioned + API) / Screenshot needed | Run `kubectl port-forward svc/grafana-service -n monitoring 3001:3000` and open `http://127.0.0.1:3001/d/online-bookstore-monitoring` (`admin`/`admin`) |
| 19 | Grafana alert rule (`Online Bookstore - High HTTP 5xx Error Rate`) | Verified (Provisioned + API) / Screenshot needed | `http://127.0.0.1:3001/alerting/list` |
| 20 | Alert firing demonstration | Verified (`Pending` → `Firing`) / Screenshot needed | Stream `POST /api/books` with `"price":"invalid"` for >2m and capture `Firing` state in Grafana |
| 21 | Alert recovery | Verified (`Normal`) / Screenshot needed | Stop error requests and send normal `GET /api/books` traffic; capture `Normal` state |

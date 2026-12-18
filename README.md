# Online Bookstore — Kubernetes Deployment & Monitoring (SSED AI316B — Set A)

Full-stack Online Bookstore application containerized with Docker, deployed on Kubernetes, and monitored with Prometheus, cAdvisor, `kube-state-metrics`, and Grafana.

> **Student Details (Update before PR submission)**
> - **Name:** `Nikhil Kumar Singh`
> - **University Roll Number:** `2400291520160`
> - **Forked Repository URL:** `https://github.com/Nikhil030306/SSED-ESE-Set-A`
> - **Pull Request URL:** `https://github.com/atindeRR/SSED-ESE-Set-A/pull/49`

---

## Architecture & Repository Structure

| Component | Path | Description |
|---|---|---|
| React + Vite Frontend | `frontend/` | Multi-stage build served via Nginx (`:80`), proxying `/api/`, `/health`, and `/metrics` to `backend:3000`. |
| Node.js / Express Backend | `backend/` | REST API (`/api/books`, `/api/orders`, `/health`, `/metrics`, `/api/simulate-error`) with `pg` and `prom-client`. |
| Kubernetes App Manifests (Q1) | `k8s/` | Namespace `bookstore`, ConfigMap, Secret, PVC, PostgreSQL, Backend, Frontend (NodePort `30080`), Ingress, HPA. |
| Prometheus Config | `prometheus/prometheus.yml` | Scrapes `bookstore/backend` endpoints, Kubernetes cAdvisor, and `kube-state-metrics`. |
| Grafana Export & Alerting | `grafana/` | Exported `Online Bookstore Monitoring` dashboard JSON and `High HTTP 5xx Error Rate (>5%)` alert rule. |
| Kubernetes Monitoring (Q2) | `k8s/monitoring/` | Namespace `monitoring`, RBAC, Prometheus (`NodePort 30090`), `kube-state-metrics`, Grafana (`NodePort 30300`). |

---

## Q1 — Docker Containerization & Kubernetes Deployment

### Part A — Build, Tag, and Push Docker Images

```bash
# Build images
docker build -t nikhil03032006/bookstore-backend:1.0.0 ./backend
docker build -t nikhil03032006/bookstore-frontend:1.0.0 ./frontend

# Login and push to Docker Hub
docker login
docker push nikhil03032006/bookstore-backend:1.0.0
docker push nikhil03032006/bookstore-frontend:1.0.0
```

- **Backend image:** `nikhil03032006/bookstore-backend:1.0.0` (multi-stage `node:20-alpine`, production dependencies only, non-root `node` user, receives PostgreSQL connection string via `DATABASE_URL` env var)
- **Frontend image:** `nikhil03032006/bookstore-frontend:1.0.0` (multi-stage `node:20-alpine` Vite build -> `nginx:1.27-alpine` runtime)

### Part B — Deploy Application to Kubernetes

```bash
# Apply Q1 manifests
kubectl apply -f k8s/
```

Resources created in namespace `bookstore`:
- `bookstore-config` (`ConfigMap`): `DB_HOST=postgres.bookstore.svc.cluster.local`, `DB_PORT=5432`, `DB_NAME=bookstore`, `PORT=3000`
- `bookstore-secret` (`Secret`): `POSTGRES_USER`, `POSTGRES_PASSWORD`
- `postgres-pvc` (`PersistentVolumeClaim`): `1Gi` `ReadWriteOnce`
- `postgres` (`Deployment` + `ClusterIP Service` on `5432`)
- `backend` (`Deployment` with 2 replicas, resource requests/limits, `/health` liveness & readiness probes + `ClusterIP Service` on `3000`)
- `frontend` (`Deployment` with 2 replicas, resource requests/limits + `NodePort Service` on `30080`)
- `bookstore-ingress` (`Ingress` for `bookstore.local`)
- `backend-hpa` (`HorizontalPodAutoscaler`)

### Q1 Verification

```bash
kubectl get pods -n bookstore
kubectl get svc -n bookstore
kubectl get pvc -n bookstore

# Test via NodePort (or port-forward: kubectl port-forward -n bookstore svc/frontend 8080:80)
curl http://localhost:30080/api/books
curl -X POST http://localhost:30080/api/orders \
  -H "Content-Type: application/json" \
  -d '{"bookIds":[1]}'
```

**Application URLs:**
- **Frontend (NodePort):** `http://localhost:30080` (or `http://localhost:8080` with `port-forward`)
- **Backend Health (via proxy):** `http://localhost:30080/health`
- **Backend Metrics (via proxy):** `http://localhost:30080/metrics`

---

## Q2 — Monitoring, Dashboarding, and Alerting

### Part A — Deploy Prometheus, kube-state-metrics, and Grafana

```bash
kubectl apply -f k8s/monitoring/
kubectl get pods -n monitoring
```

- **Prometheus UI (NodePort):** `http://localhost:30090` (Target check: Status -> Targets -> `bookstore-backend` is `UP`)
- **Grafana UI (NodePort):** `http://localhost:30300` (Default login: `admin` / `admin`)

### PromQL Queries & Explanations

1. **HTTP Request Rate**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   Computes the aggregate per-second rate of HTTP requests handled by all backend pods over a 5-minute sliding window.

2. **HTTP Requests Grouped by Status Code**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   Aggregates total cumulative HTTP requests broken down by `status_code` (`200`, `201`, `400`, `500`, etc.) to track success vs. error counts.

3. **CPU Usage for Containers in `bookstore` Namespace**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   Sums CPU seconds consumed per second (cores) across all application containers in the `bookstore` namespace, excluding pause (`POD`) and empty cgroups.

### Part B — Grafana Dashboard (`Online Bookstore Monitoring`)

Provisioned automatically from `grafana/online-bookstore-dashboard.json` (and stored in `k8s/monitoring/06-grafana-dashboard-cm.yaml`):
1. **HTTP Request Rate Over Time** (Time series)
2. **HTTP Requests Grouped by Status Code** (Bar gauge)
3. **Backend & Namespace CPU Usage** (Time series)
4. **Backend Pod Availability / Readiness** (Stat panel using `kube_pod_status_ready`)
5. **HTTP 5xx Error Rate (%)** (Time series with 5% threshold line)

### Part C — Alert Rule (`High HTTP 5xx Error Rate (>5%)`)

Provisioned via `grafana/alert-rule-5xx.yaml`:
- **Evaluation interval:** `30s`, **Pending duration (`for`):** `2m`
- **Error Rate Expression (Query A):**
  ```promql
  (
    (sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0))
    /
    clamp_min(sum(rate(http_requests_total[5m])) or vector(0), 0.001)
  ) * 100
  ```
- **Minimum-Traffic Guard (Query B):**
  ```promql
  sum(rate(http_requests_total[5m])) or vector(0)
  ```
- **Condition (Expression C):** `$A > 5 && $B >= 0.05` — prevents false positives during idle/low-traffic periods because the alert only evaluates true when overall request rate is at least `0.05 req/s` (`>= 15` requests in 5m).

#### Controlled Test to Demonstrate the Alert Rule

Generate normal traffic plus controlled `500` responses using `/api/simulate-error` for ~2.5 minutes:

```bash
# In PowerShell: send 1 normal + 1 error request every 2 seconds for 150 seconds
1..75 | ForEach-Object {
  Invoke-WebRequest -Uri "http://localhost:30080/api/books" -UseBasicParsing | Out-Null
  try { Invoke-WebRequest -Uri "http://localhost:30080/api/simulate-error" -UseBasicParsing | Out-Null } catch {}
  Start-Sleep -Seconds 2
}
```

Watch Grafana -> **Alerting** -> **Alert rules** -> `High HTTP 5xx Error Rate (>5%)` transition from `Normal` -> `Pending` -> `Firing` after 2 consecutive minutes.

---

## Screenshots & Verification Evidence

Full CLI outputs (Pods, Services, PVC, `/health`, `/api/books`, `/api/orders`, Prometheus targets, and PromQL responses) are documented in [`docs/verification-evidence.md`](docs/verification-evidence.md).

| Evidence | Screenshot |
|---|---|
| Bookstore UI & Demo Order Confirmation | [`02-bookstore-ui-order.png`](docs/screenshots/02-bookstore-ui-order.png) |
| Prometheus Targets (`UP`) | [`03-prometheus-targets.png`](docs/screenshots/03-prometheus-targets.png) |
| PromQL Query 1 — HTTP Request Rate | [`04-promql-query1-rate.png`](docs/screenshots/04-promql-query1-rate.png) |
| PromQL Query 2 — Requests by Status Code | [`04-promql-query2-status.png`](docs/screenshots/04-promql-query2-status.png) |
| PromQL Query 3 — Namespace Container CPU | [`04-promql-query3-cpu.png`](docs/screenshots/04-promql-query3-cpu.png) |
| Grafana Dashboard — Online Bookstore Monitoring | [`05-grafana-dashboard.png`](docs/screenshots/05-grafana-dashboard.png) |
| Grafana Alert List — Firing State | [`06-grafana-alert-list-firing.png`](docs/screenshots/06-grafana-alert-list-firing.png) |
| Grafana Alert Rule Evaluation Detail | [`07-grafana-alert-rule-detail.png`](docs/screenshots/07-grafana-alert-rule-detail.png) |

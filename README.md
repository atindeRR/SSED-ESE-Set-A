# Online Bookstore — Kubernetes Deployment & Monitoring (SSED ESE Set A)

| Student Details | Value |
|---|---|
| **Name** | Ankush Gupta |
| **Roll No** | `202401100300051` |
| **Course** | SSED (AI316B) — End Semester Examination (Set A) |
| **Forked Repository** | https://github.com/Ankushx24/SSED-ESE-Set-A |

---

## 1. Container Images (Docker Hub)

| Component | Image Tag | Docker Hub Link | Base Images (Pinned) |
|---|---|---|---|
| **Backend** (Node.js/Express + `prom-client`) | `ankushx24/bookstore-backend:1.0.0` | https://hub.docker.com/r/ankushx24/bookstore-backend | `node:20.18.1-alpine3.20` |
| **Frontend** (React/Vite + Nginx Multi-Stage) | `ankushx24/bookstore-frontend:1.0.0` | https://hub.docker.com/r/ankushx24/bookstore-frontend | `node:20.18.1-alpine3.20` -> `nginx:1.27.3-alpine3.20` |
| **Database** (PostgreSQL) | `postgres:16.6-alpine3.20` | https://hub.docker.com/_/postgres | `postgres:16.6-alpine3.20` |

### Build & Push Commands (WSL2)

```bash
DOCKER_BUILDKIT=0 docker build -t ankushx24/bookstore-backend:1.0.0 ./backend
DOCKER_BUILDKIT=0 docker build -t ankushx24/bookstore-frontend:1.0.0 ./frontend

docker push ankushx24/bookstore-backend:1.0.0
docker push ankushx24/bookstore-frontend:1.0.0

# Optional for offline/fast Minikube scheduling
minikube image load ankushx24/bookstore-backend:1.0.0
minikube image load ankushx24/bookstore-frontend:1.0.0
```

---

## 2. Service URLs & Port-Forward Commands

### Application (`bookstore` namespace)

- **Frontend (NodePort):** `http://192.168.49.2:30081` (or `minikube service frontend -n bookstore --url`)
- **Frontend (`port-forward`):**
  ```bash
  kubectl port-forward -n bookstore svc/frontend 8080:80
  # Open http://localhost:8080
  ```
- **Backend API (`ClusterIP` via `port-forward`):**
  ```bash
  kubectl port-forward -n bookstore svc/backend 3000:3000
  # Endpoints:
  #   GET  http://localhost:3000/health
  #   GET  http://localhost:3000/api/books
  #   POST http://localhost:3000/api/orders
  #   GET  http://localhost:3000/metrics
  ```

### Monitoring Stack (`monitoring` namespace)

- **Prometheus (NodePort):** `http://192.168.49.2:30090`
  ```bash
  kubectl port-forward -n monitoring svc/prometheus 9090:9090
  # Open http://localhost:9090 (Targets: http://localhost:9090/targets)
  ```
- **Grafana (NodePort):** `http://192.168.49.2:30091`
  ```bash
  kubectl port-forward -n monitoring svc/grafana 3001:3000
  # Open http://localhost:3001
  # Credentials: admin / admin123
  ```

---

## 3. Setup & Deployment Instructions

### Q1 — Deploy Online Bookstore to Kubernetes

```bash
# Ensure Minikube is running
minikube status || minikube start

# Apply Namespace, ConfigMap, Secret, PVC, PostgreSQL, Backend, and Frontend
kubectl apply -f k8s/namespace.yaml
kubectl apply -f k8s/

# Wait for rollouts
kubectl rollout status deployment/postgres -n bookstore
kubectl rollout status deployment/backend -n bookstore
kubectl rollout status deployment/frontend -n bookstore
```

### Q1 — Verification Commands

```bash
kubectl get pods -n bookstore
kubectl get svc -n bookstore
kubectl get pvc -n bookstore

# Test listing books and placing a demo order via frontend Nginx reverse proxy
MINIKUBE_IP=$(minikube ip)
curl -s http://${MINIKUBE_IP}:30081/api/books
curl -s -X POST http://${MINIKUBE_IP}:30081/api/orders \
  -H "Content-Type: application/json" \
  -d '{"bookIds":[1]}'
```

### Q2 — Deploy Prometheus, kube-state-metrics & Grafana

```bash
kubectl apply -f monitoring/k8s/namespace.yaml
kubectl apply -f monitoring/k8s/

kubectl rollout status deployment/prometheus -n monitoring
kubectl rollout status deployment/kube-state-metrics -n monitoring
kubectl rollout status deployment/grafana -n monitoring
```

### Q2 — Verification Commands

```bash
kubectl get pods,svc -n monitoring

# Verify Prometheus scrape targets are UP
MINIKUBE_IP=$(minikube ip)
curl -s http://${MINIKUBE_IP}:30090/api/v1/targets | grep -E '"job"|"health"'

# Verify backend /metrics endpoint
kubectl port-forward -n bookstore svc/backend 3000:3000 &
curl -s http://localhost:3000/metrics | grep http_requests_total
```

---

## 4. PromQL Queries & Interpretations

### Query 1 — Total HTTP Request Rate
```promql
sum(rate(http_requests_total[5m]))
```
- **Interpretation:** Computes the total per-second rate of HTTP requests handled by the Online Bookstore backend over a rolling 5-minute window, aggregated across all methods, routes, and status codes. This indicates overall API traffic throughput (`req/s`).

### Query 2 — HTTP Requests Grouped by Status Code
```promql
sum by (status_code) (http_requests_total)
```
- **Interpretation:** Aggregates cumulative HTTP request counts grouped by the `status_code` label (`200`, `201`, `400`, `500`, etc.). This makes it easy to distinguish successful responses (`2xx`) from client errors (`4xx`) and server errors (`5xx`).

### Query 3 — Container CPU Usage in `bookstore` Namespace
```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```
- **Interpretation:** Calculates the combined CPU utilization (in vCPU cores/second) across all application containers (`postgres`, `backend`, `frontend`) running in the `bookstore` namespace over a 5-minute window, excluding pod sandbox (`POD`) and cgroup parent entries (`container=""`).

---

## 5. Grafana Dashboard & Alerting

### Dashboard: **Online Bookstore Monitoring** (`monitoring/grafana-dashboard.json`)
Provisioned automatically into Grafana (`Bookstore Monitoring` folder) with Prometheus as the default data source and 4 panels:
1. **HTTP Request Rate Over Time** — Time series of `sum(rate(http_requests_total[5m]))`
2. **HTTP Requests Grouped by Status Code** — Time series of `sum by (status_code) (http_requests_total)`
3. **Backend CPU Usage** — Time series of `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container="backend"}[5m]))` and namespace total
4. **Backend Pod Availability / Readiness** — Stat panel combining `sum(kube_pod_status_ready{namespace="bookstore", pod=~"backend-.*", condition="true"})` and `up{job="bookstore-backend"}`

### Alert Rule: **High HTTP 5xx Error Rate** (`monitoring/alert-rule.yaml`)
- **Expression:**
  ```promql
  (sum(rate(http_requests_total{status_code=~"5.."}[5m])) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100
  ```
- **Threshold & Evaluation:** Fires when the HTTP 5xx error percentage exceeds **5%** for **2 consecutive minutes** (`for: 2m`, evaluation interval `30s`).
- **How False Positives Are Avoided During Zero Traffic:**
  1. **`clamp_min(..., 0.001)`:** When total request rate `sum(rate(http_requests_total[5m]))` drops to `0` during idle periods, `clamp_min` floors the denominator at `0.001` instead of `0`. This prevents `0 / 0 = NaN` evaluation errors and ensures zero-error idle periods evaluate to `0%` (`< 5%`).
  2. **`noDataState: OK`:** When no `5xx` error series exists yet in Prometheus (normal healthy operation), `rate(http_requests_total{status_code=~"5.."}[5m])` returns empty/`NoData`. Setting `noDataState: OK` ensures Grafana keeps the rule in `Normal (NoData)` instead of triggering a false alert.
  3. **`for: 2m` Pending Window:** Requires the breach to persist across consecutive evaluations for 2 full minutes before transitioning from `Pending` to `Firing`.

### Simulating 5xx Errors for Alert Verification
Send two short bursts of malformed `POST /api/books` requests (non-numeric `price` triggers a PostgreSQL `22P02` error and HTTP `500` response) spaced ~20s apart so Prometheus scrapes the counter increase:

```bash
MINIKUBE_IP=$(minikube ip)
for batch in 1 2; do
  for i in $(seq 1 20); do
    curl -s -o /dev/null -X POST "http://${MINIKUBE_IP}:30081/api/books" \
      -H "Content-Type: application/json" \
      -d '{"title":"FaultTest","author":"Test","price":"invalid"}'
  done
  [ "$batch" = "1" ] && sleep 20
done
```
To recover back below 5% error rate, send normal `GET /api/books` traffic:
```bash
for i in $(seq 1 500); do curl -s -o /dev/null "http://${MINIKUBE_IP}:30081/api/books"; done
```

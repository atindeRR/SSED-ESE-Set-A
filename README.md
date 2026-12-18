# SET A — ESE Question Paper SSED (AI316B): Online Bookstore Deployment & Monitoring

## Student & Submission Details

| Field | Details |
|---|---|
| **Student Name** | Sachin Kumar |
| **University Roll Number** | `2400291520206` |
| **Docker Hub Username** | `sachin0927` |
| **Forked GitHub Repository** | https://github.com/Sachin2709/SSED-ESE-Set-A |
| **Pull Request URL** | https://github.com/atindeRR/SSED-ESE-Set-A/pull/72 |

---

## Architecture Overview

- **Frontend:** React + Vite built into static assets and served by Nginx (`sachin0927/bookstore-frontend:1.0.0`) on port `80`, proxying `/api/`, `/health`, and `/metrics` to `http://backend:3000`.
- **Backend:** Node.js + Express REST API (`sachin0927/bookstore-backend:1.0.0`) on port `3000`, exposing `/api/books`, `/api/orders`, `/health`, and `/metrics` (`prom-client`), connecting to PostgreSQL via environment variables.
- **Database:** PostgreSQL 16 (`postgres:16-alpine`) with a `1Gi` `PersistentVolumeClaim` (`postgres-pvc`) and automatic schema/seed initialization (`books` table).
- **Monitoring:** Prometheus (`prom/prometheus:v2.54.1`) scraping `backend.bookstore.svc.cluster.local:3000/metrics` and Kubernetes cAdvisor, plus Grafana (`grafana/grafana:11.2.0`) with provisioned dashboard and alerting.

---

## Docker Images & Registry Links

- **Frontend Image:** `sachin0927/bookstore-frontend:1.0.0`
  - Docker Hub: https://hub.docker.com/r/sachin0927/bookstore-frontend
- **Backend Image:** `sachin0927/bookstore-backend:1.0.0`
  - Docker Hub: https://hub.docker.com/r/sachin0927/bookstore-backend

### Build & Push Commands

```bash
# Build images
docker build -t sachin0927/bookstore-frontend:1.0.0 ./frontend
docker build -t sachin0927/bookstore-backend:1.0.0 ./backend

# Push images to Docker Hub
docker push sachin0927/bookstore-frontend:1.0.0
docker push sachin0927/bookstore-backend:1.0.0
```

---

## Kubernetes Deployment (`./k8s/`)

### Manifests

- `k8s/namespace.yaml` — `bookstore` namespace
- `k8s/configmap.yaml` — non-sensitive DB host (`postgres`), port (`5432`), DB name (`bookstore`), app port (`3000`)
- `k8s/secret.yaml` — PostgreSQL credentials (`POSTGRES_USER`, `POSTGRES_PASSWORD`)
- `k8s/postgres-pvc.yaml` — `1Gi` PVC (`postgres-pvc`)
- `k8s/postgres-deployment.yaml` & `k8s/postgres-service.yaml` — PostgreSQL Deployment + `ClusterIP` Service (`postgres:5432`)
- `k8s/backend-deployment.yaml` & `k8s/backend-service.yaml` — Backend Deployment (CPU/memory requests & limits, `/health` liveness & readiness probes) + `ClusterIP` Service (`backend:3000`)
- `k8s/frontend-deployment.yaml` & `k8s/frontend-service.yaml` — Frontend Deployment (CPU/memory requests & limits) + `NodePort` Service (`30080`)

### Deploy Commands

```bash
kubectl apply -f ./k8s/namespace.yaml
kubectl apply -f ./k8s/
kubectl get pods,svc,pvc -n bookstore
```

---

## Monitoring Stack (`./monitoring/`)

### Manifests & Configuration

- `monitoring/namespace.yaml` — `monitoring` namespace
- `monitoring/prometheus-rbac.yaml` — `ServiceAccount`, `ClusterRole`, `ClusterRoleBinding` for cAdvisor node scraping
- `monitoring/prometheus-config.yaml` — Prometheus scrape config (`bookstore-backend` at `backend.bookstore.svc.cluster.local:3000/metrics` and `kubernetes-cadvisor`)
- `monitoring/prometheus-deployment.yaml` & `monitoring/prometheus-service.yaml` — Prometheus Deployment + `NodePort` (`30090`)
- `monitoring/grafana-datasources.yaml` — Provisioned Prometheus datasource (`http://prometheus.monitoring.svc.cluster.local:9090`)
- `monitoring/grafana-dashboards-provider.yaml` — Dashboard file provider
- `monitoring/bookstore-dashboard.json` — Exported `Online Bookstore Monitoring` dashboard JSON
- `monitoring/grafana-alert-rule.yaml` — Unified Alerting rule (`BookstoreHighHTTP5xxErrorRate`)
- `monitoring/grafana-deployment.yaml` & `monitoring/grafana-service.yaml` — Grafana Deployment + `NodePort` (`30300`, default login `admin` / `admin`)

### Deploy Commands

```bash
kubectl apply -f ./monitoring/namespace.yaml
kubectl apply -f ./monitoring/prometheus-rbac.yaml
kubectl apply -f ./monitoring/prometheus-config.yaml
kubectl apply -f ./monitoring/prometheus-deployment.yaml
kubectl apply -f ./monitoring/prometheus-service.yaml

kubectl create configmap grafana-dashboard-bookstore \
  --from-file=bookstore-dashboard.json=./monitoring/bookstore-dashboard.json \
  -n monitoring --dry-run=client -o yaml | kubectl apply -f -

kubectl create configmap grafana-alert-rules \
  --from-file=grafana-alert-rule.yaml=./monitoring/grafana-alert-rule.yaml \
  -n monitoring --dry-run=client -o yaml | kubectl apply -f -

kubectl apply -f ./monitoring/grafana-datasources.yaml
kubectl apply -f ./monitoring/grafana-dashboards-provider.yaml
kubectl apply -f ./monitoring/grafana-deployment.yaml
kubectl apply -f ./monitoring/grafana-service.yaml
```

---

## Application & Monitoring URLs

| Component | In-Cluster / NodePort | Local Port-Forward Command | Local URL |
|---|---|---|---|
| **Frontend (Bookstore UI)** | `frontend.bookstore.svc.cluster.local:80` (`NodePort 30080`) | `kubectl port-forward -n bookstore svc/frontend 8080:80` | http://localhost:8080 |
| **Backend Health** | `backend.bookstore.svc.cluster.local:3000/health` | via Frontend proxy | http://localhost:8080/health |
| **Backend Metrics** | `backend.bookstore.svc.cluster.local:3000/metrics` | via Frontend proxy | http://localhost:8080/metrics |
| **Prometheus UI** | `prometheus.monitoring.svc.cluster.local:9090` (`NodePort 30090`) | `kubectl port-forward -n monitoring svc/prometheus 9090:9090` | http://localhost:9090 |
| **Grafana UI** | `grafana.monitoring.svc.cluster.local:3000` (`NodePort 30300`) | `kubectl port-forward -n monitoring svc/grafana 3000:3000` | http://localhost:3000 |

---

## Verification Commands & Expected Outputs

### 1. Kubernetes Resources (`bookstore` namespace)

```bash
kubectl get pods,svc,pvc -n bookstore
```

Expected:
- Pods `postgres-*`, `backend-*`, and `frontend-*` in `Running` state (`1/1 Ready`)
- Services `postgres` (`ClusterIP:5432`), `backend` (`ClusterIP:3000`), `frontend` (`NodePort:80:30080/TCP`)
- PVC `postgres-pvc` in `Bound` state (`1Gi`)

### 2. API Functional Tests

```bash
# Health check
curl http://localhost:8080/health
# Expected: {"status":"ok"}

# List book catalogue
curl http://localhost:8080/api/books
# Expected: JSON array containing "The Kubernetes Book" and "Designing Data-Intensive Applications"

# Place demo order
curl -X POST http://localhost:8080/api/orders \
  -H "Content-Type: application/json" \
  -d '{"bookIds":[1]}'
# Expected: {"message":"Demo order accepted","bookIds":[1],"orderId":"ORD-..."}
```

### 3. Prometheus Target Status

In Prometheus UI (`http://localhost:9090/targets`), or via API:
```bash
curl -s http://localhost:9090/api/v1/targets
```
The `bookstore-backend` target (`http://backend.bookstore.svc.cluster.local:3000/metrics`) must show `"health": "up"`.

---

## PromQL Queries & Explanations

1. **HTTP Request Rate**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   Measures the total per-second rate of incoming HTTP requests across all routes and status codes over a 5-minute sliding window.

2. **HTTP Requests Grouped by Status Code**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   Aggregates cumulative HTTP request counts grouped by `status_code` (`200`, `201`, `400`, `500`, etc.) to track success vs. error volume.

3. **CPU Usage for Containers in `bookstore` Namespace**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   Calculates the total CPU cores consumed by application containers in the `bookstore` namespace (excluding pause `POD` sandboxes) over a 5-minute rate window.

---

## Grafana Dashboard (`Online Bookstore Monitoring`)

Imported from `monitoring/bookstore-dashboard.json` with 4 panels:
1. **HTTP Request Rate Over Time** (`timeseries`) — `sum(rate(http_requests_total[5m]))`
2. **HTTP Requests Grouped by Status Code** (`timeseries`) — `sum by (status_code) (http_requests_total)`
3. **Backend CPU Usage** (`timeseries`) — `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))`
4. **Backend Pod Availability / Readiness** (`stat`) — `up{job="bookstore-backend"}` (documented fallback for pod readiness since `kube-state-metrics` is not installed in the cluster).

---

## Grafana Alerting (`BookstoreHighHTTP5xxErrorRate`)

Configured in `monitoring/grafana-alert-rule.yaml`:
- **Rule Name:** `BookstoreHighHTTP5xxErrorRate`
- **Evaluation Interval:** `30s`
- **Pending Period (`for`):** `2m` (fires after 2 consecutive minutes above threshold)
- **Expression:**
  ```promql
  (
    sum(rate(http_requests_total{status_code=~"5.."}[5m]))
    /
    clamp_min(sum(rate(http_requests_total[5m])), 0.001)
  ) * 100
  ```
- **Threshold:** `> 5` (5%)
- **Minimum-Traffic Rationale:** `clamp_min(sum(rate(http_requests_total[5m])), 0.001)` prevents division-by-zero (`NaN`) and false-positive alerts during zero/low-traffic periods when no requests are being served.

### How to Simulate & Verify the Alert

1. Temporarily scale PostgreSQL to 0 replicas so `/api/books` returns HTTP `500`:
   ```bash
   kubectl scale deployment postgres -n bookstore --replicas=0
   ```
2. Generate traffic to `/api/books` for ~2 minutes so 5xx errors exceed 5% of total requests:
   ```bash
   for i in $(seq 1 30); do curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8080/api/books; sleep 4; done
   ```
3. Observe `BookstoreHighHTTP5xxErrorRate` transition from `Normal` -> `Pending` -> `Firing` in Grafana (`Alerting -> Alert rules`).
4. Restore PostgreSQL:
   ```bash
   kubectl scale deployment postgres -n bookstore --replicas=1
   ```

---

## Screenshots Checklist (`./screenshots/`)

Capture and save the following screenshots in `./screenshots/`:
- [ ] `01-kubectl-bookstore-resources.png` — `kubectl get pods,svc,pvc -n bookstore`
- [ ] `02-frontend-bookstore-ui.png` — Online Bookstore UI showing books and demo order alert
- [ ] `03-prometheus-targets-up.png` — Prometheus `/targets` page showing `bookstore-backend` `UP`
- [ ] `04-promql-queries.png` — PromQL query results in Prometheus UI
- [ ] `05-grafana-dashboard.png` — `Online Bookstore Monitoring` dashboard with all 4 panels populated
- [ ] `06-grafana-alert-rule.png` — `BookstoreHighHTTP5xxErrorRate` alert rule configuration and evaluation state

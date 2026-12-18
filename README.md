# Online Bookstore — Kubernetes Deployment & Monitoring (SSED ESE Set A)

Production-ready containerization, Kubernetes deployment, Prometheus monitoring, Grafana dashboarding, and HTTP 5xx alerting for the **Online Bookstore** application (`React + Vite`, `Node.js/Express`, `PostgreSQL`).

---

## Application & Monitoring URLs

| Component | Access URL | Details |
|---|---|---|
| **Bookstore Frontend** | `http://localhost:30080` | NodePort `30080` (Nginx + React SPA, proxies `/api/`, `/health`, `/metrics` to `backend:3000`) |
| **Ingress Host** | `http://bookstore.local` | Standard `networking.k8s.io/v1` Ingress (`k8s/07-ingress.yaml`) |
| **Backend Health** | `http://localhost:30080/health` | Verifies PostgreSQL connectivity (`{"status":"ok","database":"connected"}`) |
| **Backend Metrics** | `http://localhost:30080/metrics` | Prometheus metrics (`prom-client`) |
| **Prometheus UI** | `http://localhost:30090` | NodePort `30090` (`monitoring` namespace) |
| **Grafana UI** | `http://localhost:30300` | NodePort `30300` (Default credentials: `admin` / `admin123`) |

---

## Container Images (Docker Hub)

| Service | Image Tag | Docker Hub Link |
|---|---|---|
| **Backend API** | `suhawani6/bookstore-backend:1.0.0` | https://hub.docker.com/r/suhawani6/bookstore-backend |
| **Frontend UI** | `suhawani6/bookstore-frontend:1.0.0` | https://hub.docker.com/r/suhawani6/bookstore-frontend |

---

## Repository Structure

```text
.
├── backend/
│   ├── Dockerfile                 # Multi-stage Node.js 20 Alpine production image (non-root user)
│   ├── .dockerignore
│   ├── package.json
│   └── src/server.js              # Express API, PostgreSQL pool, /health, /metrics, /api/simulate-error
├── frontend/
│   ├── Dockerfile                 # Multi-stage Node 20 builder -> Nginx 1.27 Alpine
│   ├── .dockerignore
│   ├── nginx.conf                 # Reverse proxy for /api/, /health, /metrics to backend:3000
│   ├── package.json
│   ├── vite.config.js
│   ├── index.html
│   └── src/
│       ├── main.jsx               # Book catalogue, book details view, demo order submission
│       └── style.css
├── k8s/
│   ├── kind-config.yaml           # Local Kind cluster with NodePort mappings (30080, 30090, 30300)
│   ├── 00-namespace.yaml          # bookstore Namespace
│   ├── 01-configmap.yaml          # Non-sensitive config (POSTGRES_HOST, POSTGRES_PORT, POSTGRES_DB, PORT)
│   ├── 02-secret.yaml             # PostgreSQL credentials (POSTGRES_USER, POSTGRES_PASSWORD)
│   ├── 03-database-pvc.yaml       # 1Gi PersistentVolumeClaim for PostgreSQL
│   ├── 04-database.yaml           # PostgreSQL 16 Deployment + ClusterIP Service (postgres:5432)
│   ├── 05-backend.yaml            # Backend Deployment (probes, limits, Service DNS) + ClusterIP Service
│   ├── 06-frontend.yaml           # Frontend Deployment (probes, limits) + NodePort Service (30080)
│   ├── 07-ingress.yaml            # Standard Ingress routing /api, /health, /
│   └── 08-hpa.yaml                # HorizontalPodAutoscaler for backend
├── prometheus/
│   └── prometheus.yml             # Scrape config for bookstore-backend, kube-state-metrics, cAdvisor
├── monitoring/
│   ├── 00-namespace.yaml          # monitoring Namespace
│   ├── 01-prometheus.yaml         # Prometheus Deployment, RBAC, ConfigMap, NodePort Service (30090)
│   ├── 02-kube-state-metrics.yaml # kube-state-metrics Deployment, RBAC, ClusterIP Service
│   ├── 03-grafana.yaml            # Grafana Deployment (provisioned datasource, dashboard, alerts)
│   ├── grafana-dashboard.json     # Exported "Online Bookstore Monitoring" dashboard JSON
│   └── grafana-alert-rule.yaml    # Unified Alerting rule: High HTTP 5xx Error Rate (>5% for 2m)
├── screenshots/                   # Verification screenshots (Bookstore UI, Prometheus, Grafana, Alert)
└── docker-compose.yml             # Local multi-container composition
```

---

## Q1: Containerization & Kubernetes Deployment

### Part A — Build & Push Docker Images

```bash
# Build images
docker build -t suhawani6/bookstore-backend:1.0.0 ./backend
docker build -t suhawani6/bookstore-frontend:1.0.0 ./frontend

# Push to Docker Hub
docker push suhawani6/bookstore-backend:1.0.0
docker push suhawani6/bookstore-frontend:1.0.0
```

- **Frontend (`frontend/Dockerfile`)**: Two-stage build (`node:20-alpine` builds static Vite bundle into `/app/dist`; `nginx:1.27-alpine` serves static assets and proxies `/api/`, `/health`, `/metrics` to `http://backend:3000`).
- **Backend (`backend/Dockerfile`)**: Two-stage `node:20-alpine` build installing production-only dependencies (`--omit=dev`), running as non-root `node` user, receiving `DATABASE_URL` via environment variables.

### Part B — Deploy to Kubernetes

1. Create a Kind cluster (or use Minikube / any standard Kubernetes cluster):
   ```bash
   kind create cluster --config k8s/kind-config.yaml
   ```
2. Apply all manifests in `bookstore` Namespace:
   ```bash
   kubectl apply -f k8s/00-namespace.yaml
   kubectl apply -f k8s/01-configmap.yaml
   kubectl apply -f k8s/02-secret.yaml
   kubectl apply -f k8s/03-database-pvc.yaml
   kubectl apply -f k8s/04-database.yaml
   kubectl apply -f k8s/05-backend.yaml
   kubectl apply -f k8s/06-frontend.yaml
   kubectl apply -f k8s/07-ingress.yaml
   ```
3. Verify resources:
   ```bash
   kubectl get pods,svc,pvc,ingress -n bookstore
   ```

**Database Connectivity via Kubernetes Service DNS:**
`k8s/01-configmap.yaml` sets `POSTGRES_HOST=postgres.bookstore.svc.cluster.local`, and `k8s/05-backend.yaml` assembles `DATABASE_URL` from the `ConfigMap` (`bookstore-config`) and `Secret` (`bookstore-secret`):
```text
postgresql://$(POSTGRES_USER):$(POSTGRES_PASSWORD)@$(POSTGRES_HOST):$(POSTGRES_PORT)/$(POSTGRES_DB)
```

### Q1 Verification Output

```text
NAME                            READY   STATUS    RESTARTS   AGE
pod/backend-65487788cd-nhlg6    1/1     Running   0          10m
pod/frontend-77469c9645-j2ldl   1/1     Running   0          10m
pod/postgres-697f764c8-sz2dt    1/1     Running   0          10m

NAME               TYPE        CLUSTER-IP      EXTERNAL-IP   PORT(S)        AGE
service/backend    ClusterIP   10.96.42.74     <none>        3000/TCP       10m
service/frontend   NodePort    10.96.140.106   <none>        80:30080/TCP   10m
service/postgres   ClusterIP   10.96.89.146    <none>        5432/TCP       10m

NAME                                 STATUS   VOLUME                                     CAPACITY   ACCESS MODES   STORAGECLASS
persistentvolumeclaim/postgres-pvc   Bound    pvc-151fb4fa-8d41-4d42-848f-86f6d602ca17   1Gi        RWO            standard
```

Test listing books and placing a demo order:
```bash
curl -s http://localhost:30080/api/books
curl -s -X POST http://localhost:30080/api/orders \
  -H "Content-Type: application/json" \
  -d '{"bookIds":[1]}'
# -> {"message":"Demo order accepted","bookIds":[1],"orderId":"ORD-1797569004892"}
```

![Campus Bookstore UI](screenshots/01-bookstore-ui.png)

---

## Q2: Monitoring, Dashboarding & Alerting

### Part A — Deploy Prometheus, `kube-state-metrics`, and Grafana

```bash
kubectl apply -f monitoring/00-namespace.yaml

kubectl create configmap grafana-dashboard-json \
  --from-file=bookstore-monitoring.json=monitoring/grafana-dashboard.json \
  -n monitoring --dry-run=client -o yaml | kubectl apply -f -

kubectl create configmap grafana-alerting \
  --from-file=alert-rules.yaml=monitoring/grafana-alert-rule.yaml \
  -n monitoring --dry-run=client -o yaml | kubectl apply -f -

kubectl apply -f monitoring/01-prometheus.yaml
kubectl apply -f monitoring/02-kube-state-metrics.yaml
kubectl apply -f monitoring/03-grafana.yaml
```

Prometheus (`prometheus/prometheus.yml`) scrapes:
- `bookstore-backend` (`http://backend.bookstore.svc.cluster.local:3000/metrics`)
- `kube-state-metrics` (`http://kube-state-metrics.monitoring.svc.cluster.local:8080/metrics`)
- `kubernetes-cadvisor` (via Kubernetes API server node proxy `/api/v1/nodes/<node>/proxy/metrics/cadvisor`)
- `prometheus` (`localhost:9090/metrics`)

![Prometheus Targets UP](screenshots/02-prometheus-targets.png)

### PromQL Queries & Explanations

1. **Query 1 — HTTP request rate**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   Computes the per-second rate of all HTTP requests handled by the backend averaged over the last 5 minutes, aggregated across all routes, methods, and status codes.

   ![PromQL Query 1](screenshots/03-promql-query1-rate.png)

2. **Query 2 — HTTP requests grouped by status code**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   Aggregates total cumulative HTTP requests grouped by `status_code` (`200`, `201`, `500`, `503`), enabling quick visibility into success vs. error counts.

   ![PromQL Query 2](screenshots/04-promql-query2-status.png)

3. **Query 3 — CPU usage for containers in the `bookstore` namespace**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   Sums the 5-minute CPU usage rate (in CPU cores) across all application containers in the `bookstore` namespace while excluding pause (`POD`) and empty cgroup root entries.

   ![PromQL Query 3](screenshots/05-promql-query3-cpu.png)

---

### Part B — Grafana Dashboard (`Online Bookstore Monitoring`)

Provisioned automatically from [monitoring/grafana-dashboard.json](monitoring/grafana-dashboard.json) with four panels:
1. **HTTP Request Rate Over Time** (Time series): `sum(rate(http_requests_total[5m]))`
2. **HTTP Requests by Status Code** (Bar gauge): `sum by (status_code) (http_requests_total)`
3. **Backend & Bookstore CPU Usage** (Time series): `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))` and per-pod backend CPU
4. **Backend Pod Availability & Readiness** (Stat): `sum(kube_pod_status_ready{namespace="bookstore", pod=~"backend.*", condition="true"})` and `kube_deployment_status_replicas_available{namespace="bookstore", deployment="backend"}`

![Grafana Dashboard](screenshots/06-grafana-dashboard.png)

---

### Part C — Grafana Alerting (`High HTTP 5xx Error Rate (>5% for 2m)`)

Provisioned in [monitoring/grafana-alert-rule.yaml](monitoring/grafana-alert-rule.yaml):
- **Evaluation interval**: `30s`
- **Pending duration (`for`)**: `2m` (2 consecutive minutes)
- **Query A (5xx Error Percentage)**:
  ```promql
  (
    sum(rate(http_requests_total{status_code=~"5.."}[5m]))
    /
    clamp_min(sum(rate(http_requests_total[5m])), 0.001)
  ) * 100
  ```
- **Query B (Total Request Rate)**:
  ```promql
  sum(rate(http_requests_total[5m]))
  ```
- **Alert Condition (`C` Math expression)**:
  ```text
  $A > 5 && $B >= 0.05
  ```

**Avoiding False Alerts During Zero/Low Traffic:**
- `clamp_min(..., 0.001)` prevents division by zero when no requests have arrived.
- `$B >= 0.05` enforces a minimum traffic floor (at least `0.05 req/s`, i.e., ~15 requests in 5m), so isolated startup probes or idle periods never trigger false 5xx alerts.
- `noDataState: OK` and `execErrState: OK` ensure missing series do not falsely page.

**Controlled Alert Verification:**
Sending controlled requests to `/api/simulate-error` alongside `/api/books` raised the 5xx rate to ~28.25% at `0.78 req/s`, transitioning the rule from `Normal` → `Pending` → `Firing` after 2 consecutive minutes:

![Grafana Alert List](screenshots/07-grafana-alert-list.png)
![Grafana Alert Firing](screenshots/08-grafana-alert-firing.png)

# SET A — ESE Solution & Submission (AI316B – Software System Engineering and DevOps)

## Student Details
| Field | Value |
|---|---|
| **Name** | Vishal Singh |
| **Roll Number** | 202401100300281 |
| **Branch / Section / Year** | CSEAI / Section D / 3rd Year |
| **Forked GitHub Repository** | https://github.com/vishalsinghcs/SSED-ESE-Set-A-forked |
| **Docker Hub Images** | `imvishalsingh/bookstore-backend:1.0.0` · `imvishalsingh/bookstore-frontend:1.0.0` |

---

## Application & Monitoring URLs (Localhost / Kind Cluster)
- **Bookstore Frontend (NodePort):** `http://localhost:30090` (or `kubectl port-forward -n bookstore svc/frontend 8089:80` → `http://127.0.0.1:8089`)
- **Bookstore Backend API (ClusterIP):** `http://backend.bookstore.svc.cluster.local:3000` (`/api/books`, `/api/orders`, `/health`, `/metrics`, `/api/simulate-error`)
- **Prometheus UI:** `kubectl port-forward -n monitoring svc/prometheus 9092:9090` → `http://127.0.0.1:9092`
- **Grafana UI (`admin` / `admin`):** `kubectl port-forward -n monitoring svc/grafana 3001:3000` → `http://127.0.0.1:3001`

---

## Q1: Containerization & Kubernetes Deployment

### 1. Docker Build & Push to Docker Hub
- `backend/Dockerfile`: Optimized `node:20-alpine` image running as non-root `node` user on port `3000`.
- `frontend/Dockerfile`: Multi-stage build (`node:20-alpine` Vite build → `nginx:1.27-alpine` static serving + reverse proxy).
```bash
docker build -t imvishalsingh/bookstore-backend:1.0.0 ./backend
docker build -t imvishalsingh/bookstore-frontend:1.0.0 ./frontend
docker push imvishalsingh/bookstore-backend:1.0.0
docker push imvishalsingh/bookstore-frontend:1.0.0
```

### 2. Kubernetes Manifests (`k8s/`)
- `00-namespace.yaml`: Creates `bookstore` namespace.
- `01-configmap.yaml` & `02-secret.yaml`: Supplies `DB_HOST`, `DB_PORT`, `DB_NAME`, `PORT`, `POSTGRES_USER`, and `POSTGRES_PASSWORD` to construct `DATABASE_URL` via Kubernetes Service DNS (`postgres:5432`).
- `03-database-pvc.yaml` & `04-database.yaml`: Persistent `1Gi` PVC (`postgres-pvc`) + PostgreSQL 16 Deployment & ClusterIP Service (`postgres`).
- `05-backend.yaml`: Backend Deployment (`2` replicas, CPU/memory requests & limits, `/health` liveness & readiness probes) + ClusterIP Service (`backend:3000`).
- `06-frontend.yaml`: Frontend Deployment (`2` replicas, resource requests & limits) + NodePort Service (`frontend:80` → `30090`).
- `07-ingress.yaml` & `08-hpa.yaml`: Standard `networking.k8s.io/v1` Ingress and `autoscaling/v2` HPA for `backend`.

```bash
kubectl apply -f ./k8s
kubectl get pods,svc,pvc -n bookstore -o wide
```

### 3. Q1 Verification
```bash
kubectl port-forward -n bookstore svc/frontend 8089:80
curl -s http://127.0.0.1:8089/api/books
curl -s -X POST http://127.0.0.1:8089/api/orders -H "Content-Type: application/json" -d '{"bookIds":[1,2]}'
```

---

## Q2: Monitoring, Dashboarding & Alerting

### 1. Prometheus Configuration (`prometheus/`)
- `prometheus/prometheus.yml`: Scrapes `backend.bookstore.svc.cluster.local:3000/metrics` (`bookstore-backend`) and Kubernetes node cAdvisor (`kubernetes-cadvisor`).
- `prometheus/monitoring-k8s.yaml`: Deploys Prometheus (with RBAC `ClusterRole` for cAdvisor) and Grafana in the `monitoring` namespace.
```bash
kubectl apply -f prometheus/monitoring-k8s.yaml
kubectl create configmap prometheus-config -n monitoring --from-file=prometheus.yml=prometheus/prometheus.yml --dry-run=client -o yaml | kubectl apply -f -
kubectl create configmap grafana-dashboards -n monitoring --from-file=online-bookstore-dashboard.json=grafana/online-bookstore-dashboard.json --dry-run=client -o yaml | kubectl apply -f -
kubectl create configmap grafana-alerting -n monitoring --from-file=alert-rules.yml=grafana/alert-rule.yml --dry-run=client -o yaml | kubectl apply -f -
```

### 2. PromQL Queries & Explanations
1. **HTTP Request Rate:** `sum(rate(http_requests_total[5m]))` — Computes total requests/sec across all backend Pods over a 5-minute window.
2. **HTTP Requests by Status Code:** `sum by (status_code) (http_requests_total)` — Aggregates cumulative requests grouped by HTTP response status (`200`, `201`, `500`).
3. **Bookstore Namespace CPU Usage:** `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))` — Measures total CPU cores/sec consumed by application containers in `bookstore`.

### 3. Grafana Dashboard & Alerting (`grafana/`)
- Dashboard export: `grafana/online-bookstore-dashboard.json` (**Online Bookstore Monitoring**, 4 panels).
- Alert rule export: `grafana/alert-rule.yml` (**High HTTP 5xx Error Rate** > 5% for 2m, guarded by a minimum traffic condition `sum(rate(http_requests_total[5m])) > 0.05` and `clamp_min(..., 0.001)` to avoid false alerts when idle).

---

## Verification Evidence (`screenshots/`)

### Q1 — Docker Hub Push, Kubernetes Deployment & Bookstore UI
**1. Docker Build & Docker Hub Push (`imvishalsingh/bookstore-*:1.0.0`)**
![Q1 Docker Push](screenshots/q1_docker_push.png)

**2. Kubernetes Pods, Services & Bound PVC (`namespace: bookstore`)**
![Q1 K8s Status](screenshots/q1_k8s_status.png)

**3. Live Online Bookstore React UI**
![Q1 Bookstore UI](screenshots/q1_bookstore_ui.png)

**4. API Verification (`GET /api/books`, `POST /api/orders`, `GET /metrics`)**
![Q1 API Test](screenshots/q1_api_test.png)

### Q2 — Prometheus Targets, PromQL Queries, Grafana Dashboard & 5xx Alert
**5. Prometheus Targets (`bookstore-backend`, `kubernetes-cadvisor`, `prometheus` UP)**
![Q2 Prometheus Targets](screenshots/q2_prometheus_targets.png)

**6. PromQL Query Outputs**
![Q2 PromQL Queries](screenshots/q2_promql_queries.png)

**7. Grafana Dashboard (`Online Bookstore Monitoring`)**
![Q2 Grafana Dashboard](screenshots/q2_grafana_dashboard.png)

**8. Grafana Alert Rule (`High HTTP 5xx Error Rate`)**
![Q2 Grafana Alert](screenshots/q2_grafana_alert.png)

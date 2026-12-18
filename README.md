# Online Bookstore — Deployment & Monitoring (SET A — AI316B)

## Student Details
- **GitHub Fork:** https://github.com/RakhiGarhwal/SSED-ESE-Set-A
- **Docker Hub Images:**
  - `rakhigarhwal/bookstore-backend:1.0.0`
  - `rakhigarhwal/bookstore-frontend:1.0.0`

## Q1 — Containerization & Kubernetes Deployment
- **Multi-stage Dockerfiles:** `backend/Dockerfile` (Node 20 Alpine) and `frontend/Dockerfile` (Vite build → Nginx Alpine).
- **Kubernetes Manifests (`k8s/`):**
  - `00-namespace.yaml` — Namespace `bookstore`
  - `01-configmap.yaml` — `DB_HOST`, `DB_PORT`, `DB_NAME`, `PORT`
  - `02-secret.yaml` — PostgreSQL credentials
  - `03-database-pvc.yaml` — PersistentVolumeClaim (`1Gi`, `Bound`)
  - `04-database.yaml` — PostgreSQL Deployment & ClusterIP Service
  - `05-backend.yaml` — Backend Deployment (2 replicas, resource limits, `/health` readiness & liveness probes) & ClusterIP Service
  - `06-frontend.yaml` — Frontend Deployment (2 replicas, resource limits) & NodePort Service (`30080`)
  - `07-ingress.yaml` — Ingress rule (`bookstore.local`)
  - `08-hpa.yaml` — HorizontalPodAutoscaler for backend
- **Deploy:** `kubectl apply -f k8s/`

### Verification Outputs
- `GET /health` → `{"status":"ok"}`
- `GET /api/books` → Returns seeded books from PostgreSQL
- `POST /api/orders` → Returns `ORD-...` demo order confirmation
- `GET /metrics` → Exposes `http_requests_total` and process metrics

## Q2 — Prometheus, Grafana & Alerting
- **Manifests & Configs:**
  - `k8s/09-monitoring.yaml` — Prometheus & Grafana in `monitoring` namespace
  - `prometheus/prometheus.yml` — Scrapes `backend.bookstore.svc.cluster.local:3000/metrics`
  - `prometheus/alerts.yml` — `High5xxErrorRate` (>5% 5xx for 2m with minimum-traffic guard)
  - `grafana/online-bookstore-dashboard.json` — `Online Bookstore Monitoring` (4 panels)

### PromQL Queries & Verified Outputs
1. **HTTP request rate:** `sum(rate(http_requests_total[5m]))` → `1.867875333125015` req/s
2. **HTTP requests by status code:** `sum by (status_code) (http_requests_total)` → `{status_code="200"} 149`
3. **Backend CPU usage:** `sum(rate(process_cpu_seconds_total{job="bookstore-backend"}[5m]))` → `0.15300785744404766` cores

### Access URLs (via `kubectl port-forward`)
- **Frontend:** `http://localhost:30080` (NodePort)
- **Prometheus:** `http://localhost:9090` (`kubectl port-forward -n monitoring svc/prometheus 9090:9090`)
- **Grafana:** `http://localhost:3001` (`admin` / `admin`) (`kubectl port-forward -n monitoring svc/grafana 3001:3000`)

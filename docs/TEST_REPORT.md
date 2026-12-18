# Test Report — SSED ESE Set A (Online Bookstore Kubernetes & Monitoring)

All tests below were executed against the live Docker builds, Docker Compose stack, Kubernetes cluster (`docker-desktop` / `kind` v1.36.1), Prometheus (`v2.54.1`), `kube-state-metrics` (`v2.13.0`), and Grafana (`11.2.2`).

| Test | Expected Result | Actual Result | Status |
|---|---|---|---|
| Frontend Vite production build (`npm run build`) | `dist/` bundle builds cleanly with zero errors | Built 30 modules (`dist/index.html`, CSS, JS) in 1.02s | PASS |
| Docker image builds (`mukesh9555/bookstore-backend:v1`, `mukesh9555/bookstore-frontend:v1`) | Multi-stage frontend & optimized backend images build | Both images built (`backend`: 212 MB disk / 52.7 MB content, `frontend`: 73.8 MB disk / 21 MB content) | PASS |
| Docker Compose local stack (`db`, `backend`, `frontend`) | All 3 containers healthy; `/health`, `/api/books`, `/metrics` respond | `db` healthy, `/health` returned `{"status":"ok"}`, `/api/books` returned 2 books, `/metrics` returned PromQL series | PASS |
| Docker Hub push (`mukesh9555/bookstore-backend:v1`, `mukesh9555/bookstore-frontend:v1`) | Both tags pushed to Docker Hub registry | Pushed `backend:v1` (`sha256:ace45742...`) and `frontend:v1` (`sha256:6191c829...`); verified public Docker Hub pages | PASS |
| Kubernetes Namespace, ConfigMap, Secret, Ingress, HPA | All resources created in `bookstore` without errors | `namespace/bookstore`, `configmap/bookstore-config`, `secret/postgres-secret`, `ingress/bookstore-ingress`, `hpa/backend-hpa` active | PASS |
| PostgreSQL PVC (`kubectl get pvc -n bookstore`) | `postgres-pvc` binds dynamically | `postgres-pvc` `Bound` (`1Gi`, `RWO`, `standard`) | PASS |
| Kubernetes Pods (`kubectl get pods -n bookstore`) | `postgres`, `backend`, and 2 `frontend` pods `1/1 Running` | All 4 pods `1/1 Running` with `0` restarts | PASS |
| Kubernetes Services (`kubectl get svc -n bookstore`) | `postgres` (ClusterIP:5432), `backend` (ClusterIP:3000), `frontend` (NodePort 80:30080) | All 3 services created with valid endpoints | PASS |
| Frontend UI & Book Catalogue (`http://localhost:8080`) | Page loads; displays seeded books from PostgreSQL | Loaded in Chrome (`200 OK`); displayed *The Kubernetes Book* ($29.99) and *Designing Data-Intensive Applications* ($45.00) | PASS |
| Demo Order Submission (`POST /api/orders` via UI & API) | Returns `201 Created` with order ID and confirmation banner | UI click displayed `Demo order accepted for "The Kubernetes Book" (Order ID: ORD-1797570955176)` | PASS |
| Backend `/metrics` endpoint | Exposes `http_requests_total` with `status_code` and `process_*` metrics | Returned `http_requests_total{method,route,status_code}` and `process_cpu_seconds_total` | PASS |
| Prometheus Targets (`http://localhost:9090/targets`) | `bookstore-backend`, `kube-state-metrics`, `kubernetes-cadvisor`, `prometheus` all `UP` | All 4 scrape targets `UP` (`bookstore-backend` scraping `backend.bookstore.svc.cluster.local:3000/metrics`) | PASS |
| PromQL Query 1: `sum(rate(http_requests_total[5m]))` | Returns non-empty request rate | Returned `0.08333009523809523` req/s (and live time series in Graph UI) | PASS |
| PromQL Query 2: `sum by (status_code) (http_requests_total)` | Returns request counts grouped by `status_code` | Returned `status_code="200": 81`, `status_code="201": 1` (and updated live) | PASS |
| PromQL Query 3: `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))` | Returns container CPU usage in `bookstore` | Returned `0.009226913979774848` cores from kubelet cAdvisor | PASS |
| Grafana Data Source & Dashboard (`Online Bookstore Monitoring`) | Provisioned dashboard connects to Prometheus and renders all 4 panels with live data | All 4 panels (*HTTP Request Rate*, *HTTP Requests by Status Code*, *Backend CPU Usage*, *Backend Pod Availability*) rendered live data | PASS |
| Grafana Alert Rule (`BookstoreHighHTTP5xxRate`) | Transitions `Normal` → `Pending` → `Firing` when 5xx > 5% for 2m, then recovers | 40 HTTP 500s triggered `Pending` at `05:18:10Z` → `Firing` (`Alerting`, 29.72% 5xx) at `05:20:10Z`; recovered to `Normal` at `05:24:10Z` after healthy traffic | PASS |

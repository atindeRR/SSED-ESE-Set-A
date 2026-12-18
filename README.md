# Online Bookstore — Kubernetes Deployment & Monitoring (SET A)

Deployed full-stack **Online Bookstore** application (React/Vite + Nginx frontend, Node.js/Express backend, PostgreSQL database) on Kubernetes (Minikube) with Prometheus, `kube-state-metrics`, and Grafana monitoring & alerting.

---

## 1. Container Images & Registry (Docker Hub)

| Component | Image & Tag | Docker Hub URL | Dockerfile |
|---|---|---|---|
| Backend (Node.js / Express) | `shanishah4/bookstore-backend:1.0.0` | https://hub.docker.com/r/shanishah4/bookstore-backend | [backend/Dockerfile](backend/Dockerfile) |
| Frontend (React / Vite + Nginx) | `shanishah4/bookstore-frontend:1.0.0` | https://hub.docker.com/r/shanishah4/bookstore-frontend | [frontend/Dockerfile](frontend/Dockerfile) |

### Build, Tag, and Push
```powershell
docker build -t shanishah4/bookstore-backend:1.0.0 ./backend
docker build -t shanishah4/bookstore-frontend:1.0.0 ./frontend
docker push shanishah4/bookstore-backend:1.0.0
docker push shanishah4/bookstore-frontend:1.0.0
```

---

## 2. Q1 — Kubernetes Deployment (`bookstore` Namespace)

### Architecture & Manifests
| Manifest | Resource & Purpose |
|---|---|
| [k8s/00-namespace.yaml](k8s/00-namespace.yaml) | Namespace `bookstore` |
| [k8s/01-configmap.yaml](k8s/01-configmap.yaml) | ConfigMap `bookstore-config` (`POSTGRES_HOST: postgres.bookstore.svc.cluster.local`, `POSTGRES_PORT: 5432`, `POSTGRES_DB: bookstore`, `PORT: 3000`) |
| [k8s/02-secret.yaml](k8s/02-secret.yaml) | Secret `postgres-secret` (`POSTGRES_USER`, `POSTGRES_PASSWORD`) |
| [k8s/03-database-pvc.yaml](k8s/03-database-pvc.yaml) | PersistentVolumeClaim `postgres-pvc` (`1Gi`, `ReadWriteOnce`) |
| [k8s/04-database.yaml](k8s/04-database.yaml) | PostgreSQL `16-alpine` Deployment (with PVC mount & `pg_isready` probes) + `ClusterIP` Service `postgres:5432` |
| [k8s/05-backend.yaml](k8s/05-backend.yaml) | Backend Deployment (`wait-for-postgres` initContainer, `DATABASE_URL` from ConfigMap/Secret via Kubernetes Service DNS, CPU/memory requests & limits, `/health` liveness & readiness probes) + `ClusterIP` Service `backend:3000` |
| [k8s/06-frontend.yaml](k8s/06-frontend.yaml) | Frontend Deployment (CPU/memory requests & limits, `/` probes) + `NodePort` Service `frontend` (`80:32073/TCP`) |
| [k8s/07-ingress.yaml](k8s/07-ingress.yaml) | Ingress `bookstore-ingress` (`bookstore.local` -> `frontend:80`) |
| [k8s/08-hpa.yaml](k8s/08-hpa.yaml) | HorizontalPodAutoscaler `backend-hpa` (1–3 replicas, 70% CPU target) |

### Setup & Verification Steps
```powershell
# Deploy application manifests
kubectl apply -f k8s/

# Verify Pods, Services, PVC, ConfigMap, Secret
kubectl get pods,svc,pvc,cm,secret -n bookstore

# Expose frontend locally
kubectl port-forward -n bookstore svc/frontend 8090:80
```

### Application URLs & API Verification
- **Frontend Web UI:** `http://localhost:8090` (or Minikube NodePort `32073`)
- **Books Catalogue API:** `GET http://localhost:8090/api/books`
- **Demo Order API:** `POST http://localhost:8090/api/orders`
- **Backend Health & Metrics (ClusterIP `backend:3000`):** `/health`, `/metrics`

```powershell
# Verify book catalogue
curl.exe -s http://localhost:8090/api/books

# Place a demo order
curl.exe -s -X POST http://localhost:8090/api/orders -H "Content-Type: application/json" -d '{\"bookIds\":[1]}'
```

---

## 3. Q2 — Monitoring, Dashboarding, and Alerting (`monitoring` Namespace)

### Monitoring Files
- **Prometheus Scrape Configuration:** [prometheus/prometheus.yml](prometheus/prometheus.yml)
- **Monitoring Manifests:**
  - [monitoring/00-namespace.yaml](monitoring/00-namespace.yaml) (`monitoring` Namespace)
  - [monitoring/01-prometheus.yaml](monitoring/01-prometheus.yaml) (`prom/prometheus:v2.55.1` + RBAC for kubelet cAdvisor & Kubernetes discovery)
  - [monitoring/02-kube-state-metrics.yaml](monitoring/02-kube-state-metrics.yaml) (`kube-state-metrics:v2.13.0` + RBAC)
  - [monitoring/03-grafana.yaml](monitoring/03-grafana.yaml) (`grafana/grafana:11.3.0` with provisioned Prometheus datasource, dashboard provider, and Unified Alerting rule)
- **Exported Grafana Dashboard JSON:** [grafana/online-bookstore-dashboard.json](grafana/online-bookstore-dashboard.json)

### Setup & Access Steps
```powershell
# Deploy monitoring stack
kubectl apply -f monitoring/00-namespace.yaml
kubectl create configmap prometheus-config -n monitoring --from-file=prometheus.yml=prometheus/prometheus.yml --dry-run=client -o yaml | kubectl apply -f -
kubectl create configmap grafana-dashboards -n monitoring --from-file=online-bookstore-dashboard.json=grafana/online-bookstore-dashboard.json --dry-run=client -o yaml | kubectl apply -f -
kubectl apply -f monitoring/

# Verify monitoring pods & services
kubectl get pods,svc -n monitoring

# Port-forward Prometheus and Grafana UIs
kubectl port-forward -n monitoring svc/prometheus 9090:9090
kubectl port-forward -n monitoring svc/grafana 3001:3000
```

- **Prometheus UI:** `http://localhost:9090` (`Status -> Targets` shows `bookstore-backend`, `kube-state-metrics`, `kubernetes-cadvisor`, and `prometheus` all `UP`)
- **Grafana UI:** `http://localhost:3001` (Username: `admin`, Password: `admin`) -> Dashboard: **Online Bookstore Monitoring**

### PromQL Queries & Explanations

1. **HTTP Request Rate:**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   Measures the overall per-second HTTP request rate handled by the backend across all routes over a 5-minute sliding window.

2. **HTTP Requests Grouped by Status Code:**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   Breaks down total cumulative HTTP requests by response `status_code` (`200`, `201`, `304`, `500`, etc.) to distinguish healthy traffic from client/server errors.

3. **Container CPU Usage in `bookstore` Namespace:**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   Calculates aggregate CPU core usage per second across application containers in the `bookstore` namespace (excluding pause/`POD` containers) using kubelet cAdvisor metrics.

4. **Backend Pod Readiness (Grafana Panel 4 via `kube-state-metrics`):**
   ```promql
   sum(kube_pod_status_ready{namespace="bookstore", condition="true", pod=~"backend-.*"})
   ```
   Reports the number of Ready `backend` pods in the `bookstore` namespace.

### Grafana Alert Rule & False-Alert Prevention
- **Rule Name:** `High HTTP 5xx Error Rate` (Folder: `Bookstore Alerts`, Evaluation interval: `30s`, Pending duration `for`: `2m`)
- **5xx Error Percentage Expression (`A`):**
  ```promql
  (sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.001) * 100
  ```
- **Minimum Traffic Expression (`B`):**
  ```promql
  sum(rate(http_requests_total[5m])) or vector(0)
  ```
- **Alert Condition (`E`):** `$C > 5 && $D >= 0.05`
  - Fires only when the HTTP `5xx` error rate exceeds **5%** **and** request rate is at least **0.05 req/s**, preventing false alerts when no traffic is served (along with `clamp_min(..., 0.001)` to avoid division by zero).
- **Controlled 5xx Test:** Sending `POST /api/books` with invalid numeric `price` (`{"title":"AlertTest","author":"Test","price":"invalid"}`) triggers `500 Internal server error` responses, transitioning the rule from `Normal` -> `Pending` -> `Alerting` (`firing`) after 2 consecutive minutes.

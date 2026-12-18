# Online Bookstore — Kubernetes Deployment & Monitoring Solution (Set A)

## Student & Submission Details

| Field | Details |
|---|---|
| **Student Name** | Pranjal Yagyasaini |
| **University Roll Number** | 202401100300175 |
| **Branch & Section** | CSE-AI — Section C |
| **Course / Exam** | SSED (AI316B) — ESE Set A |
| **Forked GitHub Repository** | https://github.com/pranjal224153/SSED-ESE-Set-A |
| **Upstream Repository** | https://github.com/atindeRR/SSED-ESE-Set-A |
| **GitHub Pull Request** | https://github.com/atindeRR/SSED-ESE-Set-A/pull/194 |
| **Backend Docker Image** | `aspranjal/bookstore-backend:1.0.0` (`latest`) — [Docker Hub](https://hub.docker.com/r/aspranjal/bookstore-backend) |
| **Frontend Docker Image** | `aspranjal/bookstore-frontend:1.0.0` (`latest`) — [Docker Hub](https://hub.docker.com/r/aspranjal/bookstore-frontend) |
| **Application URL (Port-Forward / NodePort)** | `http://localhost:8080` (via `kubectl port-forward -n bookstore svc/frontend 8080:80`) / NodePort `30080` |
| **Prometheus URL** | `http://localhost:9090` (via `kubectl port-forward -n monitoring svc/prometheus 9090:9090`) / NodePort `30090` |
| **Grafana URL** | `http://localhost:3000` (via `kubectl port-forward -n monitoring svc/grafana 3000:3000`, credentials `admin` / `admin`) / NodePort `30300` |

---

## Repository Structure

```text
.
├── backend/
│   ├── Dockerfile                     # Optimized Node.js 20 Alpine image (non-root user)
│   ├── .dockerignore
│   ├── package.json
│   └── src/server.js                  # Express API + PostgreSQL init + prom-client /metrics
├── frontend/
│   ├── Dockerfile                     # Multi-stage Vite build + Nginx 1.27 Alpine runtime
│   ├── .dockerignore
│   ├── nginx.conf                     # Serves React SPA & proxies /api/, /health, /metrics -> backend:3000
│   └── src/main.jsx                   # Uses relative API base (VITE_API_URL ?? '') for K8s Nginx proxy
├── k8s/
│   ├── 00-namespace.yaml              # Namespace: bookstore
│   ├── 01-configmap.yaml              # ConfigMap: bookstore-config (DB_HOST, DB_PORT, POSTGRES_DB, PORT)
│   ├── 02-secret.yaml                 # Secret: bookstore-secret (POSTGRES_USER, POSTGRES_PASSWORD)
│   ├── 03-database-pvc.yaml           # PersistentVolumeClaim: postgres-pvc (1Gi, standard)
│   ├── 04-database.yaml               # PostgreSQL Deployment + ClusterIP Service (postgres:5432)
│   ├── 05-backend.yaml                # Backend Deployment (probes, limits, Prometheus annotations) + ClusterIP Service
│   ├── 06-frontend.yaml               # Frontend Deployment (probes, limits) + NodePort Service (30080)
│   ├── 07-ingress.yaml                # Ingress (bookstore-ingress)
│   ├── 08-hpa.yaml                    # HorizontalPodAutoscaler (backend-hpa)
│   └── monitoring/
│       ├── 01-prometheus.yaml         # monitoring Namespace, RBAC, Prometheus Deployment + NodePort Service (30090)
│       ├── 02-kube-state-metrics.yaml # kube-state-metrics RBAC, Deployment + ClusterIP Service
│       └── 03-grafana.yaml            # Grafana Datasource provisioning, Deployment + NodePort Service (30300)
├── prometheus/
│   └── prometheus.yml                 # Scrapes bookstore-backend, kube-state-metrics, kubernetes-cadvisor, prometheus
├── grafana/
│   ├── online-bookstore-dashboard.json # Exported Grafana Dashboard ("Online Bookstore Monitoring")
│   └── alert-rule.json                # Exported Grafana Alert Rule ("Bookstore High HTTP 5xx Error Rate")
├── docs/
│   ├── verification-output.txt        # Live kubectl, /health, /api/books, /api/orders, /metrics output
│   └── frontend-order-dialog.txt      # Browser demo order confirmation output
├── screenshots/                       # Evidence screenshots (Frontend, Prometheus, PromQL, Grafana, Alerting)
└── docker-compose.yml                 # Local Docker Compose baseline
```

---

## Q1: Containerization & Kubernetes Deployment

### Part A — Docker Images

1. **Backend (`backend/Dockerfile`)**: Uses `node:20-alpine`, installs production dependencies (`npm install --omit=dev`), runs as the unprivileged `node` user, exposes port `3000`, and reads `DATABASE_URL` and `PORT` from environment variables.
2. **Frontend (`frontend/Dockerfile`)**: Uses a **multi-stage build** (`node:20-alpine` builder runs `npm run build`, `nginx:1.27-alpine` serves `/usr/share/nginx/html` and proxies `/api/`, `/health`, and `/metrics` to `http://backend:3000`).

```bash
# Build and push images to Docker Hub
docker build -t aspranjal/bookstore-backend:1.0.0 -t aspranjal/bookstore-backend:latest ./backend
docker build -t aspranjal/bookstore-frontend:1.0.0 -t aspranjal/bookstore-frontend:latest ./frontend

docker push aspranjal/bookstore-backend:1.0.0
docker push aspranjal/bookstore-backend:latest
docker push aspranjal/bookstore-frontend:1.0.0
docker push aspranjal/bookstore-frontend:latest
```

### Part B — Deploy to Kubernetes

```bash
kubectl apply -f k8s/00-namespace.yaml \
  -f k8s/01-configmap.yaml \
  -f k8s/02-secret.yaml \
  -f k8s/03-database-pvc.yaml \
  -f k8s/04-database.yaml \
  -f k8s/05-backend.yaml \
  -f k8s/06-frontend.yaml \
  -f k8s/07-ingress.yaml \
  -f k8s/08-hpa.yaml

kubectl rollout status deployment/postgres -n bookstore
kubectl rollout status deployment/backend -n bookstore
kubectl rollout status deployment/frontend -n bookstore
```

### Verification Commands & Evidence

```bash
kubectl get pods -n bookstore
kubectl get svc -n bookstore
kubectl get pvc -n bookstore
kubectl port-forward -n bookstore svc/frontend 8080:80
```

- `GET /health` -> `{"status":"ok"}`
- `GET /api/books` -> Returns seeded books (*The Kubernetes Book*, *Designing Data-Intensive Applications*) from PostgreSQL.
- `POST /api/orders` -> Returns `201 Created` (`{"message":"Demo order accepted","bookIds":[1],"orderId":"ORD-..."}`).
- Full command outputs are saved in [docs/verification-output.txt](docs/verification-output.txt).

![Campus Bookstore Frontend](screenshots/01-bookstore-frontend.png)

---

## Q2: Monitoring, Dashboarding & Alerting

### Part A — Reproducing the Monitoring Setup

```bash
kubectl apply -f k8s/monitoring/01-prometheus.yaml
kubectl create configmap prometheus-config --from-file=prometheus.yml=prometheus/prometheus.yml -n monitoring --dry-run=client -o yaml | kubectl apply -f -
kubectl apply -f k8s/monitoring/02-kube-state-metrics.yaml -f k8s/monitoring/03-grafana.yaml

kubectl rollout status deployment/prometheus -n monitoring
kubectl rollout status deployment/kube-state-metrics -n monitoring
kubectl rollout status deployment/grafana -n monitoring

# Access UIs
kubectl port-forward -n monitoring svc/prometheus 9090:9090
kubectl port-forward -n monitoring svc/grafana 3000:3000
```

Prometheus scrapes four jobs defined in [prometheus/prometheus.yml](prometheus/prometheus.yml):
- `bookstore-backend` (`http://backend.bookstore.svc.cluster.local:3000/metrics`)
- `kube-state-metrics` (`http://kube-state-metrics.monitoring.svc.cluster.local:8080/metrics`)
- `kubernetes-cadvisor` (kubelet cAdvisor metrics via Kubernetes API proxy)
- `prometheus` (`localhost:9090/metrics`)

![Prometheus Targets UP](screenshots/02-prometheus-targets.png)

### PromQL Queries & Explanations

1. **Query 1 — HTTP request rate:**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   Calculates the per-second rate of all HTTP requests averaged over a 5-minute sliding window across all routes and status codes.
   ![PromQL Query 1](screenshots/03-promql-request-rate.png)

2. **Query 2 — HTTP requests grouped by status code:**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   Aggregates cumulative HTTP request counts partitioned by HTTP status code (`200`, `201`, `500`), enabling immediate visibility into healthy vs. error responses.
   ![PromQL Query 2](screenshots/04-promql-status-codes.png)

3. **Query 3 — CPU usage for containers in the `bookstore` namespace:**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   Measures total CPU cores consumed per second by application containers (`frontend`, `backend`, `postgres`) in the `bookstore` namespace, excluding pause (`POD`) containers.
   ![PromQL Query 3](screenshots/05-promql-cpu-usage.png)

---

### Part B — Grafana Dashboard (`Online Bookstore Monitoring`)

- Dashboard JSON export: [grafana/online-bookstore-dashboard.json](grafana/online-bookstore-dashboard.json)
- Import via Grafana UI (`Dashboards -> Import`) or API (`POST /api/dashboards/db`), using the provisioned `prometheus` datasource.
- Panels included:
  1. **HTTP Request Rate Over Time** (`sum(rate(http_requests_total[5m]))`)
  2. **HTTP Requests Grouped by Status Code** (`sum by (status_code) (http_requests_total)`)
  3. **Backend Container CPU Usage (bookstore namespace)** (`sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))`)
  4. **Backend Pod Availability / Readiness** (`sum(kube_pod_status_ready{namespace="bookstore", pod=~"backend-.*", condition="true"})`)
  5. **HTTP 5xx Error Rate (%)** (visualizes the alerting metric against the 5% threshold)

![Grafana Dashboard](screenshots/06-grafana-dashboard.png)

---

### Part C — Alerting (`Bookstore High HTTP 5xx Error Rate`)

- Alert rule JSON export: [grafana/alert-rule.json](grafana/alert-rule.json)
- **Rule Name:** `Bookstore High HTTP 5xx Error Rate`
- **Evaluation Interval / Pending Period:** Evaluated every `10s`; fires when condition holds for `2m` (`for: 2m`).
- **Threshold Condition:** `> 5` (5%)
- **Expression (with minimum-traffic guard to prevent false alerts):**
  ```promql
  (
    (sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0))
    /
    clamp_min(sum(rate(http_requests_total[5m])), 0.001)
  ) * 100
  *
  (sum(rate(http_requests_total[5m])) > bool 0.05)
  ```
  - `or vector(0)` prevents `NoData` when zero `5xx` responses have occurred.
  - `(sum(rate(http_requests_total[5m])) > bool 0.05)` acts as a minimum-traffic gate (`> 0.05 req/s`, ~3 req/min): when the system is idle or receiving negligible traffic, it evaluates to `0`, preventing false-positive alerts from single stray requests or zero division.
- **Controlled Verification:** Sending invalid `POST /api/books` payloads (`price: "invalid"`) produced controlled HTTP `500` responses (`~45–52%` 5xx rate at `> 0.5 req/s`), transitioning the alert rule from `Normal` -> `Pending` -> **`Firing`** after 2 consecutive minutes.

![Grafana Alert Rule Firing](screenshots/08-grafana-alert-detail.png)

---

## Reference: Original Assignment Instructions

- **Task:** Deployment and Monitoring of an Online Bookstore (SSED AI316B — Set A, 100 Marks)
- **Q1 (50 Marks):** Containerization (multi-stage React frontend + Node.js backend, Docker Hub push) & Kubernetes Deployment (`bookstore` Namespace, ConfigMap, Secret, PostgreSQL PVC, Deployments, Services, Ingress/NodePort, resource limits, liveness/readiness probes).
- **Q2 (50 Marks):** Prometheus `/metrics` scraping, 3 PromQL queries, Grafana `Online Bookstore Monitoring` dashboard, and Grafana 5xx > 5% for 2m alert rule with false-alert mitigation and live verification.

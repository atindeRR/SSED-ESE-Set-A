# Online Bookstore — Kubernetes Deployment & Monitoring (SSED ESE Set A)

Full-stack Online Bookstore application (React + Vite frontend served via Nginx, Node.js/Express REST API backend, and PostgreSQL database) containerized with Docker, deployed on Kubernetes (Minikube), and monitored with Prometheus, `kube-state-metrics`, cAdvisor, and Grafana.

---

## Repository & Image Links

- **GitHub Repository:** `https://github.com/Dhruv-coder797/SSED-ESE-Set-A-ESE-`
- **Backend Docker Image:** [`dhruvdocker86301/bookstore-backend:1.0.0`](https://hub.docker.com/r/dhruvdocker86301/bookstore-backend) (`dhruvdocker86301/bookstore-backend:latest`)
- **Frontend Docker Image:** [`dhruvdocker86301/bookstore-frontend:1.0.0`](https://hub.docker.com/r/dhruvdocker86301/bookstore-frontend) (`dhruvdocker86301/bookstore-frontend:latest`)

---

## Application & Monitoring URLs (Local Minikube)

| Service | Access Method | URL |
|---|---|---|
| Bookstore Frontend | Ingress (`bookstore-ingress` via `minikube tunnel` / port-forward) | `http://127.0.0.1/` (or `http://127.0.0.1:8082` via port-forward) |
| Bookstore Frontend | NodePort (`frontend` Service, port `30081`) / `kubectl port-forward -n bookstore svc/frontend 8081:80` | `http://127.0.0.1:8081` |
| Backend API (`/api/books`, `/api/orders`, `/health`, `/metrics`) | Proxied by Nginx at `/api/*`, `/health`, `/metrics` | `http://127.0.0.1:8081/api/books` |
| Prometheus UI | NodePort `30090` / `kubectl port-forward -n monitoring svc/prometheus 9091:9090` | `http://127.0.0.1:9091` |
| Grafana UI (`admin` / `admin`) | NodePort `30300` / `kubectl port-forward -n monitoring svc/grafana 3030:3000` | `http://127.0.0.1:3030` |

---

## Project Structure

```text
SSED-ESE-Set-A/
├── backend/
│   ├── Dockerfile                 # Multi-stage Node 20 Alpine production image (non-root user)
│   ├── .dockerignore
│   ├── package.json
│   └── src/server.js              # Express API, PostgreSQL init + retry, prom-client /metrics, /health
├── frontend/
│   ├── Dockerfile                 # Multi-stage Node 20 builder + Nginx 1.27 Alpine runner
│   ├── .dockerignore
│   ├── nginx.conf                 # Serves SPA and proxies /api/, /health, /metrics to backend:3000
│   ├── package.json
│   └── src/main.jsx               # React UI using relative /api/* paths
├── k8s/
│   ├── 00-namespace.yaml          # Namespace: bookstore
│   ├── 01-configmap.yaml          # ConfigMap: POSTGRES_HOST (Service DNS), POSTGRES_PORT, POSTGRES_DB, PORT
│   ├── 02-secret.yaml             # Secret: POSTGRES_USER, POSTGRES_PASSWORD
│   ├── 03-database-pvc.yaml       # PVC: postgres-pvc (1Gi, ReadWriteOnce)
│   ├── 04-database.yaml           # PostgreSQL Deployment + ClusterIP Service (postgres:5432)
│   ├── 05-backend.yaml            # Backend Deployment (2 replicas, probes, limits) + ClusterIP Service (backend:3000)
│   ├── 06-frontend.yaml           # Frontend Deployment (2 replicas, probes, limits) + NodePort Service (30081)
│   ├── 07-ingress.yaml            # Nginx Ingress routing / -> frontend:80
│   └── 08-hpa.yaml                # HorizontalPodAutoscaler for backend (2-5 replicas at 70% CPU)
├── prometheus/
│   └── prometheus.yml             # Scrape config for bookstore-backend endpoints, cAdvisor, kube-state-metrics
├── monitoring/
│   ├── prometheus.yaml            # monitoring Namespace, RBAC, Prometheus Deployment + NodePort Service
│   ├── kube-state-metrics.yaml    # kube-state-metrics RBAC, Deployment, ClusterIP Service
│   ├── grafana.yaml               # Grafana Deployment, Prometheus datasource provisioning, NodePort Service
│   ├── grafana-dashboard.json     # Exported "Online Bookstore Monitoring" dashboard
│   └── grafana-alert-rule.json    # Exported "High HTTP 5xx Error Rate (>5%)" alert rule
├── screenshots/                   # Deployment, PromQL, Grafana dashboard & firing alert evidence
└── docker-compose.yml             # Local Docker Compose setup
```

---

## Q1: Containerization and Kubernetes Deployment

### 1. Build and Push Docker Images

```powershell
docker build -t dhruvdocker86301/bookstore-backend:1.0.0 -t dhruvdocker86301/bookstore-backend:latest ./backend
docker build -t dhruvdocker86301/bookstore-frontend:1.0.0 -t dhruvdocker86301/bookstore-frontend:latest ./frontend

docker push dhruvdocker86301/bookstore-backend:1.0.0
docker push dhruvdocker86301/bookstore-backend:latest
docker push dhruvdocker86301/bookstore-frontend:1.0.0
docker push dhruvdocker86301/bookstore-frontend:latest
```

### 2. Deploy to Kubernetes (Minikube)

```powershell
minikube start
minikube addons enable ingress
minikube addons enable metrics-server

kubectl apply -f k8s/00-namespace.yaml
kubectl apply -f k8s/01-configmap.yaml
kubectl apply -f k8s/02-secret.yaml
kubectl apply -f k8s/03-database-pvc.yaml
kubectl apply -f k8s/04-database.yaml
kubectl apply -f k8s/05-backend.yaml
kubectl apply -f k8s/06-frontend.yaml
kubectl apply -f k8s/07-ingress.yaml
kubectl apply -f k8s/08-hpa.yaml
```

### 3. Verify Deployment & Application Connectivity

```powershell
kubectl get pods,svc,pvc,ingress,hpa -n bookstore
```

Test frontend and APIs via `kubectl port-forward`:

```powershell
kubectl port-forward -n bookstore svc/frontend 8081:80
```

- **List books (`GET /api/books`):**
  ```powershell
  Invoke-RestMethod -Uri "http://127.0.0.1:8081/api/books"
  ```
  Returns seeded books from PostgreSQL (`The Kubernetes Book` and `Designing Data-Intensive Applications`).
- **Place demo order (`POST /api/orders`):**
  ```powershell
  Invoke-RestMethod -Method Post -Uri "http://127.0.0.1:8081/api/orders" -ContentType "application/json" -Body '{"bookIds":[1]}'
  ```
  Returns `{"message":"Demo order accepted","bookIds":[1],"orderId":"ORD-..."}`.
- **Health check (`GET /health`):** Returns `{"status":"ok"}` after executing `SELECT 1` against PostgreSQL.

Evidence screenshot: [01-bookstore-ui.png](screenshots/01-bookstore-ui.png)

---

## Q2: Monitoring, Dashboarding, and Alerting

### 1. Deploy Prometheus, kube-state-metrics, and Grafana

```powershell
kubectl apply -f monitoring/prometheus.yaml
kubectl create configmap prometheus-config --from-file=prometheus/prometheus.yml -n monitoring --dry-run=client -o yaml | kubectl apply -f -
kubectl apply -f monitoring/kube-state-metrics.yaml
kubectl apply -f monitoring/grafana.yaml
```

Verify all monitoring pods are running:

```powershell
kubectl get pods,svc -n monitoring
```

Open Prometheus (`kubectl port-forward -n monitoring svc/prometheus 9091:9090`) and verify `/targets` shows `bookstore-backend` (2/2 up), `kube-state-metrics` (1/1 up), `kubernetes-cadvisor` (1/1 up), and `prometheus` (1/1 up).

Evidence screenshot: [02-prometheus-targets.png](screenshots/02-prometheus-targets.png)

### 2. PromQL Queries & Explanations

1. **Query 1 — HTTP request rate:**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   Computes the per-second rate of change of `http_requests_total` over a 5-minute rolling window for each backend pod and sums them into the total cluster-wide HTTP request rate (req/s).
   Screenshot: [03-promql-q1-request-rate.png](screenshots/03-promql-q1-request-rate.png)

2. **Query 2 — HTTP requests grouped by status code:**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   Aggregates cumulative HTTP request counts across all backend pods grouped by the `status_code` label (`200`, `201`, `500`, etc.), allowing immediate inspection of successful vs. error response totals.
   Screenshot: [04-promql-q2-status-codes.png](screenshots/04-promql-q2-status-codes.png)

3. **Query 3 — CPU usage for containers in the `bookstore` namespace:**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   Computes total CPU core utilization per second across all application containers (excluding pod pause/cgroup summary containers) in the `bookstore` namespace using kubelet cAdvisor metrics.
   Screenshot: [05-promql-q3-container-cpu.png](screenshots/05-promql-q3-container-cpu.png)

### 3. Grafana Dashboard — `Online Bookstore Monitoring`

Exported JSON: [monitoring/grafana-dashboard.json](monitoring/grafana-dashboard.json)

Included panels:
1. **HTTP Request Rate Over Time** (`timeseries`): `sum(rate(http_requests_total[5m]))`
2. **HTTP Requests Grouped by Status Code** (`timeseries`): `sum by (status_code) (http_requests_total)`
3. **Backend CPU Usage (cores)** (`timeseries`): `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))` and per-pod `sum by (pod) (rate(container_cpu_usage_seconds_total{namespace="bookstore", container="backend"}[5m]))`
4. **Backend Pod Availability / Readiness** (`stat`): `sum(kube_pod_status_ready{namespace="bookstore", pod=~"backend-.*", condition="true"})`
5. **HTTP 5xx Error Rate (%)** (`timeseries`): `((sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / (clamp_min(sum(rate(http_requests_total[5m])), 0.001) or vector(0.001))) * 100`

Screenshot: [06-grafana-dashboard.png](screenshots/06-grafana-dashboard.png)

### 4. Grafana Alert Rule — `High HTTP 5xx Error Rate (>5%)`

Exported JSON: [monitoring/grafana-alert-rule.json](monitoring/grafana-alert-rule.json)

- **Evaluation Interval:** Every `30s`
- **Pending Duration (`for`):** `2m` (fires after 2 consecutive minutes above threshold)
- **Queries & Condition:**
  - `A` (5xx Error Rate %):
    ```promql
    ((sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / (clamp_min(sum(rate(http_requests_total[5m])), 0.001) or vector(0.001))) * 100
    ```
  - `B` (Total Traffic req/s):
    ```promql
    sum(rate(http_requests_total[5m])) or vector(0)
    ```
  - `C` (Math Expression): `$R_A > 5 && $R_B > 0.1`
- **False-Alert Prevention:** Combining `clamp_min(..., 0.001)` (prevents division by zero), `or vector(0)` (prevents `NoData` errors when no 5xx responses have occurred yet), and the minimum-traffic guard `$R_B > 0.1` (>0.1 req/s) prevents false positives during zero or negligible traffic.
- **Controlled Incident Verification:** Sent controlled invalid requests (`POST /api/books` with non-numeric `price`) alongside normal `GET /api/books` traffic. The 5xx rate rose above 5% (8.66%–13.57%) with total traffic >0.7 req/s, transitioning the rule from `Normal` → `Pending` → **`Firing`** after 2 minutes.

Screenshots:
- Alert rules list (`Pending` before 2m threshold): [07-grafana-alert-rule.png](screenshots/07-grafana-alert-rule.png)
- Alert rules list (`Firing`): [07-grafana-alert-firing.png](screenshots/07-grafana-alert-firing.png)
- Alert rule evaluation details: [08-grafana-alert-detail.png](screenshots/08-grafana-alert-detail.png)

---

## Command & Installation Evidence Screenshots

Every installation, build, deployment, verification, and Git command executed is documented in `screenshots/`:

| Screenshot | Description |
|---|---|
| [cmd-01-tools-and-minikube.png](screenshots/cmd-01-tools-and-minikube.png) | Docker, kubectl, Minikube versions, cluster status, addons, and node status |
| [cmd-02-docker-build-and-push.png](screenshots/cmd-02-docker-build-and-push.png) | Multi-stage Docker builds, image sizes, and Docker Hub pushes (`1.0.0`) |
| [cmd-03-k8s-bookstore-deploy.png](screenshots/cmd-03-k8s-bookstore-deploy.png) | `kubectl apply -f k8s/` and all `bookstore` pods, services, PVC, Ingress, HPA, ConfigMap, Secret |
| [cmd-04-bookstore-api-health-metrics.png](screenshots/cmd-04-bookstore-api-health-metrics.png) | Live `GET /api/books`, `POST /api/orders`, `GET /health`, and `GET /metrics` responses |
| [cmd-05-monitoring-stack-deploy.png](screenshots/cmd-05-monitoring-stack-deploy.png) | Prometheus, `kube-state-metrics`, and Grafana deployment in `monitoring` namespace |
| [cmd-06-prometheus-targets-promql.png](screenshots/cmd-06-prometheus-targets-promql.png) | Prometheus targets (`UP`) and CLI verification of all PromQL queries |
| [cmd-07-grafana-api-and-alert.png](screenshots/cmd-07-grafana-api-and-alert.png) | Grafana Prometheus datasource, dashboard UID, and alert rule evaluation status |
| [cmd-08-docker-compose-and-git.png](screenshots/cmd-08-docker-compose-and-git.png) | `docker compose config` validation, Git remote, status, and commit log |


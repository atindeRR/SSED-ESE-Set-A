# Online Bookstore — Kubernetes Deployment & Observability (SSED Set A)

Full-stack Online Bookstore application built with **React (Vite)**, **Node.js/Express**, and **PostgreSQL**, containerized with Docker, deployed on **Kubernetes** (`bookstore` namespace), and monitored using **Prometheus** and **Grafana**.

---

## Docker Hub Images & URLs

- **Forked Repository:** `https://github.com/harshit97212/SSED-ESE-Set-A`
- **Backend Image:** `https://hub.docker.com/r/harshit97212/bookstore-backend` (`harshit97212/bookstore-backend:1.0.0`)
- **Frontend Image:** `https://hub.docker.com/r/harshit97212/bookstore-frontend` (`harshit97212/bookstore-frontend:1.0.0`)
- **Application URL (Port-Forward):** `http://localhost:8888` (NodePort `30080`)
- **Prometheus URL:** `http://localhost:9090` (NodePort `30090`)
- **Grafana URL:** `http://localhost:3001` (NodePort `30030`)

### Verification Screenshots (`screenshots/`)

1. `screenshots/01-dockerhub-images.png` — Docker Hub repositories (`bookstore-backend`, `bookstore-frontend`)
2. `screenshots/02-k8s-pods-svc-pvc.png` — `kubectl get pods,svc,pvc -n bookstore` (`1/1 Running`, `Bound`)
3. `screenshots/03-bookstore-demo-order.jpg` — Online Bookstore UI with demo order confirmation
4. `screenshots/04-backend-metrics.jpg` — Backend `/metrics` Prometheus endpoint
5. `screenshots/05-prometheus-targets.jpg` — Prometheus target `bookstore-backend` in `UP` state
6. `screenshots/06-promql-request-rate.png` — PromQL Query 1 (`http_requests_total` rate)
7. `screenshots/07-promql-status-codes.png` — PromQL Query 2 (requests grouped by `status_code`)
8. `screenshots/08-promql-cpu-usage.png` — PromQL Query 3 (`bookstore` namespace container CPU usage)
9. `screenshots/09-grafana-dashboard.jpg` — Grafana **Online Bookstore Monitoring** dashboard
10. `screenshots/10-grafana-alert-firing.png` — Grafana **High HTTP 5xx Error Rate (> 5%)** alert rule in `Firing` state

---

## Architecture Overview

| Component | Technology | Port | Notes |
|---|---|---|---|
| Frontend | React + Vite + Nginx | `80` (NodePort `30080`) | Multi-stage Docker build; proxies `/api/`, `/health`, and `/metrics` to `backend:3000` |
| Backend | Node.js 20 + Express + `pg` + `prom-client` | `3000` | Exposes `/api/books`, `/api/books/:id`, `/api/orders`, `/health`, `/metrics`, and `/api/simulate-error` |
| Database | PostgreSQL 16 Alpine | `5432` | Persistent storage via `postgres-pvc`, Service DNS `postgres.bookstore.svc.cluster.local` |
| Monitoring | Prometheus + Grafana | `9090` / `3000` | Scrapes backend `/metrics`, visualizes traffic/CPU/pods, alerts on HTTP 5xx > 5% for 2m |

### Repository Structure

```text
.
├── backend/
│   ├── Dockerfile
│   ├── package.json
│   └── src/server.js
├── frontend/
│   ├── Dockerfile
│   ├── index.html
│   ├── nginx.conf
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── main.jsx
│       └── style.css
├── k8s/
│   ├── 00-namespace.yaml
│   ├── 01-configmap.yaml
│   ├── 02-secret.yaml
│   ├── 03-database-pvc.yaml
│   ├── 04-database.yaml
│   ├── 05-backend.yaml
│   ├── 06-frontend.yaml
│   ├── 07-ingress.yaml
│   ├── 08-hpa.yaml
│   └── monitoring/
│       └── prometheus-grafana.yaml
├── prometheus/
│   ├── prometheus.yml
│   └── prometheus.docker.yml
├── grafana/
│   ├── dashboards/
│   │   └── online-bookstore-monitoring.json
│   └── provisioning/
│       ├── alerting/
│       │   └── bookstore-alerts.yaml
│       ├── dashboards/
│       │   └── dashboards.yaml
│       └── datasources/
│           └── prometheus.yaml
├── docker-compose.yml
└── .env.example
```

---

## Q1 — Containerization & Kubernetes Deployment

### 1. Build and Push Docker Images

Build both images locally:

```bash
docker build -t bookstore-backend:1.0.0 ./backend
docker build -t bookstore-frontend:1.0.0 ./frontend
```

To push to Docker Hub (replace `<dockerhub-username>` with your Docker Hub username):

```bash
docker login
docker tag bookstore-backend:1.0.0 <dockerhub-username>/bookstore-backend:1.0.0
docker tag bookstore-frontend:1.0.0 <dockerhub-username>/bookstore-frontend:1.0.0
docker push <dockerhub-username>/bookstore-backend:1.0.0
docker push <dockerhub-username>/bookstore-frontend:1.0.0
```

> If pushing to a registry, update the `image:` field in `k8s/05-backend.yaml` and `k8s/06-frontend.yaml` to `<dockerhub-username>/bookstore-backend:1.0.0` and `<dockerhub-username>/bookstore-frontend:1.0.0`.
> For Minikube or Kind with local images:
> - **Minikube:** `minikube image load bookstore-backend:1.0.0 && minikube image load bookstore-frontend:1.0.0`
> - **Kind:** `kind load docker-image bookstore-backend:1.0.0 bookstore-frontend:1.0.0`

### 2. Local Quick Start (Docker Compose)

You can run the full stack (PostgreSQL, Backend, Frontend, Prometheus, and Grafana) locally using Docker Compose:

```bash
cp .env.example .env
docker compose up -d --build
```

Local URLs:
- **Frontend:** `http://localhost:8080`
- **Backend API:** `http://localhost:3000/api/books`
- **Backend Health:** `http://localhost:3000/health`
- **Backend Metrics:** `http://localhost:3000/metrics`
- **Prometheus:** `http://localhost:9090`
- **Grafana:** `http://localhost:3001` (default login: `admin` / `admin`)

### 3. Deploy to Kubernetes

Apply the manifests in order (or apply the `k8s/` directory):

```bash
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

### 4. Verify Kubernetes Deployment

```bash
kubectl get pods -n bookstore
kubectl get svc -n bookstore
kubectl get pvc -n bookstore
kubectl get ingress -n bookstore
kubectl get hpa -n bookstore
```

Access the application:
- **NodePort:** `http://<NODE_IP>:30080` (or `minikube service frontend -n bookstore --url`)
- **Ingress:** Add `<INGRESS_IP> bookstore.local` to `/etc/hosts` and open `http://bookstore.local`
- **Port-forward fallback:**
  ```bash
  kubectl port-forward -n bookstore svc/frontend 8080:80
  ```
  Then visit `http://localhost:8080`.

Verify API endpoints:

```bash
curl -s http://localhost:8080/health
curl -s http://localhost:8080/api/books
curl -s -X POST http://localhost:8080/api/orders \
  -H "Content-Type: application/json" \
  -d '{"bookIds":[1]}'
```

---

## Q2 — Monitoring, Dashboarding & Alerting

### 1. Backend Metrics Endpoint

The Express backend uses `prom-client` (`client.collectDefaultMetrics()`) and exposes Prometheus metrics at `GET /metrics`, including:
- `http_requests_total{method, route, status_code}`
- `http_request_duration_seconds_bucket{method, route, status_code, le}`
- Node.js process and memory default metrics (`process_cpu_seconds_total`, `process_resident_memory_bytes`, `nodejs_heap_size_used_bytes`, etc.)

### 2. Deploy Prometheus & Grafana in Kubernetes

Option A — Apply the included Kubernetes monitoring manifest:

```bash
kubectl apply -f k8s/monitoring/prometheus-grafana.yaml
kubectl get pods -n monitoring
```

Access via NodePort or `kubectl port-forward`:
- **Prometheus:** `http://<NODE_IP>:30090` or `kubectl port-forward -n monitoring svc/prometheus 9090:9090`
- **Grafana:** `http://<NODE_IP>:30030` or `kubectl port-forward -n monitoring svc/grafana 3001:3000` (`admin` / `admin`)

Verify in Prometheus (**Status → Targets**) that `bookstore-backend` (`backend.bookstore.svc.cluster.local:3000/metrics`) is **UP**.

Option B — Use `prometheus/prometheus.yml` with an existing Prometheus / `kube-prometheus-stack` installation, and import `grafana/dashboards/online-bookstore-monitoring.json` into Grafana.

### 3. Required PromQL Queries & Explanations

1. **HTTP request rate (requests/sec over a 5-minute window):**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   Computes the per-second rate of HTTP requests across all routes, methods, and status codes averaged over 5 minutes, then sums them into a single aggregate throughput number.

2. **HTTP requests grouped by status code:**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   Aggregates total cumulative HTTP requests grouped by `status_code` (`200`, `201`, `400`, `404`, `500`, etc.) to track response distribution.

3. **CPU usage for containers in the `bookstore` namespace:**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   Measures CPU core utilization across all application containers in the `bookstore` namespace (excluding the pause `POD` container and aggregate cgroup entries).

### 4. Grafana Dashboard (`Online Bookstore Monitoring`)

The dashboard JSON is located at [grafana/dashboards/online-bookstore-monitoring.json](grafana/dashboards/online-bookstore-monitoring.json) and includes:
1. **HTTP Request Rate Over Time** (`sum(rate(http_requests_total[5m]))`)
2. **HTTP Requests by Status Code** (`sum by (status_code) (http_requests_total)`)
3. **Backend CPU Usage (Bookstore Namespace)** (`sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))`)
4. **Backend Pod Availability / Readiness** (`sum(kube_pod_status_ready{namespace="bookstore", pod=~"backend-.*", condition="true"})`)
5. **HTTP 5xx Error Rate (%)** (with 5% threshold line)
6. **Backend Node.js Process CPU Usage** (`sum(rate(process_cpu_seconds_total{job=~"bookstore.*"}[5m]))`)

### 5. Alert Rule — High HTTP 5xx Error Rate (> 5% for 2 minutes)

Configured in [grafana/provisioning/alerting/bookstore-alerts.yaml](grafana/provisioning/alerting/bookstore-alerts.yaml):
- **Rule Name:** `High HTTP 5xx Error Rate (> 5%)`
- **Evaluation Interval:** `1m`
- **Pending Period (`for`):** `2m` (must breach for 2 consecutive minutes before firing)
- **Error Rate Expression (`A`):**
  ```promql
  (
    sum(rate(http_requests_total{status_code=~"5.."}[5m]))
    /
    clamp_min(sum(rate(http_requests_total[5m])), 0.001)
  ) * 100
  ```
- **Minimum Traffic Guard (`B` & `E`):**
  `sum(increase(http_requests_total[5m])) >= 5` combined via `$C > 5 && $D >= 5` so that idle periods or a single isolated error on near-zero traffic do not trigger false alerts.

#### Testing the Alert Rule (Controlled 5xx Condition)

Generate baseline traffic and controlled 5xx responses using `/api/simulate-error`:

```bash
# Generate normal 200 traffic + 500 errors (>5% error rate and >=5 total requests)
for i in $(seq 1 10); do
  curl -s -o /dev/null http://localhost:8080/api/books
  curl -s -o /dev/null http://localhost:8080/api/simulate-error
done
```

Keep sending periodic requests to `/api/simulate-error` over 2+ minutes and observe the alert state transition in **Grafana → Alerting → Alert rules** from `Normal` → `Pending` → `Firing`.

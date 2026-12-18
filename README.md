# Online Bookstore — Kubernetes Deployment & Monitoring (SSED-ESE Set A)

Fullstack Online Bookstore application (React + Vite frontend, Node.js/Express backend, PostgreSQL database) containerized with Docker, deployed on Kubernetes (`kind`), and monitored with Prometheus & Grafana.

---

## Architecture

- **Frontend**: React + Vite served by Nginx (`prithvinawadiya/bookstore-frontend:1.0`), proxying `/api/` and `/metrics` to the backend service.
- **Backend**: Node.js/Express REST API (`prithvinawadiya/bookstore-backend:1.0`) with PostgreSQL (`pg`) and Prometheus instrumentation (`prom-client`) at `/metrics`.
- **Database**: PostgreSQL 16 (`postgres:16-alpine`) backed by a 1Gi `PersistentVolumeClaim` (`postgres-pvc`).
- **Monitoring**: Prometheus (`prom/prometheus:latest`), `kube-state-metrics` (`v2.13.0`), Kubernetes cAdvisor metrics, and Grafana (`grafana/grafana:latest`) with auto-provisioned datasource, dashboard, and 5xx alert rule.
- **Autoscaling**: Kubernetes `metrics-server` (`v0.7.2`) + `HorizontalPodAutoscaler` (`backend-hpa`: 1–3 replicas, 70% CPU target).

---

## Docker Images

- **Backend**: `prithvinawadiya/bookstore-backend:1.0` — [Docker Hub](https://hub.docker.com/r/prithvinawadiya/bookstore-backend)
- **Frontend**: `prithvinawadiya/bookstore-frontend:1.0` — [Docker Hub](https://hub.docker.com/r/prithvinawadiya/bookstore-frontend)

```bash
docker build -t prithvinawadiya/bookstore-backend:1.0 ./backend
docker build -t prithvinawadiya/bookstore-frontend:1.0 ./frontend
docker push prithvinawadiya/bookstore-backend:1.0
docker push prithvinawadiya/bookstore-frontend:1.0
```

---

## Local Setup (Docker Compose)

```bash
cp .env.example .env
docker compose up --build -d
```

- Frontend: `http://localhost:8080`
- Backend API: `http://localhost:3000/api/books`

---

## Kubernetes Deployment (`bookstore` & `monitoring` Namespaces)

```bash
# 1. Load images into kind (if using kind)
kind load docker-image bookstore-backend:1.0 bookstore-frontend:1.0 --name taskflow-lab4

# 2. Deploy Online Bookstore (Namespace, ConfigMap, Secret, PVC, Postgres, Backend, Frontend, Ingress, HPA)
kubectl apply -f k8s/00-namespace.yaml -f k8s/01-configmap.yaml -f k8s/02-secret.yaml \
  -f k8s/03-database-pvc.yaml -f k8s/04-database.yaml -f k8s/05-backend.yaml \
  -f k8s/06-frontend.yaml -f k8s/07-ingress.yaml -f k8s/08-hpa.yaml

# 3. Deploy Metrics Server & Monitoring Stack
kubectl apply -f k8s/metrics-server.yaml
kubectl apply -f k8s/monitoring.yaml
```

### Access URLs (via `kubectl port-forward`)

| Service | Command | URL |
|---|---|---|
| Frontend | `kubectl port-forward -n bookstore svc/frontend 8085:80` | `http://localhost:8085` |
| Prometheus | `kubectl port-forward -n monitoring svc/prometheus 9090:9090` | `http://localhost:9090` |
| Grafana | `kubectl port-forward -n monitoring svc/grafana 3000:3000` | `http://localhost:3000` (`admin` / `admin`) |

---

## Monitoring, PromQL & Alerting

### Prometheus Scrape Targets (`prometheus/prometheus.yml`)
- `bookstore-backend` (`backend.bookstore.svc.cluster.local:3000/metrics`)
- `kube-state-metrics` (`kube-state-metrics.monitoring.svc.cluster.local:8080`)
- `kubernetes-cadvisor` (node cAdvisor metrics)

### PromQL Queries
1. **HTTP Request Rate**: `sum(rate(http_requests_total[5m]))`
2. **HTTP Requests by Status Code**: `sum by (status_code) (http_requests_total)`
3. **Backend CPU Usage**: `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))`

### Grafana Dashboard & Alert Rule
- **Dashboard**: `Online Bookstore Monitoring` ([grafana/online-bookstore-dashboard.json](grafana/online-bookstore-dashboard.json)) with 4 panels: HTTP Request Rate Over Time, HTTP Requests Grouped by Status Code, Backend CPU Usage, and Backend Pod Readiness.
- **Alert Rule**: `High HTTP 5xx Error Rate (>5% for 2m)` ([grafana/alerting-rules.yaml](grafana/alerting-rules.yaml)) using `clamp_min(..., 0.001)` to prevent false alerts at zero traffic.

---

## Verification Commands

```bash
kubectl get pods,svc,pvc,hpa -n bookstore
kubectl get pods,svc -n monitoring
kubectl top nodes
kubectl top pods -n bookstore
kubectl describe hpa backend-hpa -n bookstore
```

# Online Bookstore — Kubernetes Deployment & Monitoring (SSED AI316B Set A)

- **Student:** Aryan Singh
- **University Roll Number:** 202401100300071
- **Fork Repository:** https://github.com/Aryansingh-ai/SSED-ESE-Set-A

Production-style containerization, Kubernetes deployment, Prometheus instrumentation, Grafana dashboarding, and 5xx alerting for the **Online Bookstore** full-stack application (`React + Vite`, `Node.js + Express`, `PostgreSQL`).

## Architecture

```
Browser / curl / hey
   │  http://localhost:8000 (kubectl port-forward svc/frontend 8000:80; any free local port, e.g. 8000)
   ▼
[frontend Deployment] (aryan0826/bookstore-frontend:1.0.0, nginx:1.27-alpine, NodePort 30080)
   ├── /          -> React SPA static bundle
   ├── /api/*     -> proxy_pass http://backend:3000/api/
   ├── /health    -> proxy_pass http://backend:3000/health
   └── /metrics   -> proxy_pass http://backend:3000/metrics
          │
          ▼
[backend Deployment] (aryan0826/bookstore-backend:1.0.1, ClusterIP :3000)
   │  DATABASE_URL via ConfigMap + Secret -> postgres:5432
   ▼
[postgres Deployment] (postgres:16-alpine, ClusterIP :5432) ──► PVC (postgres-pvc, 1Gi)

Monitoring (namespace: monitoring)
   ├── Prometheus (kube-prometheus-stack)
   │     ├── scrapes ServiceMonitor bookstore-backend-monitor -> backend:3000/metrics
   │     ├── scrapes kubelet cAdvisor -> container_cpu_usage_seconds_total
   │     └── scrapes kube-state-metrics -> kube_pod_status_ready
   └── Grafana (http://localhost:3002 via port-forward)
         ├── Dashboard: "Online Bookstore Monitoring" (4 panels)
         └── Alert Rule: "Bookstore High 5xx Error Rate" (>5% for 2m)
```

## Container Images

| Component | Image | Docker Hub Registry Link |
|---|---|---|
| Backend API | `aryan0826/bookstore-backend:1.0.1` | https://hub.docker.com/r/aryan0826/bookstore-backend |
| Frontend UI | `aryan0826/bookstore-frontend:1.0.0` | https://hub.docker.com/r/aryan0826/bookstore-frontend |
| Database | `postgres:16-alpine` | https://hub.docker.com/_/postgres |

## Prerequisites

- Docker Engine / Docker Desktop with Compose
- Minikube (`v1.39+`) with Docker driver
- `kubectl` (`v1.37+`) and `helm` (`v3+`)
- `curl`, `jq`, and `hey` (for traffic & API verification)

## Setup & Deployment (In Order)

### 1. Start Minikube Cluster
```bash
minikube start -p bookstore --driver=docker --cpus=3 --memory=5120
kubectl config use-context bookstore
minikube -p bookstore addons enable metrics-server
```

### 2. Build, Smoke-Test, and Push Images
```bash
docker build -t aryan0826/bookstore-backend:1.0.1 ./backend
docker build -t aryan0826/bookstore-frontend:1.0.0 ./frontend

# Optional local compose smoke test
docker compose up -d
curl -sf http://localhost:8080/health
curl -sf http://localhost:8080/api/books
docker compose down -v

# Push to Docker Hub & preload into Minikube
docker push aryan0826/bookstore-backend:1.0.1
docker push aryan0826/bookstore-frontend:1.0.0
minikube -p bookstore image load aryan0826/bookstore-backend:1.0.1
minikube -p bookstore image load aryan0826/bookstore-frontend:1.0.0
minikube -p bookstore image load postgres:16-alpine
```

### 3. Deploy Application to Kubernetes (`bookstore` namespace)
```bash
kubectl apply -f k8s/
kubectl rollout status deploy/postgres -n bookstore
kubectl rollout status deploy/backend -n bookstore
kubectl rollout status deploy/frontend -n bookstore
kubectl get all,pvc -n bookstore
```

### 4. Deploy Prometheus & Grafana (`monitoring` namespace)
```bash
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm repo update
helm upgrade --install monitoring prometheus-community/kube-prometheus-stack \
  -n monitoring --create-namespace \
  -f monitoring/kube-prometheus-stack-values.yaml

kubectl apply -f monitoring/servicemonitor-backend.yaml
kubectl apply -f monitoring/grafana-dashboard-configmap.yaml
```

## Access URLs & Port-Forward Commands

> **Note:** With the Minikube Docker driver on WSL2, NodePort `30080` and Ingress require a tunnel (`minikube service` or `kubectl port-forward`). You can bind the Bookstore frontend to **any free local port, e.g. 8000** (screenshots use port `8000`).

| Service | Port-Forward Command | Local URL | Credentials |
|---|---|---|---|
| **Bookstore Frontend** | `kubectl port-forward -n bookstore svc/frontend 8000:80` *(any free local port, e.g. 8000)* | http://localhost:8000 | — |
| **Bookstore NodePort (alt)** | `minikube -p bookstore service frontend -n bookstore --url` | Printed tunnel URL (`:30080`) | — |
| **Prometheus** | `kubectl port-forward -n monitoring svc/monitoring-kube-prometheus-prometheus 9090:9090` | http://localhost:9090 | — |
| **Grafana** | `kubectl port-forward -n monitoring svc/monitoring-grafana 3002:80` | http://localhost:3002 | `admin` / `bookstore-admin` |

- **Grafana Dashboard:** http://localhost:3002/d/bookstore-monitoring/online-bookstore-monitoring
- **Grafana Alerting:** http://localhost:3002/alerting/list

## Verification Steps

### Q1 Verification (Application & Persistence)
```bash
kubectl get pods,svc,pvc,hpa -n bookstore

# With frontend port-forwarded on any free local port, e.g. 8000
curl -sf http://localhost:8000/health
curl -sf http://localhost:8000/api/books | jq .
curl -sf -X POST http://localhost:8000/api/orders \
  -H "Content-Type: application/json" -d '{"bookIds":[1]}' | jq .

# Persistence test across PostgreSQL pod recreation
kubectl delete pod -n bookstore -l app=postgres
kubectl rollout status deploy/postgres -n bookstore
curl -sf http://localhost:8000/api/books | jq .
```

### Q2 Verification (Metrics, Prometheus, Dashboard, Alert)
```bash
# 1. Verify /metrics endpoint
kubectl port-forward -n bookstore svc/backend 3000:3000 &
curl -sf http://localhost:3000/metrics | grep -E "http_requests_total|process_cpu_seconds_total"

# 2. Verify Prometheus target is UP (with Prometheus on :9090)
curl -sf http://localhost:9090/api/v1/targets \
  | jq '.data.activeTargets[] | select(.labels.namespace=="bookstore") | {scrapePool, health, scrapeUrl}'

# 3. Generate traffic (200, 201, 404)
hey -n 120 -c 10 http://localhost:8000/api/books
hey -n 40 -c 5 -m POST -T "application/json" -d '{"bookIds":[1]}' http://localhost:8000/api/orders
hey -n 10 -c 2 http://localhost:8000/api/nonexistent
```

## PromQL Queries & Explanations

1. **HTTP Request Rate**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   Computes per-second HTTP request throughput over a 5-minute sliding window (`rate()` handles counter resets) and sums across all backend routes, methods, and status codes.

2. **HTTP Requests Grouped by Status Code**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   Aggregates cumulative HTTP request counts grouped by `status_code` (`200`, `201`, `404`, `500`), enabling quick comparison between healthy traffic and error responses.

3. **Bookstore Namespace Container CPU Usage**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   Calculates total CPU core usage per second across all workload containers in the `bookstore` namespace while filtering out pod cgroup rollups (`container=""`) and pause containers (`container="POD"`).

*(Full query outputs and details are in [docs/PROMQL.md](docs/PROMQL.md).)*

## Alert Design (`Bookstore High 5xx Error Rate`)

- **PromQL Expression:**
  ```promql
  (
    sum(rate(http_requests_total{status_code=~"5.."}[5m]))
    /
    clamp_min(sum(rate(http_requests_total[5m])), 0.001)
  ) * 100
  ```
- **Threshold & Pending Period:** Fires when 5xx error percentage exceeds `5%` for `2m` (`for: 2m`), evaluated every `30s`.
- **Minimum-Traffic Guard:** `clamp_min(sum(rate(http_requests_total[5m])), 0.001)` prevents division by zero during zero-traffic periods, and `noDataState: OK` keeps the alert `Normal` when no `5xx` series exist.
- **Controlled 5xx Test & Restore:**
  ```bash
  kubectl scale deploy/postgres --replicas=0 -n bookstore
  hey -z 165s -c 1 -q 1 http://localhost:8000/api/books
  # Observe Normal -> Pending -> Firing in Grafana (http://localhost:3002/alerting/list), then restore:
  kubectl scale deploy/postgres --replicas=1 -n bookstore
  kubectl rollout status deploy/postgres -n bookstore
  ```

## Troubleshooting

- **NodePort `30080` / Ingress unreachable directly:** Minikube's `docker` driver runs inside a bridge network on WSL2. Use `kubectl port-forward -n bookstore svc/frontend 8000:80` (any free local port, e.g. `8000`) or `minikube -p bookstore service frontend -n bookstore --url` (or `minikube -p bookstore tunnel` for `k8s/07-ingress.yaml`).
- **Docker Hub `429 Too Many Requests` inside Minikube:** Preload locally cached base/app images with `minikube -p bookstore image load <image>` (`imagePullPolicy: IfNotPresent` is set on all Deployments).
- **HPA `<unknown>` initially:** `k8s/08-hpa.yaml` requires `metrics-server` (`minikube -p bookstore addons enable metrics-server`) and takes ~60s after pod startup before reporting CPU utilization.

## Deliverable-to-File Mapping

| Deliverable | File Path(s) |
|---|---|
| Backend & Frontend Dockerfiles + Ignore | `backend/Dockerfile`, `backend/.dockerignore`, `frontend/Dockerfile`, `frontend/.dockerignore`, `frontend/nginx.conf` |
| Local Smoke-Test Compose | `docker-compose.yml` |
| Backend App + `/metrics` + PG Pool Resilience | `backend/src/server.js`, `frontend/src/main.jsx`, `frontend/vite.config.js` |
| Kubernetes Manifests (`bookstore`) | `k8s/00-namespace.yaml` .. `k8s/08-hpa.yaml` |
| Prometheus Standalone & Helm + ServiceMonitor | `prometheus/prometheus.yml`, `monitoring/kube-prometheus-stack-values.yaml`, `monitoring/servicemonitor-backend.yaml` |
| PromQL Queries & Explanations | `docs/PROMQL.md`, `docs/evidence/step4-promql.txt` |
| Grafana Dashboard Provisioning & JSON Export | `monitoring/grafana-dashboard-configmap.yaml`, `monitoring/grafana-dashboard.json` |
| Grafana Alert Rule Definition | `monitoring/grafana-alert-rule.json` |
| Project Documentation & Screenshot Evidence (Word + PDF) | `docs/Aryan_singh_project_documentation_Online Bookstore.docx`, `docs/Aryan_singh_project_documentation_Online Bookstore.pdf` |
| Analysis, CLI Evidence Logs & PR Description | `docs/ANALYSIS.md`, `docs/evidence/step*.txt`, `docs/PR_DESCRIPTION.md` |

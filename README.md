# Online Bookstore — Kubernetes Deployment & Monitoring (SSED ESE Set A)

## 1. Project Overview

This project containerizes, deploys, and monitors the **Online Bookstore** full-stack application on Kubernetes (Minikube). Students can browse the book catalogue stored in PostgreSQL and submit demo orders, while Prometheus and Grafana monitor request throughput, HTTP status codes, container CPU usage, backend availability, and HTTP 5xx error rate alerts.

## 2. Technology Stack

- **Frontend:** React 18 + Vite, served via Nginx (`nginx:1.27-alpine`) with reverse proxy (`/api/`, `/health`, `/metrics`) to the backend Kubernetes Service
- **Backend:** Node.js 20 (`node:20-alpine`), Express 4, `pg`, `prom-client`
- **Database:** PostgreSQL 16 (`postgres:16-alpine`) with PersistentVolumeClaim (`1Gi`)
- **Containerization & Orchestration:** Docker, Kubernetes (Minikube `v1.39.0` / Kubernetes `v1.37.0`)
- **Monitoring & Alerting:** Prometheus (`prom/prometheus:v2.55.1`), Grafana (`grafana/grafana:11.3.0`)

## 3. Prerequisites

- Docker Engine / Docker Desktop
- `kubectl`
- Minikube (or any Kubernetes cluster with dynamic PVC provisioning)
- Docker Hub account (for pushing/pulling application images)

## 4. Project Structure

```text
.
├── backend/
│   ├── Dockerfile              # Production Node.js 20 Alpine image
│   ├── .dockerignore
│   ├── package.json
│   └── src/server.js           # Express REST API + /health + /metrics (prom-client)
├── frontend/
│   ├── Dockerfile              # Multi-stage Vite build -> Nginx runtime
│   ├── .dockerignore
│   ├── nginx.conf              # Reverse proxy to http://backend:3000
│   ├── package.json
│   ├── vite.config.js
│   ├── index.html
│   └── src/main.jsx
├── k8s/
│   ├── 00-namespace.yaml       # Namespace: bookstore
│   ├── 01-configmap.yaml       # Non-sensitive DB & app configuration
│   ├── 02-secret.yaml          # PostgreSQL credentials
│   ├── 03-database-pvc.yaml    # 1Gi PersistentVolumeClaim (ReadWriteOnce)
│   ├── 04-database.yaml        # PostgreSQL Deployment & ClusterIP Service
│   ├── 05-backend.yaml         # Backend Deployment (probes, limits) & ClusterIP Service
│   └── 06-frontend.yaml        # Frontend Deployment & NodePort Service (30080)
├── prometheus/
│   ├── prometheus.yml          # Scrape config (bookstore-backend + Minikube cAdvisor)
│   └── prometheus-k8s.yaml     # Monitoring namespace, RBAC, Deployment, NodePort (30090)
├── grafana/
│   ├── grafana-k8s.yaml        # Grafana Deployment, Prometheus datasource, NodePort (30300)
│   └── online-bookstore-dashboard.json  # Exported 4-panel dashboard JSON
├── evidence/                   # Command & API verification outputs
├── docker-compose.yml          # Optional local Compose stack
└── README.md
```

## 5. Docker Build & Push Instructions

```bash
# Build images
docker build -t adityaaadocker11/bookstore-backend:latest ./backend
docker build -t adityaaadocker11/bookstore-frontend:latest ./frontend

# Log in to Docker Hub and push
docker login
docker push adityaaadocker11/bookstore-backend:latest
docker push adityaaadocker11/bookstore-frontend:latest
```

## 6. Docker Image Names

- **Backend:** `adityaaadocker11/bookstore-backend:latest` (`https://hub.docker.com/r/adityaaadocker11/bookstore-backend`)
- **Frontend:** `adityaaadocker11/bookstore-frontend:latest` (`https://hub.docker.com/r/adityaaadocker11/bookstore-frontend`)
- **Database:** `postgres:16-alpine`

## 7. Kubernetes Deployment Instructions

```bash
# 1. Deploy application manifests into the bookstore namespace
kubectl apply -f k8s/00-namespace.yaml
kubectl apply -f k8s/01-configmap.yaml
kubectl apply -f k8s/02-secret.yaml
kubectl apply -f k8s/03-database-pvc.yaml
kubectl apply -f k8s/04-database.yaml
kubectl apply -f k8s/05-backend.yaml
kubectl apply -f k8s/06-frontend.yaml

# 2. Deploy Prometheus & Grafana into the monitoring namespace
kubectl apply -f prometheus/prometheus-k8s.yaml
kubectl apply -f grafana/grafana-k8s.yaml

# 3. Wait for rollouts
kubectl rollout status deployment/postgres -n bookstore
kubectl rollout status deployment/backend -n bookstore
kubectl rollout status deployment/frontend -n bookstore
kubectl rollout status deployment/prometheus -n monitoring
kubectl rollout status deployment/grafana -n monitoring
```

> **Note for Minikube Docker Driver on Windows:** If Minikube encounters Docker Hub anonymous pull rate limits (`429 Too Many Requests`), load the locally pulled/built images into Minikube via `minikube image load <image>`.

## 8. Application URL

- **Kubernetes NodePort:** `http://<minikube-ip>:30080` (or `minikube service frontend -n bookstore --url`)
- **Port-forward (Windows Docker driver):** `kubectl port-forward svc/frontend -n bookstore 8088:80` → `http://127.0.0.1:8088`

## 9. Backend Health & Metrics URLs

- **In-cluster Service DNS:** `http://backend.bookstore.svc.cluster.local:3000/health` and `/metrics`
- **Via Frontend Nginx Proxy:** `http://127.0.0.1:8088/health` and `http://127.0.0.1:8088/metrics`

## 10. Prometheus URL

- **Kubernetes NodePort:** `http://<minikube-ip>:30090` (or `minikube service prometheus -n monitoring --url`)
- **Port-forward:** `kubectl port-forward svc/prometheus -n monitoring 9090:9090` → `http://127.0.0.1:9090`

## 11. Grafana URL

- **Kubernetes NodePort:** `http://<minikube-ip>:30300` (or `minikube service grafana -n monitoring --url`)
- **Port-forward:** `kubectl port-forward svc/grafana -n monitoring 3000:3000` → `http://127.0.0.1:3000`
- **Default Credentials:** `admin` / `admin`

## 12. PromQL Queries and Explanations

1. **HTTP Request Rate**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   Computes the per-second rate of HTTP requests served by the backend over a 5-minute sliding window, summed across all methods, routes, and status codes (excluding `/metrics` scrapes).

2. **HTTP Requests by Status Code**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   Aggregates total cumulative HTTP requests grouped by `status_code` (`200`, `201`, `4xx`, `5xx`) so traffic and error volume can be inspected per status code.

3. **Container CPU Usage (`bookstore` namespace)**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   Calculates total CPU cores consumed by active application containers (`backend`, `frontend`, `postgres`) in the `bookstore` namespace, excluding pod pause/root cgroups. Collected on Minikube via kubelet's `/api/v1/nodes/<node>/proxy/metrics/cadvisor` endpoint.

## 13. Dashboard Details

- **Dashboard Name:** `Online Bookstore Monitoring`
- **Export File:** `grafana/online-bookstore-dashboard.json` (importable directly via Grafana **Dashboards → Import**)
- **Refresh / Time Range:** `10s` refresh, `Last 15 minutes`
- **Panels (4):**
  1. **HTTP Request Rate** *(Time series)* — `sum(rate(http_requests_total[5m]))` (`req/s`)
  2. **HTTP Requests by Status Code** *(Time series)* — `sum by (status_code) (http_requests_total)`
  3. **Backend CPU Usage** *(Time series)* — `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container="backend"}[5m]))` (`cores`)
  4. **Backend Pod Availability** *(Stat)* — `sum(up{job="bookstore-backend"})`. *(Note: `kube-state-metrics` is not installed in the Minikube cluster, so Prometheus's `up` metric for the `bookstore-backend` Kubernetes endpoints job is used to report ready backend pod availability.)*

## 14. Alert Configuration

- **Rule Name:** `BookstoreHighHTTP5xxErrorRate`
- **Folder / Group:** `Bookstore Alerts` / `bookstore-http-alerts`
- **Evaluation Interval / Pending Period:** `30s` evaluation interval, `2m` pending period (`for: 2m`)
- **Threshold:** Greater than `5%`
- **Condition Expression:**
  ```promql
  (
    (
      sum(rate(http_requests_total{status_code=~"5.."}[5m]))
      /
      clamp_min(sum(rate(http_requests_total[5m])), 0.001)
    ) * 100
  ) and (sum(rate(http_requests_total[5m])) > 0.05)
  ```
- **False-Alert & Error Handling:**
  - **Minimum-traffic guard:** `and (sum(rate(http_requests_total[5m])) > 0.05)` suppresses alerts when total traffic is negligible or zero.
  - **No-data handling:** `noDataState: OK` prevents false alerts when no 5xx series exists or traffic is below the minimum threshold.
  - **Error handling:** `execErrState: Error` surfaces datasource/query execution failures cleanly without masking outages.

## 15. Troubleshooting Instructions

- **429 Too Many Requests on image pull in Minikube:** Pull images on the host (`docker pull ...`) and load them with `minikube image load <image>`.
- **Backend CrashLoopBackOff on startup:** Check `kubectl logs deployment/backend -n bookstore` and verify `postgres-pvc` is `Bound` and `bookstore-secret` / `bookstore-config` keys match.
- **Empty `rate()` results in Prometheus:** Wait at least two `15s` scrape intervals after generating traffic before evaluating `rate(...[5m])`.
- **Nginx `host not found in upstream "backend"`:** Ensure the `backend` ClusterIP Service exists in the `bookstore` namespace on port `3000`.

## 16. Verification Commands

```bash
kubectl get pods -n bookstore
kubectl get svc -n bookstore
kubectl get deployments -n bookstore
kubectl get pvc -n bookstore
kubectl get pods,svc -n monitoring

curl -s http://127.0.0.1:8088/health
curl -s http://127.0.0.1:8088/api/books
curl -s -X POST http://127.0.0.1:8088/api/orders -H "Content-Type: application/json" -d '{"bookIds":[1]}'
curl -s http://127.0.0.1:8088/metrics | head -n 30
```

## Assignment Deliverables and Evidence

### Q1 Deliverables Checklist (Docker & Kubernetes)

- [x] Frontend multi-stage Dockerfile: [frontend/Dockerfile](frontend/Dockerfile)
- [x] Backend production Dockerfile: [backend/Dockerfile](backend/Dockerfile)
- [x] Docker Hub Frontend Image: [`adityaaadocker11/bookstore-frontend:latest`](https://hub.docker.com/r/adityaaadocker11/bookstore-frontend)
- [x] Docker Hub Backend Image: [`adityaaadocker11/bookstore-backend:latest`](https://hub.docker.com/r/adityaaadocker11/bookstore-backend)
- [x] Registry links file: [evidence/docker-registry-links.txt](evidence/docker-registry-links.txt)
- [x] Namespace (`bookstore`): [k8s/00-namespace.yaml](k8s/00-namespace.yaml)
- [x] ConfigMap (`bookstore-config`): [k8s/01-configmap.yaml](k8s/01-configmap.yaml)
- [x] Secret (`bookstore-secret`): [k8s/02-secret.yaml](k8s/02-secret.yaml)
- [x] PostgreSQL PVC (`postgres-pvc`): [k8s/03-database-pvc.yaml](k8s/03-database-pvc.yaml)
- [x] PostgreSQL Deployment & Service: [k8s/04-database.yaml](k8s/04-database.yaml)
- [x] Backend Deployment & ClusterIP Service: [k8s/05-backend.yaml](k8s/05-backend.yaml)
- [x] Frontend Deployment & NodePort Service (`30080`): [k8s/06-frontend.yaml](k8s/06-frontend.yaml)
- [x] Application URLs file: [evidence/application-urls.txt](evidence/application-urls.txt)

### Q2 Deliverables Checklist (Prometheus, Grafana & Alerting)

- [x] Backend `/metrics` instrumentation (`prom-client`): [backend/src/server.js](backend/src/server.js)
- [x] Prometheus scrape configuration & Kubernetes manifest: [prometheus/prometheus.yml](prometheus/prometheus.yml), [prometheus/prometheus-k8s.yaml](prometheus/prometheus-k8s.yaml)
- [x] PromQL queries & explanations: [evidence/promql-queries.md](evidence/promql-queries.md)
- [x] Grafana Kubernetes deployment & datasource provisioning: [grafana/grafana-k8s.yaml](grafana/grafana-k8s.yaml)
- [x] Grafana Dashboard JSON (`Online Bookstore Monitoring`): [grafana/online-bookstore-dashboard.json](grafana/online-bookstore-dashboard.json)
- [x] Grafana Alert Rule (`BookstoreHighHTTP5xxErrorRate`): [grafana/alert-rule.json](grafana/alert-rule.json)

### Service URLs & Endpoints

- **Application URL:** `http://<minikube-ip>:30080` (port-forward: `http://127.0.0.1:8088`)
- **Backend Health URL:** `http://127.0.0.1:8088/health` (in-cluster: `http://backend.bookstore.svc.cluster.local:3000/health`)
- **Prometheus URL:** `http://<minikube-ip>:30090` (port-forward: `http://127.0.0.1:9090`)
- **Grafana URL:** `http://<minikube-ip>:30300` (port-forward: `http://127.0.0.1:3000`)

### PromQL Queries

1. `sum(rate(http_requests_total[5m]))`
2. `sum by (status_code) (http_requests_total)`
3. `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))`

### Evidence Directory Structure

```text
evidence/
├── Q1_Docker/
│   ├── Q1_01_Docker_Images.png
│   ├── Q1_02_DockerHub_Frontend.png
│   └── Q1_03_DockerHub_Backend.png
├── Q1_Kubernetes/
│   ├── Q1_04_Kubernetes_Namespace.png
│   ├── Q1_05_Kubernetes_Pods.png
│   ├── Q1_06_Kubernetes_Services.png
│   ├── Q1_07_ConfigMap_Secret.png
│   ├── Q1_08_PostgreSQL_PVC.png
│   └── Q1_09_Ingress_NodePort.png
├── Q1_Application/
│   ├── Q1_10_Application_Homepage.png
│   ├── Q1_11_Book_Catalogue.png
│   ├── Q1_13_Successful_Demo_Order.png
│   └── Q1_14_Order_Persistence.png
├── Q2_Prometheus/
│   ├── Q2_01_Backend_Health.png
│   ├── Q2_02_Backend_Metrics.png
│   ├── Q2_03_Prometheus_Target_UP.png
│   ├── Q2_04_PromQL_HTTP_Request_Rate.png
│   ├── Q2_05_PromQL_Status_Codes.png
│   └── Q2_06_PromQL_Container_CPU.png
├── Q2_Grafana/
│   ├── Q2_07_Grafana_Datasource.png
│   ├── Q2_08_Grafana_Full_Dashboard.png
│   ├── Q2_09_Grafana_Request_Rate_Panel.png
│   ├── Q2_10_Grafana_Status_Codes_Panel.png
│   ├── Q2_11_Grafana_CPU_Panel.png
│   └── Q2_12_Grafana_Pod_Availability_Panel.png
├── Q2_Alerting/
│   ├── Q2_13_Grafana_Alert_Rule.png
│   └── Q2_14_Grafana_Alert_Evaluation.png
├── command-outputs/
│   ├── q1-kubernetes-verification.txt
│   └── q2-metrics-verification.txt
├── application-urls.txt
├── docker-registry-links.txt
├── promql-queries.md
├── deployment-verification.txt
├── api-and-metrics-verification.txt
├── prometheus-and-grafana-verification.txt
└── grafana-alert-firing.json
```

### Steps to Reproduce the Complete Setup

1. Build and push `adityaaadocker11/bookstore-backend:latest` and `adityaaadocker11/bookstore-frontend:latest` (Section 5).
2. Apply `k8s/00-namespace.yaml` through `k8s/06-frontend.yaml` and wait for `postgres`, `backend`, and `frontend` rollouts (Section 7).
3. Apply `prometheus/prometheus-k8s.yaml` and `grafana/grafana-k8s.yaml`.
4. Port-forward `frontend` (`8088:80`), `prometheus` (`9090:9090`), and `grafana` (`3000:3000`).
5. Import `grafana/online-bookstore-dashboard.json` and configure `BookstoreHighHTTP5xxErrorRate` (`grafana/alert-rule.json`).

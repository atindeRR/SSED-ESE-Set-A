# Online Bookstore — Kubernetes Deployment & Monitoring (SET A — ESE SSED AI316B)

## Student & Submission Details

| Field | Details |
|---|---|
| **Name** | Priyanshi |
| **University Roll Number** | 2400291520184 |
| **Course / Paper** | SSED (`AI316B`) — SET A |
| **Forked GitHub Repository** | https://github.com/priyanshii108/SSED-ESE-Set-A |
| **Pull Request URL** | https://github.com/atindeRR/SSED-ESE-Set-A/pull/163 |
| **Docker Hub Backend Image** | [`priyanshi0610/bookstore-backend:1.0.0`](https://hub.docker.com/r/priyanshi0610/bookstore-backend) (`:latest`) |
| **Docker Hub Frontend Image** | [`priyanshi0610/bookstore-frontend:1.0.0`](https://hub.docker.com/r/priyanshi0610/bookstore-frontend) (`:latest`) |

---

## Application & Monitoring URLs

| Service | Access Method | URL / Port |
|---|---|---|
| **Bookstore Frontend (React + Nginx)** | `kubectl port-forward -n bookstore svc/frontend 8088:80` | `http://localhost:8088` |
| **Bookstore Frontend (NodePort)** | `minikube service frontend -n bookstore --url` | NodePort `30080` |
| **Bookstore Ingress** | `k8s/07-ingress.yaml` (Nginx Ingress) | `http://bookstore.local` |
| **Backend API Health** | Proxied through Frontend or `svc/backend:3000` | `http://localhost:8088/health` |
| **Backend Books API** | Proxied through Frontend | `http://localhost:8088/api/books` |
| **Backend Orders API** | Proxied through Frontend | `http://localhost:8088/api/orders` |
| **Backend Metrics** | Proxied through Frontend | `http://localhost:8088/metrics` |
| **Prometheus UI** | `kubectl port-forward -n monitoring svc/prometheus 9090:9090` | `http://localhost:9090` (NodePort `30090`) |
| **Grafana UI** | `kubectl port-forward -n monitoring svc/grafana 3001:3000` | `http://localhost:3001` (NodePort `30300`, login: `admin` / `admin`) |

---

## Architecture Overview

- **Frontend (`frontend/`)**: React + Vite SPA built with a multi-stage Dockerfile (`node:20-alpine` -> `nginx:1.27-alpine`). Nginx serves static assets on port `80` and reverse-proxies `/api/`, `/health`, and `/metrics` to `http://backend:3000`.
- **Backend (`backend/`)**: Node.js/Express REST API (`node:20-alpine`, non-root `node` user) exposing `/api/books`, `/api/orders`, `/health`, and `/metrics` (via `prom-client`). Connects to PostgreSQL via `DATABASE_URL` injected from Kubernetes `ConfigMap` (`DB_HOST=postgres.bookstore.svc.cluster.local`) and `Secret`.
- **Database**: PostgreSQL 16 (`postgres:16-alpine`) backed by a `1Gi` `PersistentVolumeClaim` (`postgres-pvc`).
- **Monitoring (`k8s/monitoring/`, `prometheus/`, `grafana/`)**: Prometheus scrapes both `backend` Pods in the `bookstore` namespace, kubelet cAdvisor metrics, and `kube-state-metrics`. Grafana visualizes these in the **Online Bookstore Monitoring** dashboard and evaluates the **High HTTP 5xx Error Rate** alert rule.

---

## Q1 — Containerization & Kubernetes Deployment

### Part A — Docker Containerization

1. **Dockerfiles**:
   - Backend: [`backend/Dockerfile`](backend/Dockerfile)
   - Frontend (multi-stage): [`frontend/Dockerfile`](frontend/Dockerfile)
2. **Build & Push Commands**:
   ```bash
   docker build -t priyanshi0610/bookstore-backend:1.0.0 -t priyanshi0610/bookstore-backend:latest ./backend
   docker build -t priyanshi0610/bookstore-frontend:1.0.0 -t priyanshi0610/bookstore-frontend:latest ./frontend

   docker push priyanshi0610/bookstore-backend:1.0.0
   docker push priyanshi0610/bookstore-backend:latest
   docker push priyanshi0610/bookstore-frontend:1.0.0
   docker push priyanshi0610/bookstore-frontend:latest
   ```

### Part B — Kubernetes Deployment (`bookstore` Namespace)

Manifests in [`k8s/`](k8s/):
- [`k8s/00-namespace.yaml`](k8s/00-namespace.yaml) — `bookstore` Namespace
- [`k8s/01-configmap.yaml`](k8s/01-configmap.yaml) — `bookstore-config` (`DB_HOST=postgres.bookstore.svc.cluster.local`, `DB_PORT=5432`, `DB_NAME=bookstore`, `PORT=3000`)
- [`k8s/02-secret.yaml`](k8s/02-secret.yaml) — `bookstore-secret` (`DB_USER`, `DB_PASSWORD`, `POSTGRES_USER`, `POSTGRES_PASSWORD`)
- [`k8s/03-database-pvc.yaml`](k8s/03-database-pvc.yaml) — `postgres-pvc` (`1Gi`, `ReadWriteOnce`)
- [`k8s/04-database.yaml`](k8s/04-database.yaml) — `postgres` Deployment + `ClusterIP` Service (`5432`)
- [`k8s/05-backend.yaml`](k8s/05-backend.yaml) — `backend` Deployment (2 replicas, `DATABASE_URL` via ConfigMap/Secret DNS, CPU/memory requests & limits, `/health` liveness & readiness probes) + `ClusterIP` Service (`3000`)
- [`k8s/06-frontend.yaml`](k8s/06-frontend.yaml) — `frontend` Deployment (CPU/memory requests & limits) + `NodePort` Service (`80:30080`)
- [`k8s/07-ingress.yaml`](k8s/07-ingress.yaml) — `bookstore-ingress` (`bookstore.local`)
- [`k8s/08-hpa.yaml`](k8s/08-hpa.yaml) — `backend-hpa` (`autoscaling/v2`, min `2`, max `4`, CPU target `70%`)

### Deploy & Verify Q1

```bash
minikube start --driver=docker --cpus=4 --memory=4096
kubectl apply -f k8s/
kubectl rollout status deployment/postgres -n bookstore
kubectl rollout status deployment/backend -n bookstore
kubectl rollout status deployment/frontend -n bookstore

kubectl get pods,svc,pvc,ingress,hpa -n bookstore
```

Observed cluster output:

```text
NAME                            READY   STATUS    RESTARTS   AGE
pod/backend-dbf85d47c-g6gxc     1/1     Running   0          6m27s
pod/backend-dbf85d47c-grpgm     1/1     Running   0          6m27s
pod/frontend-56d47fc6fc-7dxfj   1/1     Running   0          6m27s
pod/postgres-74cd8c485c-w2s9d   1/1     Running   0          6m27s

NAME               TYPE        CLUSTER-IP       EXTERNAL-IP   PORT(S)        AGE
service/backend    ClusterIP   10.107.144.197   <none>        3000/TCP       6m27s
service/frontend   NodePort    10.110.129.43    <none>        80:30080/TCP   6m27s
service/postgres   ClusterIP   10.111.121.122   <none>        5432/TCP       6m27s

NAME                                 STATUS   VOLUME                                     CAPACITY   ACCESS MODES   STORAGECLASS   AGE
persistentvolumeclaim/postgres-pvc   Bound    pvc-5b5c4052-8aec-4e5b-832c-6dbe4702e218   1Gi        RWO            standard       6m27s
```

Verify catalogue & demo order API:

```bash
kubectl port-forward -n bookstore svc/frontend 8088:80
curl -s http://localhost:8088/health
# {"status":"ok"}

curl -s http://localhost:8088/api/books
# [{"id":1,"title":"The Kubernetes Book","author":"Nigel Poulton","price":"29.99",...},{"id":2,"title":"Designing Data-Intensive Applications","author":"Martin Kleppmann","price":"45.00",...}]

curl -s -X POST http://localhost:8088/api/orders -H "Content-Type: application/json" -d '{"bookIds":[1]}'
# {"message":"Demo order accepted","bookIds":[1],"orderId":"ORD-1797570031861"}
```

---

## Q2 — Monitoring, Dashboarding & Alerting (`monitoring` Namespace)

### Reproduce the Monitoring Stack

```bash
kubectl apply -f k8s/monitoring/
kubectl rollout status deployment/kube-state-metrics -n monitoring
kubectl rollout status deployment/prometheus -n monitoring
kubectl rollout status deployment/grafana -n monitoring

kubectl port-forward -n monitoring svc/prometheus 9090:9090 &
kubectl port-forward -n monitoring svc/grafana 3001:3000 &
```

Monitoring configuration & exports:
- Prometheus scrape configuration: [`prometheus/prometheus.yml`](prometheus/prometheus.yml)
- Monitoring Kubernetes manifests: [`k8s/monitoring/`](k8s/monitoring/)
- Grafana Dashboard JSON export: [`grafana/online-bookstore-dashboard.json`](grafana/online-bookstore-dashboard.json)
- Grafana Alert Rule export: [`grafana/alert-rule-5xx.yaml`](grafana/alert-rule-5xx.yaml)

### Part A — Backend Metrics & PromQL Queries

Backend `/metrics` exposes `prom-client` default process metrics (`process_cpu_seconds_total`, `process_resident_memory_bytes`, `nodejs_*`) and `http_requests_total{method, route, status_code}`.

1. **Query 1 — HTTP request rate**:
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   Computes the aggregate per-second rate of HTTP requests across all `backend` pods over a 5-minute sliding window.

2. **Query 2 — HTTP requests grouped by status code**:
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   Sums cumulative HTTP requests grouped by HTTP response status code (`200`, `201`, `500`, etc.) across all routes and pods.

3. **Query 3 — CPU usage for containers in the `bookstore` namespace**:
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   Calculates total CPU cores per second consumed by application containers in the `bookstore` namespace from cAdvisor, excluding empty cgroup aggregates and Kubernetes pause (`POD`) containers.

### Part B — Grafana Dashboard (`Online Bookstore Monitoring`)

Provisioned automatically via [`grafana/online-bookstore-dashboard.json`](grafana/online-bookstore-dashboard.json) with 4 panels:
1. **HTTP Request Rate Over Time** — `sum(rate(http_requests_total[5m]))`
2. **HTTP Requests Grouped by Status Code** — `sum by (status_code) (http_requests_total)`
3. **Backend & Namespace Container CPU Usage** — `sum by (container) (rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))`
4. **Backend Pod Availability (Ready Pods)** — `sum(kube_pod_status_ready{namespace="bookstore", pod=~"backend-.*", condition="true"})`

### Part C — Grafana Alert Rule (`High HTTP 5xx Error Rate`)

Provisioned via [`grafana/alert-rule-5xx.yaml`](grafana/alert-rule-5xx.yaml):
- **Rule Name**: `High HTTP 5xx Error Rate` (Folder: `Bookstore Alerts`, Group: `bookstore-alerts`)
- **Evaluation Interval**: `1m` | **Pending Period (`for`)**: `2m`
- **Expressions**:
  - **A (5xx Error Rate %)**:
    ```promql
    ((sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100
    ```
  - **B (Minimum Traffic Guard, req/s)**:
    ```promql
    sum(rate(http_requests_total[5m]))
    ```
  - **C (Classic Condition)**: `last() of A > 5` **AND** `last() of B > 0.05`
- **False-Alert Avoidance**:
  1. `or vector(0)` prevents `NoData` when zero `5xx` series exist yet.
  2. `clamp_min(..., 0.001)` prevents division by zero during idle periods.
  3. Minimum-traffic condition `B > 0.05` ensures alerts only fire when meaningful traffic (>3 req/min) is being served.
  4. `noDataState: OK` and `for: 2m` prevent transient spikes from triggering false alerts.
- **Controlled Alert Test**:
  Sending invalid `POST /api/books` payloads alongside normal `GET /api/books` requests causes PostgreSQL numeric cast `500` errors on the backend:
  ```bash
  for i in $(seq 1 90); do
    curl -s http://localhost:8088/api/books >/dev/null
    curl -s http://localhost:8088/api/books >/dev/null
    curl -s -X POST http://localhost:8088/api/books \
      -H "Content-Type: application/json" \
      -d '{"title":"AlertTest","author":"Demo","price":"invalid"}' >/dev/null
    sleep 2
  done
  ```
  Observed transition: `Normal` -> `Pending` (`activeAt: 05:03:10Z`, 17.59% 5xx) -> **`Firing`** (`activeAt: 05:05:10Z`, 21.81% 5xx at 2.42 req/s).

---

## Screenshots & Verification Evidence

| Deliverable | Screenshot |
|---|---|
| Book Catalogue UI | [`screenshots/01-bookstore-catalogue.png`](screenshots/01-bookstore-catalogue.png) |
| Demo Order Confirmation | [`screenshots/02-bookstore-demo-order.png`](screenshots/02-bookstore-demo-order.png) |
| Prometheus Targets (`UP`) | [`screenshots/03-prometheus-targets.png`](screenshots/03-prometheus-targets.png) |
| PromQL Query 1 — Request Rate | [`screenshots/04-promql-query1-request-rate.png`](screenshots/04-promql-query1-request-rate.png) |
| PromQL Query 2 — Status Codes | [`screenshots/05-promql-query2-status-codes.png`](screenshots/05-promql-query2-status-codes.png) |
| PromQL Query 3 — Container CPU | [`screenshots/06-promql-query3-container-cpu.png`](screenshots/06-promql-query3-container-cpu.png) |
| Grafana Dashboard (All 4 Panels) | [`screenshots/07-grafana-dashboard.png`](screenshots/07-grafana-dashboard.png) |
| Grafana Alert Rules (`1 firing`) | [`screenshots/08-grafana-alert-rule.png`](screenshots/08-grafana-alert-rule.png) |
| Grafana Alert Rule Detail (`Firing`) | [`screenshots/09-grafana-alert-rule-detail.png`](screenshots/09-grafana-alert-rule-detail.png) |

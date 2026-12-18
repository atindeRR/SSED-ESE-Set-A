# Online Bookstore — SSED ESE Set A (AI316B)

## Student Details
| Field | Value |
|---|---|
| **Name** | Amarjeet Yadav |
| **University Roll Number** | 202401100300033 |
| **Course / Paper** | AI316B — Software Systems Engineering & Deployment (ESE Set A) |
| **Branch & Section** | CSE-AI, Section A |
| **GitHub Fork** | https://github.com/Amarjeet1112/SSED-ESE-Set-A |
| **Pull Request** | https://github.com/atindeRR/SSED-ESE-Set-A/pull/157 |
| **Upstream Repository** | https://github.com/atindeRR/SSED-ESE-Set-A |
| **Submission Platform** | Moodle |

---

## Architecture & Overview

The Online Bookstore stack runs in Minikube (`v1.37.0`) across two Kubernetes namespaces:

1. **`bookstore` Namespace (Q1)**:
   - **Frontend (`frontend`)**: Multi-stage React/Vite build (`node:20.18.0-alpine`) served by `nginxinc/nginx-unprivileged:1.31.7-alpine` on port `8080`, exposed via `NodePort` (`80:30088`). Uses same-origin reverse proxy rules in [`frontend/nginx.conf`](frontend/nginx.conf) so `/api/`, `/health`, and `/metrics` route to `http://backend:3000` over Kubernetes DNS.
   - **Backend (`backend`)**: Express REST API (`node:20.18.0-alpine`, non-root user) on port `3000`, instrumented with `prom-client` (`/metrics`) and `/health` probes. Connects to PostgreSQL via `DATABASE_URL` constructed from ConfigMap + Secret values using Kubernetes Service DNS (`postgres:5432`).
   - **Database (`postgres`)**: `postgres:16-alpine` ClusterIP Service (`postgres:5432`) backed by a `1Gi` `PersistentVolumeClaim` (`postgres-pvc`, `Bound`). Automatically creates the `books` table and seeds two books (`The Kubernetes Book` and `Designing Data-Intensive Applications`) on startup.

2. **`monitoring` Namespace (Q2)**:
   - **Prometheus (`prom/prometheus:v2.55.1`)**: Exposed on `NodePort` `30090`. Scrapes `backend.bookstore.svc.cluster.local:3000/metrics` and `kubernetes-cadvisor` (`/api/v1/nodes/<node>/proxy/metrics/cadvisor`) using a narrowly scoped `ServiceAccount` (`prometheus`) + `ClusterRole` (`prometheus-cadvisor-reader`).
   - **Grafana (`grafana/grafana:11.3.0`)**: Exposed on `NodePort` `30300`. Provisioned automatically via ConfigMaps with the Prometheus datasource, the **Online Bookstore Monitoring** dashboard ([`grafana/dashboards/online-bookstore-monitoring.json`](grafana/dashboards/online-bookstore-monitoring.json)), and the Grafana-managed alert rule **`BookstoreHighHTTP5xxErrorRate`** ([`grafana/alerting/bookstore-alert-rule.yaml`](grafana/alerting/bookstore-alert-rule.yaml)).

---

## Container Images & Registry Locations

| Component | Base Image(s) (Pinned) | Tag & Registry Location | Size |
|---|---|---|---|
| **Backend** | `node:20.18.0-alpine` (non-root `appuser`) | `localhost:5000/bookstore-backend:1.0.0` | `215 MB` |
| **Frontend** | `node:20.18.0-alpine` (builder) -> `nginxinc/nginx-unprivileged:1.31.7-alpine` | `localhost:5000/bookstore-frontend:1.0.0` | `91.3 MB` |
| **Database** | `postgres:16-alpine` | `docker.io/library/postgres:16-alpine` | Cached |
| **Prometheus** | `prom/prometheus:v2.55.1` | `docker.io/prom/prometheus:v2.55.1` | Cached |
| **Grafana** | `grafana/grafana:11.3.0` | `docker.io/grafana/grafana:11.3.0` | Cached |

### Build, Push & Load Commands
```powershell
docker build -t localhost:5000/bookstore-backend:1.0.0 ./backend
docker build -t localhost:5000/bookstore-frontend:1.0.0 ./frontend
docker push localhost:5000/bookstore-backend:1.0.0
docker push localhost:5000/bookstore-frontend:1.0.0
minikube image load localhost:5000/bookstore-backend:1.0.0
minikube image load localhost:5000/bookstore-frontend:1.0.0
```

---

## Kubernetes Setup & Deployment

> **Security Note:** Real credentials are never committed. [`k8s/02-secret.yaml`](k8s/02-secret.yaml) and [`k8s/monitoring/04-grafana-secret.yaml`](k8s/monitoring/04-grafana-secret.yaml) are safe templates. Generate local Secrets at deploy time:

```powershell
# 1. Create bookstore namespace, ConfigMap, and locally generated Secret
kubectl apply -f k8s/00-namespace.yaml
kubectl apply -f k8s/01-configmap.yaml
$pw = -join ((48..57 + 65..90 + 97..122) | Get-Random -Count 20 | ForEach-Object {[char]$_})
kubectl create secret generic bookstore-secret -n bookstore `
  --from-literal=POSTGRES_USER=bookstore `
  --from-literal=POSTGRES_PASSWORD="$pw" `
  --dry-run=client -o yaml | kubectl apply -f -

# 2. Deploy PostgreSQL PVC, Database, Backend, and Frontend
kubectl apply -f k8s/03-database-pvc.yaml
kubectl apply -f k8s/04-database.yaml
kubectl apply -f k8s/05-backend.yaml
kubectl apply -f k8s/06-frontend.yaml

# 3. Deploy Prometheus, RBAC, and Grafana
kubectl apply -f k8s/monitoring/00-namespace.yaml
kubectl apply -f k8s/monitoring/01-prometheus-rbac.yaml
kubectl apply -f k8s/monitoring/02-prometheus.yaml

$gpw = -join ((48..57 + 65..90 + 97..122) | Get-Random -Count 16 | ForEach-Object {[char]$_})
kubectl create secret generic grafana-secret -n monitoring `
  --from-literal=GF_SECURITY_ADMIN_USER=admin `
  --from-literal=GF_SECURITY_ADMIN_PASSWORD="$gpw" `
  --dry-run=client -o yaml | kubectl apply -f -
kubectl create configmap grafana-dashboard-json -n monitoring `
  --from-file=online-bookstore-monitoring.json=grafana/dashboards/online-bookstore-monitoring.json `
  --dry-run=client -o yaml | kubectl apply -f -
kubectl apply -f k8s/monitoring/03-grafana.yaml
```

*Note on Ingress vs NodePort:* [`k8s/07-ingress.yaml`](k8s/07-ingress.yaml) is included for clusters with an Ingress controller enabled; due to limited Docker Desktop RAM (`2.785 GiB`), the frontend is exposed via `NodePort` (`30088`) and `kubectl port-forward`.

---

## Service & Access URLs

| Service | Kubernetes Service / Port | Local Port-Forward URL |
|---|---|---|
| **Online Bookstore UI** | `bookstore/frontend` (`NodePort 30088`) | `http://127.0.0.1:18080` (`kubectl port-forward -n bookstore svc/frontend 18080:80`) |
| **Backend Health** | `bookstore/backend` (`ClusterIP 3000`) | `http://127.0.0.1:18080/health` |
| **Book Catalogue API** | `bookstore/backend` (`ClusterIP 3000`) | `http://127.0.0.1:18080/api/books` |
| **Demo Orders API** | `bookstore/backend` (`ClusterIP 3000`) | `http://127.0.0.1:18080/api/orders` |
| **Backend Metrics** | `bookstore/backend` (`ClusterIP 3000`) | `http://127.0.0.1:18080/metrics` |
| **Prometheus UI** | `monitoring/prometheus` (`NodePort 30090`) | `http://127.0.0.1:19090` (`kubectl port-forward -n monitoring svc/prometheus 19090:9090`) |
| **Grafana UI** | `monitoring/grafana` (`NodePort 30300`) | `http://127.0.0.1:13000` (`kubectl port-forward -n monitoring svc/grafana 13000:3000`) |

---

## API Verification & Demo Order Evidence

- **Catalogue (`GET /api/books`)** returned `HTTP/1.1 200 OK` with PostgreSQL seed rows (`The Kubernetes Book`, `Designing Data-Intensive Applications`) — see [`evidence/09_Book_Catalogue_API.txt`](evidence/09_Book_Catalogue_API.txt).
- **Demo Order (`POST /api/orders`)** with `{"bookIds":[1]}` returned `HTTP/1.1 201 Created`:
  ```json
  {"message":"Demo order accepted","bookIds":[1],"orderId":"ORD-1797570480338"}
  ```
  See [`evidence/10_Demo_Order_Success.txt`](evidence/10_Demo_Order_Success.txt).

---

## PromQL Queries & Explanations

1. **HTTP Request Rate**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   Computes total per-second HTTP request throughput across all methods, routes, and status codes over a 5-minute rate window. Observed value in [`evidence/13_PromQL_Request_Rate.txt`](evidence/13_PromQL_Request_Rate.txt): `~0.107 req/s`.

2. **HTTP Requests Grouped by Status Code**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   Aggregates cumulative HTTP request counts partitioned by the `status_code` label (`200`, `201`, `500`, etc.) to inspect traffic health vs errors. Observed values in [`evidence/14_PromQL_Status_Codes.txt`](evidence/14_PromQL_Status_Codes.txt).

3. **Backend Namespace Container CPU Usage**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   Sums CPU core usage (seconds/sec) across all application containers in the `bookstore` namespace scraped via Kubernetes API proxy to kubelet cAdvisor (`kubernetes-cadvisor` job). Observed value in [`evidence/15_PromQL_Container_CPU.txt`](evidence/15_PromQL_Container_CPU.txt): `~0.0264 cores`.

---

## Grafana Dashboard & Alerting Reproduction

- **Dashboard**: `Online Bookstore Monitoring` ([`grafana/dashboards/online-bookstore-monitoring.json`](grafana/dashboards/online-bookstore-monitoring.json)) includes 4 panels:
  1. *HTTP Request Rate Over Time* (`sum(rate(http_requests_total[5m]))`)
  2. *HTTP Requests Grouped by Status Code* (`sum by (status_code) (http_requests_total)`)
  3. *Backend Container CPU Usage* (`sum by (pod, container) (rate(container_cpu_usage_seconds_total{namespace="bookstore", container="backend"}[5m]))`)
  4. *Backend Availability Proxy (Scrape Target Up — no kube-state-metrics)* (`up{job="bookstore-backend"}`). *Limitation:* `kube-state-metrics` was not deployed to preserve limited Minikube RAM (`1.758 GiB`), so `up{job="bookstore-backend"}` is used and explicitly labeled as an availability proxy.

- **Alert Rule (`BookstoreHighHTTP5xxErrorRate`)**:
  - Defined in [`grafana/alerting/bookstore-alert-rule.yaml`](grafana/alerting/bookstore-alert-rule.yaml) with `interval: 30s` and `for: 2m`.
  - Expression avoids divide-by-zero (`clamp_min(..., 0.001)`) and idle false alerts (`* on() (sum(rate(http_requests_total[2m])) >= bool 0.05)` requiring >= 0.05 req/s before alerting when 5xx > 5%).
  - **Controlled Test Reproduction**:
    1. Enable test-only endpoint: `kubectl patch configmap bookstore-config -n bookstore --type merge -p '{"data":{"ENABLE_TEST_ERROR":"true"}}' && kubectl rollout restart deploy/backend -n bookstore`
    2. Send periodic requests to `http://127.0.0.1:18080/api/test-error` for ~2.5 minutes so Grafana evaluates `Pending` -> `Firing`.
    3. Disable test endpoint immediately after verification: `kubectl patch configmap bookstore-config -n bookstore --type merge -p '{"data":{"ENABLE_TEST_ERROR":"false"}}' && kubectl rollout restart deploy/backend -n bookstore`.

---

## Marking-Scheme Checklist (100 Marks)

| Question / Component | Marks | Status | Evidence |
|---|---:|---|---|
| **Q1:** Frontend & backend Dockerfiles/builds | 6 | Verified | `backend/Dockerfile`, `frontend/Dockerfile`, `evidence/01_Docker_Build.txt` |
| **Q1:** Image tagging & registry push (`localhost:5000`) | 4 | Verified | `evidence/02_Registry_Push.txt` |
| **Q1:** Namespace, Deployments & Services | 10 | Verified | `k8s/00..06`, `evidence/03..05` |
| **Q1:** ConfigMap & Secret (template only in Git) | 4 | Verified | `k8s/01-configmap.yaml`, `k8s/02-secret.yaml`, `evidence/07_ConfigMap_Secret_Resources.txt` |
| **Q1:** PostgreSQL PVC & persistence | 4 | Verified (`Bound`) | `k8s/03-database-pvc.yaml`, `evidence/06_PostgreSQL_PVC_Bound.txt` |
| **Q1:** NodePort/Ingress & app connectivity | 4 | Verified (`NodePort 30088`) | `evidence/05_Kubernetes_Services.txt`, `evidence/09..10` |
| **Q1:** Resource requests/limits & `/health` probes | 4 | Verified | `k8s/05-backend.yaml`, `k8s/06-frontend.yaml`, `evidence/07_ConfigMap_Secret_Resources.txt` |
| **Q1:** Deployment & API demo evidence | 4 | Verified | `evidence/09_Book_Catalogue_API.txt`, `evidence/10_Demo_Order_Success.txt` |
| **Q1:** Documentation & submission quality | 4 | Verified | `README.md` |
| **Q2:** Backend `/metrics` endpoint & instrumentation | 6 | Verified | `backend/src/server.js`, `evidence/11_Backend_Metrics.txt` |
| **Q2:** Prometheus scrape config & target `UP` | 6 | Verified (`UP`) | `prometheus/prometheus.yml`, `evidence/12_Prometheus_Targets_UP.txt` |
| **Q2:** Three PromQL queries & interpretation | 8 | Verified | `evidence/13..15` |
| **Q2:** Grafana datasource & 4 dashboard panels | 15 | Verified | `grafana/dashboards/online-bookstore-monitoring.json`, `evidence/16_Grafana_Dashboard.txt` |
| **Q2:** Alert rule (`BookstoreHighHTTP5xxErrorRate`) & demo | 10 | Verified | `grafana/alerting/bookstore-alert-rule.yaml`, `evidence/17..18` |
| **Q2:** Documentation & evidence | 5 | Verified | `README.md`, `evidence/` |
| **Note on UI Screenshots** | — | Manual capture pending | Live browser screenshots of UI/Grafana graphs to be captured by student at the provided local URLs (`18080`, `19090`, `13000`); terminal/API evidence captured in `evidence/`. |

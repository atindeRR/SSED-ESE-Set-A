# Online Bookstore — Deployment and Monitoring on Kubernetes (SSED ESE Set A)

| Particular | Details |
|---|---|
| **Student Name** | Prakhar Singh |
| **University Roll Number** | `202401100300172` |
| **Examination** | SSED (AI316B) End Semester Examination — Set A |
| **Project** | Deployment and Monitoring of an Online Bookstore |
| **Maximum Marks** | 100 (Question 1: 50 Marks, Question 2: 50 Marks) |
| **GitHub Fork URL** | https://github.com/prakharrsiingh/SSED-ESE-Set-A |
| **Original Instructor Repo** | https://github.com/atindeRR/SSED-ESE-Set-A |
| **Pull Request URL** | https://github.com/atindeRR/SSED-ESE-Set-A/pull/99 |

---

## 1. Application Overview

The **Online Bookstore** is a three-tier full-stack web application consisting of:
- **Frontend:** React 18 + Vite 5 single-page application built into static assets and served by Nginx 1.27 Alpine. Nginx also acts as a reverse proxy forwarding `/api/`, `/health`, and `/metrics` to the Kubernetes `backend` ClusterIP Service (`http://backend:3000`), keeping all browser API traffic same-origin.
- **Backend:** Node.js 20 + Express 4 REST API listening on port `3000`, exposing `/health`, `/api/books`, `/api/orders`, and `/metrics` (instrumented with `prom-client`).
- **Database:** PostgreSQL 16 Alpine backed by a Kubernetes `PersistentVolumeClaim` (`postgres-pvc`, `1Gi`). On startup, `initDb()` creates the `books` table if missing and seeds initial starter books (*The Kubernetes Book* and *Designing Data-Intensive Applications*).

---

## 2. Architecture Diagram

```text
                    +-------------------------------------------+
                    |  Client Browser / curl / Load Generator   |
                    +---------------------+---------------------+
                                          |
           http://127.0.0.1:18080 (port-forward) or Minikube Ingress (:80)
                                          |
                    +---------------------v---------------------+
                    |      bookstore namespace (Minikube)       |
                    |                                           |
                    |  +-------------------------------------+  |
                    |  | Ingress: bookstore-ingress (nginx)  |  |
                    |  +---------+-----------------+---------+  |
                    |            | /               | /api,/health,/metrics
                    |            v                 v            |
                    |  +---------------+   +-----------------+  |
                    |  | Svc: frontend |   |  Svc: backend   |  |
                    |  | NodePort:30088|   | ClusterIP :3000 |  |
                    |  +-------+-------+   +--------+--------+  |
                    |          |                    ^           |
                    |          v                    |           |
                    |  +---------------+            |           |
                    |  | Pod: frontend |---/api/----+           |
                    |  | (Nginx :80)   |                        |
                    |  +---------------+   +-----------------+  |
                    |                      |  Pod: backend   |  |
                    |                      | (Node.js :3000) |  |
                    |                      +--------+--------+  |
                    |                               |           |
                    |                               v           |
                    |                      +-----------------+  |
                    |                      |  Svc: postgres  |  |
                    |                      | ClusterIP :5432 |  |
                    |                      +--------+--------+  |
                    |                               |           |
                    |                      +--------v--------+  |
                    |                      |  Pod: postgres  |  |
                    |                      |  PVC: 1Gi RWO   |  |
                    |                      +-----------------+  |
                    +-------------------------------------------+

                    +-------------------------------------------+
                    |        monitoring namespace (Minikube)    |
                    |                                           |
                    |  +---------------+   +-----------------+  |
                    |  |  Prometheus   |-->| bookstore-      |  |
                    |  | NodePort:30090|   | backend (:3000) |  |
                    |  |               |-->| kube-state-     |  |
                    |  |               |   | metrics (:8080) |  |
                    |  |               |-->| kubelet cAdvisor|  |
                    |  +-------^-------+   +-----------------+  |
                    |          |                                |
                    |  +-------+-------+                        |
                    |  |    Grafana    |  Dashboard + Alerting  |
                    |  | NodePort:30030|  (>5% 5xx for 2m)      |
                    |  +---------------+                        |
                    +-------------------------------------------+
```

---

## 3. Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React `18.3.1`, Vite `5.4.11`, Nginx `1.27-alpine` |
| Backend | Node.js `20-alpine`, Express `4.21.2`, `pg` `8.13.1`, `prom-client` `15.1.3` |
| Database | PostgreSQL `16-alpine` with `ReadWriteOnce` PVC (`1Gi`) |
| Containerization | Docker Desktop (Linux Engine), multi-stage builds |
| Orchestration | Minikube `v1.39.0` (Kubernetes `v1.37.0`, dedicated profile `bookstore-ese`), `nginx` Ingress |
| Monitoring & Alerting | Prometheus `v2.55.1`, `kube-state-metrics` `v2.13.0`, kubelet cAdvisor, Grafana `11.3.0` |

---

## 4. Prerequisites

- Docker Desktop (Linux engine) authenticated to Docker Hub (`prakharsiinghh`)
- `kubectl`, `minikube`, `git`, `curl`
- Dedicated Minikube profile (`bookstore-ese`) to keep existing clusters/containers isolated:
  ```powershell
  minikube start -p bookstore-ese --driver=docker --cpus=4 --memory=3584mb
  minikube addons enable ingress -p bookstore-ese
  ```

---

## 5. Repository Fork and Clone Instructions

```powershell
# 1. Fork https://github.com/atindeRR/SSED-ESE-Set-A into prakharrsiingh on GitHub
# 2. Clone your fork (not the instructor's original repository)
git clone https://github.com/prakharrsiingh/SSED-ESE-Set-A.git
cd SSED-ESE-Set-A

# 3. Configure upstream pointing to the original instructor repository
git remote add upstream https://github.com/atindeRR/SSED-ESE-Set-A.git
git remote -v
```

---

## 6. Docker Build, Tag, and Registry Push (Q1 Part A)

### Image Names and Registry Links
- **Frontend Image:** `prakharsiinghh/bookstore-frontend:v1` — https://hub.docker.com/r/prakharsiinghh/bookstore-frontend
- **Backend Image:** `prakharsiinghh/bookstore-backend:v1` — https://hub.docker.com/r/prakharsiinghh/bookstore-backend

### Build and Push Commands
```powershell
docker build -t prakharsiinghh/bookstore-backend:v1 ./backend
docker build -t prakharsiinghh/bookstore-frontend:v1 ./frontend
docker push prakharsiinghh/bookstore-backend:v1
docker push prakharsiinghh/bookstore-frontend:v1
```
*(Or run `.\scripts\build-and-push.ps1`.)*

---

## 7. Kubernetes Deployment (Q1 Part B)

### Deployment Commands
```powershell
minikube image load -p bookstore-ese prakharsiinghh/bookstore-backend:v1
minikube image load -p bookstore-ese prakharsiinghh/bookstore-frontend:v1
kubectl apply -f k8s/00-namespace.yaml
kubectl apply -f k8s/01-configmap.yaml
kubectl apply -f k8s/02-secret.yaml
kubectl apply -f k8s/03-postgres-pvc.yaml
kubectl apply -f k8s/04-postgres-deployment.yaml
kubectl apply -f k8s/05-postgres-service.yaml
kubectl apply -f k8s/06-backend-deployment.yaml
kubectl apply -f k8s/07-backend-service.yaml
kubectl apply -f k8s/08-frontend-deployment.yaml
kubectl apply -f k8s/09-frontend-service.yaml
kubectl apply -f k8s/10-ingress.yaml
```
*(Or run `.\scripts\deploy.ps1` to deploy both Q1 and Q2.)*

### Namespace and Resource Details
- **Application Namespace (`bookstore`):**
  - `ConfigMap/bookstore-config`: stores non-sensitive values (`DB_HOST=postgres`, `DB_PORT=5432`, `POSTGRES_DB=bookstore`, `PORT=3000`, `ENABLE_DEMO_ERROR_ENDPOINT=false`).
  - `Secret/bookstore-secret`: stores demonstration credentials (`POSTGRES_USER`, `POSTGRES_PASSWORD`, `DATABASE_URL`). **Security Note:** These are non-production demo credentials for academic grading only. In production, replace them via `kubectl create secret generic bookstore-secret --from-literal=...` or an external secret manager without committing plaintext values.
  - `PersistentVolumeClaim/postgres-pvc`: `1Gi` `ReadWriteOnce` dynamically bound (`standard` StorageClass), mounted at `/var/lib/postgresql/data` with `PGDATA=/var/lib/postgresql/data/pgdata`.
  - `Deployment/postgres` & `Service/postgres` (`ClusterIP:5432`): DNS name `postgres.bookstore.svc.cluster.local` (or `postgres` inside `bookstore`).
  - `Deployment/backend` & `Service/backend` (`ClusterIP:3000`): exposes `/health`, `/api/books`, `/api/orders`, and `/metrics`.
  - `Deployment/frontend` & `Service/frontend` (`NodePort:30088`): serves the React bundle and proxies `/api/`, `/health`, and `/metrics` to `http://backend:3000`.
  - `Ingress/bookstore-ingress` (`ingressClassName: nginx`): routes `/api`, `/health`, `/metrics` to `backend:3000` and `/` to `frontend:80`.

### Resource Requests, Limits, and Probes
| Workload | CPU Request / Limit | Memory Request / Limit | Readiness & Liveness Probes |
|---|---|---|---|
| `postgres` | `100m` / `500m` | `128Mi` / `512Mi` | `pg_isready -U $POSTGRES_USER -d $POSTGRES_DB` |
| `backend` | `100m` / `300m` | `128Mi` / `256Mi` | HTTP `GET /health` on port `3000` |
| `frontend` | `50m` / `200m` | `64Mi` / `128Mi` | HTTP `GET /` on port `80` |

---

## 8. Access URLs (Local Minikube / Port-Forward vs Public)

> **Note on URL Scope:** All service URLs below run locally inside the `bookstore-ese` Minikube cluster and require `kubectl port-forward` or `minikube tunnel`; they are **not** publicly exposed on the internet. Public links are limited to the GitHub fork and Docker Hub image repositories.

| Component | Local Access Command | Local URL |
|---|---|---|
| **Online Bookstore Frontend** | `kubectl port-forward -n bookstore svc/frontend 18080:80` | http://127.0.0.1:18080 |
| **Ingress Gateway (optional)** | `kubectl port-forward -n ingress-nginx svc/ingress-nginx-controller 18081:80` | http://127.0.0.1:18081 |
| **Backend `/health`** | `kubectl port-forward -n bookstore svc/backend 13000:3000` | http://127.0.0.1:13000/health |
| **Backend `/metrics`** | *(same port-forward)* | http://127.0.0.1:13000/metrics |
| **Prometheus UI** | `kubectl port-forward -n monitoring svc/prometheus 19090:9090` | http://127.0.0.1:19090 |
| **Grafana UI** | `kubectl port-forward -n monitoring svc/grafana 13030:3000` | http://127.0.0.1:13030 |

*(Grafana demo login configured in [05-grafana.yaml](monitoring/prometheus-k8s/05-grafana.yaml): `admin` / `admin-demo`.)*

---

## 9. Verification Steps (Book Catalogue & Demo Order)

```powershell
# 1. Verify backend health
curl.exe -s http://127.0.0.1:13000/health

# 2. Retrieve book catalogue via frontend reverse proxy
curl.exe -s http://127.0.0.1:18080/api/books

# 3. Submit a demo order
Invoke-RestMethod -Method Post -Uri "http://127.0.0.1:18080/api/orders" `
  -ContentType "application/json" -Body '{"bookIds":[1]}'
```
In the browser at `http://127.0.0.1:18080`, click **View details** to inspect book metadata and **Place demo order** to confirm an `ORD-...` order banner.

---

## 10. Prometheus Monitoring & Mandatory PromQL Queries (Q2 Part A)

Prometheus runs in the isolated `monitoring` namespace (`monitoring/prometheus-k8s/`) with RBAC (`ClusterRole/bookstore-prometheus`), Kubernetes endpoint discovery for `bookstore/backend:3000`, `kube-state-metrics` (`:8080`), and kubelet cAdvisor (`/api/v1/nodes/<node>/proxy/metrics/cadvisor`).

1. **Query 1 — HTTP Request Rate**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   - Measures the total per-second HTTP request rate across the backend over a 5-minute window (units: `req/s`).
2. **Query 2 — HTTP Requests Grouped by Status Code**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   - Measures cumulative HTTP responses partitioned by `status_code` (`200`, `201`, `404`, `500`) (units: requests).
3. **Query 3 — CPU Usage for Containers in `bookstore` Namespace**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   - Measures total CPU core usage across all application containers in `bookstore`, excluding pause (`POD`) containers (units: CPU cores).

---

## 11. Grafana Dashboard & Alerting (Q2 Part B & C)

### Dashboard: `Online Bookstore Monitoring`
Provisioned automatically from `monitoring/grafana-dashboard.json` with four panels:
1. **HTTP Request Rate** (Time series, `reqps`)
2. **HTTP Requests by Status Code** (Bar/Time series grouped by `status_code`)
3. **Backend CPU Usage** (Time series, `container="backend"` in cores)
4. **Backend Pod Availability / Readiness** (Stat panel using `kube_pod_status_ready` from `kube-state-metrics`)

### Alert Rule: `Online Bookstore - High HTTP 5xx Error Rate`
Provisioned from `monitoring/grafana-alert-rule.yaml`:
- **Condition:** Error rate `> 5%` continuously for `2m` (evaluation interval `30s`, `noDataState: OK`, `execErrState: Error`).
- **Expression (with zero-5xx fallback and minimum-traffic guard `> 0.05 req/s`):**
  ```promql
  (
    (sum(rate(http_requests_total{namespace="bookstore", service="backend", status_code=~"5.."}[2m])) or vector(0))
    /
    clamp_min(sum(rate(http_requests_total{namespace="bookstore", service="backend"}[2m])), 0.001)
  ) * 100
  *
  (sum(rate(http_requests_total{namespace="bookstore", service="backend"}[2m])) > bool 0.05)
  ```
- **Controlled Firing & Recovery Test:**
  1. Temporarily enable the isolated demo endpoint (`ENABLE_DEMO_ERROR_ENDPOINT=true` via `kubectl set env deployment/backend -n bookstore ENABLE_DEMO_ERROR_ENDPOINT=true`).
  2. Send mixed `200` (`/api/books`) and `500` (`/api/simulate-error`) traffic for ~3 minutes -> alert transitions `Normal` -> `Pending` -> `Firing`.
  3. Restore `kubectl replace -f k8s/06-backend-deployment.yaml` (`ENABLE_DEMO_ERROR_ENDPOINT=false`) and send `200` traffic -> `/api/simulate-error` returns `404` and the alert recovers back to `Normal`.

---

## 12. Verification Screenshots

| Screenshot | Description |
|---|---|
| ![GitHub Fork](screenshots/01-repository-fork.png) | Forked repository `prakharrsiingh/SSED-ESE-Set-A` |
| ![Docker Hub Repositories](screenshots/05-dockerhub-repositories.png) | Docker Hub showing `bookstore-frontend` and `bookstore-backend` |
| ![Bookstore Frontend](screenshots/10-bookstore-frontend.png) | Online Bookstore React UI loaded from Kubernetes |
| ![Book Catalogue Details](screenshots/11-book-catalogue.png) | Book catalogue with Book Details card expanded |
| ![Demo Order Success](screenshots/12-demo-order-success.png) | Successful demo order confirmation banner (`ORD-...`) |
| ![Backend Health](screenshots/13-backend-health.png) | Backend `/health` endpoint JSON response |
| ![Backend Metrics](screenshots/14-backend-metrics.png) | Backend `/metrics` exposing `http_requests_total` and process metrics |
| ![Prometheus Targets](screenshots/15-prometheus-target-up.png) | Prometheus Targets page with all jobs `UP` |
| ![PromQL Request Rate](screenshots/16-promql-request-rate.png) | PromQL Query 1: `sum(rate(http_requests_total[5m]))` |
| ![PromQL Status Codes](screenshots/17-promql-status-codes.png) | PromQL Query 2: `sum by (status_code) (http_requests_total)` |
| ![PromQL Container CPU](screenshots/18-promql-container-cpu.png) | PromQL Query 3: `container_cpu_usage_seconds_total` in `bookstore` |
| ![Grafana Dashboard](screenshots/19-grafana-dashboard.png) | Grafana `Online Bookstore Monitoring` 4-panel dashboard |
| ![Grafana Alert Config](screenshots/20-grafana-alert-configuration.png) | Alert rule configuration and Normal evaluation status |
| ![Grafana Alert Firing](screenshots/21-grafana-alert-evaluation.png) | Alert rule in Firing state during controlled 5xx test |
| ![Grafana Alert Recovery](screenshots/21b-grafana-alert-recovery.png) | Alert rule recovered back to Normal state |
| ![GitHub Pull Request](screenshots/22-github-pull-request.png) | Pull Request #99 submitted to atindeRR/SSED-ESE-Set-A |

*(Command-line verification logs for Docker builds, pushes, `kubectl` resources, PVC binding, Ingress routing, and alert transitions are preserved in `evidence/`.)*

---

## 13. Troubleshooting & Known Limitations

- **PowerShell `curl.exe` JSON quoting:** In Windows PowerShell, single-quoted JSON like `'{"bookIds":[1]}'` strips inner quotes when passed to `curl.exe`, causing a 500 JSON parse error. Use `Invoke-RestMethod` or escaped `"{\"bookIds\":[1]}"`.
- **Port-forward after Deployment rollout:** `kubectl port-forward svc/backend` binds to a specific backend Pod; restart port-forwarding after rolling updates.
- **Known Limitations:**
  - All Kubernetes workloads run on a single-node Minikube (`bookstore-ese`) cluster and use `kubectl port-forward` / NodePort (`30088`, `30090`, `30030`) rather than a public cloud LoadBalancer or TLS domain.
  - External email/Slack notification channels are not configured for Grafana alerting (not required by the exam specification).
  - Default host ports `80`, `3030`, `8080`, `8088`, `9090`, and `30080` were already occupied by pre-existing Docker/MSE containers, so non-conflicting local port-forwards (`18080`, `13000`, `19090`, `13030`) are used.

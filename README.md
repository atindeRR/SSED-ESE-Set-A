# Online Bookstore — Kubernetes Deployment, Monitoring, Dashboarding, and Alerting

**Course:** Software System Engineering and DevOps (SSED / AI316B)  
**Examination:** End-Semester Practical Examination — Set A  
**Application:** Online Bookstore (React/Vite + Node.js/Express + PostgreSQL + Prometheus + Grafana)

---

## 1. Project Overview

This project containerizes and deploys the **Online Bookstore** full-stack application onto Kubernetes (`bookstore` namespace) and instruments it with end-to-end observability (`monitoring` namespace) using Prometheus, `kube-state-metrics`, cAdvisor, and Grafana.

### Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite 5, Nginx 1.27 Alpine (reverse proxy + static serving) |
| Backend | Node.js 20 Alpine, Express 4, `pg`, `prom-client` |
| Database | PostgreSQL 16 Alpine (`PersistentVolumeClaim` backed by `standard` StorageClass) |
| Orchestration | Kubernetes (`kind` cluster `ssed-lab`, v1.37.0) |
| Monitoring | Prometheus `v2.55.1`, Kubelet cAdvisor, `kube-state-metrics` `v2.13.0` |
| Visualization & Alerting | Grafana `11.3.0` with provisioned datasource, dashboard, and alert rules |

---

## 2. Architecture

### Application & Monitoring Data Flow

```mermaid
flowchart LR
    B["Browser / Client"] -->|"HTTP :8088 (port-forward) / NodePort :30088"| FE["Frontend Pods (Nginx + React)"]
    FE -->|"Static UI /"| FE
    FE -->|"Proxy /api/, /health, /metrics -> backend:3000"| BE["Backend Pods (Express + prom-client, 2 replicas)"]
    BE -->|"TCP :5432 (db.bookstore.svc.cluster.local)"| DB["PostgreSQL Pod (postgres:16-alpine)"]
    DB -->|"RWO Volume /var/lib/postgresql/data"| PVC["PVC postgres-pvc (1Gi)"]
    BE -->|"/metrics (15s K8s Pod SD)"| PROM["Prometheus (monitoring ns)"]
    CAD["Kubelet cAdvisor (/metrics/cadvisor)"] -->|"15s Node SD"| PROM
    KSM["kube-state-metrics (:8080)"] -->|"15s scrape"| PROM
    PROM -->|"http://prometheus.monitoring.svc.cluster.local:9090"| GRAF["Grafana (monitoring ns)"]
```

- **Same-origin API routing:** `frontend/src/main.jsx` uses relative `/api/books` and `/api/orders` URLs (`VITE_API_URL=""`), and `frontend/nginx.conf` reverse-proxies `/api/`, `/health`, and `/metrics` to `http://backend:3000` inside Kubernetes—preventing browsers from ever calling `localhost:3000` or internal cluster DNS names directly.
- **Service DNS:** Backend resolves PostgreSQL via `db.bookstore.svc.cluster.local:5432` from `bookstore-config` (`ConfigMap`) and `bookstore-secret` (`Secret`).

---

## 3. Docker Setup

### Dockerfiles

- [`backend/Dockerfile`](backend/Dockerfile): Multi-stage `node:20-alpine` build installing production dependencies (`npm install --omit=dev`), running as non-root user `node`, listening on `0.0.0.0:3000`, and reading `PORT` and `DATABASE_URL` from environment variables.
- [`frontend/Dockerfile`](frontend/Dockerfile): Multi-stage build using `node:20-alpine` to compile Vite assets with `VITE_API_URL=""` and `nginx:1.27-alpine` runtime serving `/usr/share/nginx/html` with [`frontend/nginx.conf`](frontend/nginx.conf) on port `80`.

### Images & Registry

| Service | Image Name & Tag | Registry URL |
|---|---|---|
| Backend | `nehaydv06/bookstore-backend:1.0.0` | `https://hub.docker.com/r/nehaydv06/bookstore-backend` |
| Frontend | `nehaydv06/bookstore-frontend:1.0.0` | `https://hub.docker.com/r/nehaydv06/bookstore-frontend` |

### Build, Push & Cluster Load Commands

```bash
docker build -t nehaydv06/bookstore-backend:1.0.0 ./backend
docker build -t nehaydv06/bookstore-frontend:1.0.0 ./frontend

docker push nehaydv06/bookstore-backend:1.0.0
docker push nehaydv06/bookstore-frontend:1.0.0

# Load into local Kind cluster
kind load docker-image nehaydv06/bookstore-backend:1.0.0 --name ssed-lab
kind load docker-image nehaydv06/bookstore-frontend:1.0.0 --name ssed-lab
```

---

## 4. Kubernetes Deployment

All Q1 manifests live under [`k8s/`](k8s/):

| File | Resource(s) | Key Configuration |
|---|---|---|
| `k8s/00-namespace.yaml` | `Namespace/bookstore` | Isolates all bookstore resources |
| `k8s/01-configmap.yaml` | `ConfigMap/bookstore-config` | `DB_HOST=db.bookstore.svc.cluster.local`, `DB_PORT=5432`, `POSTGRES_DB=bookstore`, `PORT=3000` |
| `k8s/02-secret.yaml` | `Secret/bookstore-secret` | Development-only `POSTGRES_USER` and `POSTGRES_PASSWORD` |
| `k8s/03-database-pvc.yaml` | `PersistentVolumeClaim/postgres-pvc` | `1Gi`, `ReadWriteOnce`, `storageClassName: standard` (`Bound`) |
| `k8s/04-database.yaml` | `Deployment/db`, `Service/db` | `postgres:16-alpine`, PVC mount, `pg_isready` probes, `ClusterIP :5432` |
| `k8s/05-backend.yaml` | `Deployment/backend`, `Service/backend` | 2 replicas, requests `100m/128Mi`, limits `300m/256Mi`, `/health` probes, `ClusterIP :3000` |
| `k8s/06-frontend.yaml` | `Deployment/frontend`, `Service/frontend` | 2 replicas, requests `50m/64Mi`, limits `200m/128Mi`, `/nginx-health` probes, `ClusterIP :80` |
| `k8s/07-ingress.yaml` | `Service/frontend-nodeport` | `NodePort :30088` fallback (no Ingress Controller installed in `ssed-lab`) |
| `k8s/08-hpa.yaml` | `HorizontalPodAutoscaler/backend-hpa` | Scales `backend` `2..5` replicas at `70%` CPU utilization (note: `metrics-server` is not installed in `ssed-lab`, so HPA reports `<unknown>/70%`) |

### Apply Commands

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

---

## 5. Application URLs (Tested Live)

Port-forwards used on Windows host (avoiding port `8080` occupied by local Oracle XML DB and ports `3030`/`9090` used by other containers):

```bash
kubectl port-forward -n bookstore svc/frontend 8088:80 --address 127.0.0.1
kubectl port-forward -n monitoring svc/prometheus 9091:9090 --address 127.0.0.1
kubectl port-forward -n monitoring svc/grafana 3001:3000 --address 127.0.0.1
```

| Endpoint / UI | Tested URL |
|---|---|
| Frontend Application (Campus Bookstore) | `http://localhost:8088` |
| Backend Health Endpoint (via Nginx proxy) | `http://localhost:8088/health` |
| Book Catalogue Endpoint | `http://localhost:8088/api/books` |
| Demo Order Endpoint (`POST`) | `http://localhost:8088/api/orders` |
| Backend Metrics Endpoint | `http://localhost:8088/metrics` |
| Prometheus UI | `http://localhost:9091` |
| Grafana UI (`admin` / `admin`) | `http://localhost:3001` |
| Grafana Dashboard | `http://localhost:3001/d/online-bookstore-monitoring/online-bookstore-monitoring` |

---

## 6. Monitoring, Dashboarding & Alerting

- **Instrumentation (`backend/src/server.js`):** Uses `prom-client` (`collectDefaultMetrics()` + `http_requests_total` counter with `method`, `route`, and `status_code` labels, normalizing unmatched 404 routes to `/404`).
- **Prometheus (`prometheus/prometheus.yml`):** Scrapes `bookstore` namespace backend Pods via Kubernetes `pod` service discovery (`prometheus.io/scrape: "true"`), Kubelet `/metrics/cadvisor` via Kubernetes `node` service discovery, and `kube-state-metrics` every `15s`.
- **PromQL Queries:**
  1. HTTP Request Rate: `sum(rate(http_requests_total[5m]))`
  2. Requests by Status Code: `sum by (status_code) (http_requests_total)`
  3. Namespace Container CPU Usage: `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))`
- **Grafana Provisioning (`grafana/`):**
  - Datasource: [`grafana/provisioning/datasources/prometheus.yml`](grafana/provisioning/datasources/prometheus.yml) (`http://prometheus.monitoring.svc.cluster.local:9090`)
  - Dashboard Export: [`grafana/online-bookstore-dashboard.json`](grafana/online-bookstore-dashboard.json) (**Online Bookstore Monitoring** with 4 panels: *HTTP Request Rate*, *HTTP Requests by Status Code*, *Backend CPU Usage*, and *Backend Pod Availability*)
  - Alert Rule: [`grafana/provisioning/alerting/high-5xx-alert.yml`](grafana/provisioning/alerting/high-5xx-alert.yml) (`OnlineBookstoreHighHTTP5xxRate`: triggers when 5xx error rate > 5% AND traffic > 0.01 req/s for `for: 2m`, evaluated every `30s`, `severity: critical`)

---

## 7. Verification

Run the automated validation script:

```bash
bash scripts/verify.sh
```

Verified outputs are recorded in [`submission/reports/verification-report.txt`](submission/reports/verification-report.txt) and screenshots in [`submission/screenshots/`](submission/screenshots/):

- All 5 pods in `bookstore` (`db`, 2x `backend`, 2x `frontend`) and 3 pods in `monitoring` (`prometheus`, `kube-state-metrics`, `grafana`) `1/1 Running`.
- `postgres-pvc` `Bound` (`standard`), verified data survives `kubectl delete pod -n bookstore -l app=db`.
- `GET /health` -> `200 {"status":"ok"}`.
- `GET /api/books` -> `200` returning PostgreSQL rows.
- `POST /api/orders` with `{"bookIds":[1]}` -> `201 {"message":"Demo order accepted","bookIds":[1],"orderId":"ORD-..."}`.
- Browser test confirmed Campus Bookstore UI loads catalogue and renders order confirmation banner.
- Controlled HTTP 500 traffic (`36.81%` 5xx rate) verified `OnlineBookstoreHighHTTP5xxRate` transition: `Normal` -> `Pending` (`04:43:50Z`) -> `Firing` (`04:45:50Z`) -> `Normal` (`04:48:50Z`) after healthy traffic recovery.

---

## 8. Troubleshooting

1. **Hardcoded `http://localhost:3000` in Frontend:** Updated `frontend/src/main.jsx` to default `API_BASE` to `""` (relative `/api/...`) and built with `VITE_API_URL=""` so Nginx proxies requests cleanly inside Kubernetes.
2. **Kind `ctr` Multi-Arch Import / Docker Hub 429 inside Kind:** When Kind node hit Docker Hub `429 Too Many Requests` pulling `prom/prometheus:v2.55.1`, saving the single-architecture image (`docker save --platform linux/amd64`) and importing via `ctr -n k8s.io images import` loaded it cleanly into the cluster.
3. **Local Port 8080 Conflict on Windows:** Port `8080` was occupied by local Oracle XML DB; `kubectl port-forward` uses `8088` for Frontend, `9091` for Prometheus, and `3001` for Grafana.
4. **HPA Metrics (`<unknown>/70%`):** `metrics-server` is not installed in `ssed-lab`; CPU metrics are collected by Prometheus via Kubelet cAdvisor while HPA remains configured for clusters with `metrics-server`.

---

## 9. GitHub Submission

- **Upstream Repository:** `https://github.com/atindeRR/SSED-ESE-Set-A`
- **Fork Repository:** `https://github.com/neha060705/SSED-ESE-Set-A`
- **Branch:** `exam/set-a-complete`
- **Pull Request URL:** `https://github.com/atindeRR/SSED-ESE-Set-A/pull/30`

---

## 10. Student Information

- **Student Name:** [ENTER NAME]
- **University Roll Number:** [ENTER ROLL NUMBER]

# Online Bookstore — Containerization, Kubernetes Deployment & Monitoring (SSED – AI316B ESE Set A)

Complete Q1 and Q2 practical implementation for **Software Systems Design and Engineering (SSED – AI316B)**.

| Field | Details |
|---|---|
| **Student Name** | Priyesh Kumar |
| **University Roll No.** | 202401100300186 |
| **Branch & Section** | CSE-AI — Section C |
| **Forked Repository** | https://github.com/Priyesh288/SSED-ESE-Set-A |
| **Docker Hub Namespace** | `priyeshthinks` |

---

## 1. Project Overview

The **Online Bookstore** is a full-stack web application where users browse books from a PostgreSQL catalogue and place demo orders. This project implements:

- **Q1 (50 Marks):** Multi-stage frontend & optimized backend Dockerfiles, Docker Hub image tagging/push, and portable Kubernetes deployment in the `bookstore` namespace (ConfigMap, Secret, PVC, Deployments, ClusterIP & NodePort Services, Ingress, HPA, health probes, and resource requests/limits).
- **Q2 (50 Marks):** Prometheus application & cluster monitoring (`/metrics`, `ServiceMonitor`, cAdvisor & `kube-state-metrics`), three verified PromQL queries, a 4-panel **Online Bookstore Monitoring** Grafana dashboard (exported JSON), and a **BookstoreHighHTTP5xxErrorRate** Grafana alert rule verified via a controlled 5xx fault test.

---

## 2. Architecture

```text
  Browser / User
        │  (http://localhost:18081 via port-forward or NodePort)
        ▼
┌─────────────────────────────── Kubernetes Cluster (Namespace: bookstore) ───────────────────────────────┐
│                                                                                                         │
│   ┌──────────────────────────┐    /api/* proxy    ┌──────────────────────────┐     Service DNS          │
│   │  Frontend (Nginx+React)  │ ─────────────────► │  Backend (Node/Express)  │ ──────────────────────►  │
│   │  Service: frontend       │  http://backend:3000│  Service: backend:3000   │ postgres.bookstore.svc.  │
│   │  Type: NodePort (80)     │                    │  /health  /metrics       │ cluster.local:5432       │
│   └──────────────────────────┘                    └────────────▲─────────────┘                          │
│                                                                │ scrapes /metrics (15s)                 │
│                                                                │                                        │
│   ┌────────────────────────────────────────────────────────────┴────────────────────────────────────┐   │
│   │  PostgreSQL 16 (Deployment: postgres, Service: postgres:5432, PVC: postgres-pvc 1Gi RWO)        │   │
│   └─────────────────────────────────────────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────────────────────────────────────┘
                                                                 │
                                                                 ▼
┌────────────────────────────── Monitoring Stack (Namespace: monitoring) ─────────────────────────────────┐
│  Prometheus (kube-prometheus-stack + ServiceMonitor + cAdvisor + kube-state-metrics)                    │
│       │                                                                                                 │
│       ▼  Datasource (uid: prometheus)                                                                   │
│  Grafana ──► Dashboard: "Online Bookstore Monitoring" (4 panels)                                        │
│          ──► Alert Rule: "BookstoreHighHTTP5xxErrorRate" (> 5% 5xx for 2m, min-traffic guard)           │
└─────────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Technology Stack

- **Frontend:** React `18.3.1`, Vite `5.4.11`, Nginx `1.27-alpine`
- **Backend:** Node.js `20-alpine`, Express `4.21.2`, `pg` `8.13.1`, `prom-client` `15.1.3`
- **Database:** PostgreSQL `16-alpine` with PersistentVolumeClaim (`1Gi`, `ReadWriteOnce`)
- **Containerization:** Docker & Docker Compose
- **Orchestration:** Kubernetes (`kind` / `minikube` compatible standard YAML manifests)
- **Monitoring & Alerting:** Prometheus (`kube-prometheus-stack` + `ServiceMonitor`), `kube-state-metrics`, cAdvisor, Grafana `13.4.0`

---

## 4. Repository Structure

```text
SSED-ESE-Set-A/
├── backend/
│   ├── Dockerfile
│   ├── .dockerignore
│   ├── package.json
│   └── src/server.js
├── frontend/
│   ├── Dockerfile
│   ├── .dockerignore
│   ├── nginx.conf
│   ├── package.json
│   ├── vite.config.js
│   └── src/main.jsx
├── k8s/
│   ├── 00-namespace.yaml
│   ├── 01-configmap.yaml
│   ├── 02-secret.yaml
│   ├── 03-database-pvc.yaml
│   ├── 04-database.yaml
│   ├── 05-backend.yaml
│   ├── 06-frontend.yaml
│   ├── 07-ingress.yaml
│   └── 08-hpa.yaml
├── prometheus/
│   ├── prometheus.yml
│   └── servicemonitor-backend.yaml
├── grafana/
│   ├── dashboards/
│   │   └── online-bookstore-monitoring.json
│   └── alerts/
│       └── bookstore-5xx-alert.json
├── screenshots/
│   └── README.md
├── docker-compose.yml
├── .env.example
└── README.md
```

---

## 5. Prerequisites (Windows 11 PowerShell)

- Git (`2.55+`)
- Node.js (`v20+` / `v24+`) & npm
- Docker Desktop (Engine running)
- `kubectl` CLI
- Local Kubernetes cluster: **Kind** (`kind-ssed-lab`) or **Minikube**
- Helm (`v3+`) for deploying `kube-prometheus-stack`

---

## 6. Installation & Local Compose Verification

Clone your fork and switch to the completion branch:

```powershell
git clone https://github.com/Priyesh288/SSED-ESE-Set-A.git
cd SSED-ESE-Set-A
git checkout ese-set-a-completion
```

Create `.env` from `.env.example` (never commit `.env`):

```powershell
Copy-Item .env.example .env
docker compose up -d --build
```

Verify locally:
- Frontend (Nginx proxy): `http://localhost:8080`
- Backend Health: `http://localhost:3000/health`
- Books API: `http://localhost:8080/api/books`
- Metrics: `http://localhost:3000/metrics`

Stop local compose when moving to Kubernetes:

```powershell
docker compose down -v
```

---

## 7. Q1 — Docker Build, Tag & Push Commands

### Build & Tag Images

```powershell
docker build -t priyeshthinks/bookstore-backend:v1 -t priyeshthinks/bookstore-backend:latest ./backend
docker build -t priyeshthinks/bookstore-frontend:v1 -t priyeshthinks/bookstore-frontend:latest ./frontend
docker images "priyeshthinks/*"
```

### Push to Docker Hub

```powershell
docker login -u priyeshthinks
docker push priyeshthinks/bookstore-backend:v1
docker push priyeshthinks/bookstore-backend:latest
docker push priyeshthinks/bookstore-frontend:v1
docker push priyeshthinks/bookstore-frontend:latest
```

*(If running on Kind offline/before pushing, load images into the cluster node:)*

```powershell
kind load docker-image priyeshthinks/bookstore-backend:v1 priyeshthinks/bookstore-frontend:v1 --name ssed-lab
```

---

## 8. Q1 — Kubernetes Deployment

Apply all manifests inside `k8s/`:

```powershell
kubectl apply -f k8s/
kubectl rollout status deployment/postgres -n bookstore --timeout=120s
kubectl rollout status deployment/backend -n bookstore --timeout=120s
kubectl rollout status deployment/frontend -n bookstore --timeout=120s
```

Verify resources:

```powershell
kubectl get pods,svc,pvc,cm,secret,ingress,hpa -n bookstore -o wide
```

Key design highlights:
- **Namespace:** `bookstore` (`k8s/00-namespace.yaml`)
- **ConfigMap (`bookstore-config`):** `PORT=3000`, `POSTGRES_DB=bookstore`, `DB_HOST=postgres.bookstore.svc.cluster.local`, `DB_PORT=5432`
- **Secret (`bookstore-secret`):** `POSTGRES_USER`, `POSTGRES_PASSWORD`, `DATABASE_URL` (update credentials before any production deployment)
- **Persistence:** `postgres-pvc` (`1Gi`, `ReadWriteOnce`, default StorageClass) mounted at `/var/lib/postgresql/data` with `PGDATA=/var/lib/postgresql/data/pgdata`
- **Probes & Limits:** Backend uses `/health` for both `readinessProbe` and `livenessProbe`, plus CPU/memory `requests` and `limits` on all workloads
- **Service DNS:** Backend connects to PostgreSQL via `postgres.bookstore.svc.cluster.local:5432`; Frontend Nginx proxies `/api/` to `http://backend:3000/api/`

---

## 9. Q2 — Prometheus Monitoring Setup

### Install Prometheus + Grafana Stack (`monitoring` namespace)

```powershell
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm repo update

helm upgrade --install monitoring prometheus-community/kube-prometheus-stack `
  --namespace monitoring --create-namespace `
  --set prometheus.prometheusSpec.serviceMonitorSelectorNilUsesHelmValues=false `
  --set prometheus.prometheusSpec.scrapeInterval=15s `
  --set prometheus.prometheusSpec.evaluationInterval=15s `
  --set alertmanager.enabled=false `
  --set kubeControllerManager.enabled=false `
  --set kubeScheduler.enabled=false `
  --set kubeEtcd.enabled=false `
  --set kubeProxy.enabled=false `
  --set nodeExporter.enabled=false `
  --wait --timeout 8m
```

### Enable Bookstore Backend Scraping

```powershell
kubectl apply -f prometheus/servicemonitor-backend.yaml
```

*(For standalone Prometheus deployments, an equivalent scrape configuration is also provided in `prometheus/prometheus.yml`.)*

### Required PromQL Queries (Verified)

1. **HTTP Request Rate:**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   Computes total per-second HTTP request rate across all backend endpoints over a 5-minute window.

2. **HTTP Requests by Status Code:**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   Aggregates cumulative HTTP requests grouped by `status_code` (`200`, `201`, `400`, `500`, etc.), matching the `status_code` label defined in `backend/src/server.js`.

3. **Backend / Namespace Container CPU Usage:**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   Computes CPU core consumption across application containers in the `bookstore` namespace from kubelet/cAdvisor metrics (excluding pause containers).

---

## 10. Q2 — Grafana Dashboard & Alerting

### Dashboard: `Online Bookstore Monitoring`

- **Datasource:** `Prometheus` (`http://monitoring-kube-prometheus-prometheus.monitoring:9090/`, default `uid: prometheus`)
- **Exported JSON:** `grafana/dashboards/online-bookstore-monitoring.json`
- **Panels Included:**
  1. **HTTP Request Rate** (`sum(rate(http_requests_total[5m]))`)
  2. **HTTP Requests by Status Code** (`sum by (status_code) (http_requests_total)`)
  3. **Backend CPU Usage** (`sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))`)
  4. **Backend Pod Availability/Readiness** (`sum(kube_pod_status_ready{namespace="bookstore", pod=~"backend-.*", condition="true"})`)

### Alert Rule: `BookstoreHighHTTP5xxErrorRate`

- **Exported JSON:** `grafana/alerts/bookstore-5xx-alert.json`
- **Condition (> 5% 5xx error rate):**
  ```promql
  (
    (sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0))
    /
    clamp_min(sum(rate(http_requests_total[5m])), 0.05)
  ) * 100
  and
  (sum(rate(http_requests_total[5m])) > 0.05)
  ```
- **Evaluation Interval:** `30s`
- **For Duration:** `2m` (2 consecutive minutes)
- **False-Alert Prevention:** Combines `clamp_min(..., 0.05)` with an explicit minimum-traffic guard `and (sum(rate(http_requests_total[5m])) > 0.05)` and `noDataState: OK` so idle or near-zero traffic never triggers false alerts.

### Controlled 5xx Alert Test

```powershell
# 1. Simulate database outage so /api/books returns HTTP 500
kubectl scale deployment/postgres -n bookstore --replicas=0
kubectl wait --for=delete pod -l app=postgres -n bookstore --timeout=60s

# 2. Generate controlled 500 traffic via frontend port-forward (port 18081)
1..25 | ForEach-Object { curl.exe -s http://localhost:18081/api/books | Out-Null }

# 3. Wait ~2 minutes -> verify alert transitions Normal -> Pending -> Alerting (Firing) in Grafana
# 4. Restore database and verify persistence
kubectl scale deployment/postgres -n bookstore --replicas=1
kubectl rollout status deployment/postgres -n bookstore --timeout=90s
curl.exe -s http://localhost:18081/api/books
```

---

## 11. Application & Monitoring Access URLs

Run each `port-forward` in a separate PowerShell terminal:

| Component | Port-Forward Command | Access URL |
|---|---|---|
| **Bookstore Frontend** | `kubectl port-forward -n bookstore svc/frontend 18081:80` | `http://localhost:18081` |
| **Bookstore Backend API** | `kubectl port-forward -n bookstore svc/backend 13000:3000` | `http://localhost:13000/health` |
| **Prometheus UI** | `kubectl port-forward -n monitoring svc/monitoring-kube-prometheus-prometheus 19090:9090` | `http://localhost:19090` |
| **Grafana UI** | `kubectl port-forward -n monitoring svc/monitoring-grafana 13001:80` | `http://localhost:13001` |

Get Grafana `admin` password:

```powershell
[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String((kubectl get secret -n monitoring monitoring-grafana -o jsonpath="{.data.admin-password}")))
```

---

## 12. Verification & Screenshots Checklist

1. **Q1 App & Cluster Check:**
   - `kubectl get pods,svc,pvc -n bookstore` shows `postgres`, `backend`, `frontend` pods `1/1 Running` and `postgres-pvc` `Bound`.
   - `http://localhost:18081` loads the book catalogue and clicking **Place demo order** returns `"Demo order accepted"`.
2. **Q2 Monitoring Check:**
   - Prometheus `Status -> Targets` shows `serviceMonitor/monitoring/bookstore-backend/0` as `UP`.
   - All 3 PromQL queries return live data.
   - Grafana dashboard **Online Bookstore Monitoring** shows all 4 panels populated.
   - Alert rule `BookstoreHighHTTP5xxErrorRate` fires after 2 minutes of > 5% 5xx traffic and recovers once Postgres is scaled back to `1`.
3. See [`screenshots/README.md`](./screenshots/README.md) for the complete list of screenshots to attach.

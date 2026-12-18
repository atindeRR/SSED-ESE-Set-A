# Online Bookstore — Kubernetes Deployment, Monitoring, Dashboarding & Alerting

> **Examination:** SSED (AI316B) — End Semester Examination (ESE) Set A  
> **Total Marks:** 100 (Q1: 50 Marks, Q2: 50 Marks)  
> **Student:** Achin Sahu (`achin55`)

---

## 1. Project Architecture

The Online Bookstore is a three-tier containerized web application deployed on Kubernetes (`bookstore` namespace) and monitored via Prometheus, kube-state-metrics, cAdvisor, and Grafana (`monitoring` namespace):

```text
  User / Browser
        │
        ▼ (NodePort 30080 / port-forward 8081:80)
┌──────────────────────┐      /api/*, /health, /metrics      ┌──────────────────────┐
│  bookstore-frontend  │ ──────────────────────────────────► │  bookstore-backend   │
│  (React + Nginx:80)  │                                     │  (Node/Express:3000) │
└──────────────────────┘                                     └──────────┬───────────┘
                                                                        │ SQL (5432)
                                                                        ▼
                                                             ┌──────────────────────┐
                                                             │  postgres-service    │
                                                             │  (PostgreSQL 16 +    │
                                                             │   1Gi PVC)           │
                                                             └──────────────────────┘

  Prometheus (monitoring:9090) ──scrapes──► backend-service:3000/metrics
                               ──scrapes──► kube-state-metrics:8080/metrics
                               ──scrapes──► Kubernetes Node cAdvisor (/metrics/cadvisor)
        ▲
        │ PromQL
  Grafana (monitoring:3000) ──► "Online Bookstore Monitoring" Dashboard & Alert Rule
```

---

## 2. Technology Stack

- **Frontend:** React 18, Vite 5, Nginx 1.27 (Alpine)
- **Backend:** Node.js 20 (Alpine), Express 4, `pg`, `prom-client`
- **Database:** PostgreSQL 16 (Alpine) with PersistentVolumeClaim (`1Gi`)
- **Orchestration:** Kubernetes (`bookstore` & `monitoring` namespaces)
- **Monitoring & Alerting:** Prometheus v2.55.1, kube-state-metrics v2.13.0, cAdvisor, Grafana 11.3.0

---

## 3. Repository Structure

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
│   ├── index.html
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
│       ├── 00-namespace.yaml
│       ├── 01-prometheus-rbac.yaml
│       ├── 02-prometheus.yaml
│       ├── 03-kube-state-metrics.yaml
│       └── 04-grafana.yaml
├── prometheus/
│   ├── prometheus.yml
│   ├── alert-rules.yml
│   ├── grafana-dashboard.json
│   └── grafana/
│       ├── datasource.yml
│       ├── dashboard-provider.yml
│       └── alerting.yml
├── evidence/
│   └── EVIDENCE_CHECKLIST.md
├── docker-compose.yml
├── .env.example
└── README.md
```

---

## 4. Prerequisites

- Docker Desktop (with Kubernetes enabled) or Minikube / Kind
- `kubectl` CLI
- Docker Hub account (`achin55`)
- PowerShell 5.1+ (Windows)

---

## 5. Q1 — Docker Build & Docker Hub Push

### Image Names
- **Frontend:** `achin55/bookstore-frontend:latest`
- **Backend:** `achin55/bookstore-backend:latest`

### Build Images (from repository root)
```powershell
docker build -t achin55/bookstore-frontend:latest -f frontend/Dockerfile frontend
docker build -t achin55/bookstore-backend:latest -f backend/Dockerfile backend
```

### Push & Verify on Docker Hub
```powershell
docker login
docker push achin55/bookstore-frontend:latest
docker push achin55/bookstore-backend:latest

# Verify availability
docker pull achin55/bookstore-frontend:latest
docker pull achin55/bookstore-backend:latest
```

### Local Testing with Docker Compose
```powershell
docker compose up --build -d
# Frontend: http://localhost:8085 | Backend: http://localhost:3005/health
docker compose down
```

---

## 6. Q1 — Kubernetes Deployment

### Cluster Startup (Minikube or Docker Desktop)
If using Minikube:
```powershell
minikube start --driver=docker
```
If using Docker Desktop Kubernetes:
```powershell
kubectl config use-context docker-desktop
kubectl get nodes
```

### PostgreSQL Configuration & Secret Creation
Non-sensitive settings (`DB_HOST=postgres-service.bookstore.svc.cluster.local`, `DB_PORT=5432`, `DB_NAME=bookstore`, `PORT=3000`) are stored in `k8s/01-configmap.yaml`.

> **Security Note:** `k8s/02-secret.yaml` contains **example placeholder values only** (`change-me-local-demo`). Never commit real production credentials. To generate the Secret locally via CLI:
```powershell
kubectl create secret generic bookstore-secret -n bookstore `
  --from-literal=DB_USER=bookstore `
  --from-literal=DB_PASSWORD=<your-password>
```

### Deploy Application Manifests
```powershell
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

### Verify Kubernetes Resources
```powershell
kubectl get namespaces
kubectl get all -n bookstore
kubectl get pvc -n bookstore
kubectl logs -n bookstore deployment/backend
```

---

## 7. Application Access & API Verification

### Access URLs
- **NodePort:** `http://localhost:30080` (or `minikube service frontend-service -n bookstore --url`)
- **Port-Forward (Fallback / Docker Desktop kind node):**
```powershell
kubectl port-forward svc/frontend-service -n bookstore 8081:80
```
Then open `http://127.0.0.1:8081`.

### Backend API Endpoints
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/health` | Health & PostgreSQL connectivity check |
| `GET` | `/api/books` | List all books in catalogue |
| `POST` | `/api/books` | Add a new book (`title`, `author`, `price`) |
| `GET` | `/api/orders` | List stored demo orders |
| `POST` | `/api/orders` | Submit a demo order (`{ "bookIds": [1] }`) |
| `GET` | `/metrics` | Prometheus metrics endpoint |

### Health & Demo Order Testing
```powershell
# Health check
Invoke-RestMethod http://127.0.0.1:8081/health

# Fetch book catalogue
Invoke-RestMethod http://127.0.0.1:8081/api/books

# Submit demo order (persisted to PostgreSQL)
Invoke-RestMethod -Method Post -Uri http://127.0.0.1:8081/api/orders `
  -ContentType "application/json" -Body '{"bookIds":[1]}'

# Verify order persistence
Invoke-RestMethod http://127.0.0.1:8081/api/orders
```

---

## 8. Q2 — Prometheus Monitoring Setup

### Deploy Prometheus, kube-state-metrics & Grafana
```powershell
kubectl apply -f k8s/monitoring/00-namespace.yaml

kubectl create configmap prometheus-config -n monitoring `
  --from-file=prometheus/prometheus.yml `
  --from-file=prometheus/alert-rules.yml --dry-run=client -o yaml | kubectl apply -f -

kubectl create configmap grafana-datasource -n monitoring `
  --from-file=prometheus/grafana/datasource.yml --dry-run=client -o yaml | kubectl apply -f -

kubectl create configmap grafana-dashboard-provider -n monitoring `
  --from-file=prometheus/grafana/dashboard-provider.yml --dry-run=client -o yaml | kubectl apply -f -

kubectl create configmap grafana-alerting -n monitoring `
  --from-file=prometheus/grafana/alerting.yml --dry-run=client -o yaml | kubectl apply -f -

kubectl create configmap grafana-dashboards -n monitoring `
  --from-file=prometheus/grafana-dashboard.json --dry-run=client -o yaml | kubectl apply -f -

kubectl apply -f k8s/monitoring/01-prometheus-rbac.yaml
kubectl apply -f k8s/monitoring/02-prometheus.yaml
kubectl apply -f k8s/monitoring/03-kube-state-metrics.yaml
kubectl apply -f k8s/monitoring/04-grafana.yaml
```

### Target Verification
Access Prometheus UI via `http://localhost:30090` (NodePort) or:
```powershell
kubectl port-forward svc/prometheus-service -n monitoring 9091:9090
```
Open **Status → Targets** (`http://127.0.0.1:9091/targets`) and verify `bookstore-backend`, `kube-state-metrics`, `kubernetes-cadvisor`, and `prometheus` are all `UP`.

---

## 9. Q2 — PromQL Queries & Interpretation

### Query 1 — HTTP Request Rate
```promql
sum(rate(http_requests_total[5m]))
```
- **`rate(...[5m])`**: Calculates the per-second average rate of increase of the `http_requests_total` counter over a 5-minute sliding window, handling counter resets automatically.
- **`sum(...)`**: Aggregates across all `method`, `route`, and `status_code` label combinations to give total HTTP requests per second handled by the backend.

### Query 2 — HTTP Requests Grouped by Status Code
```promql
sum by (status_code) (http_requests_total)
```
- **`sum by (status_code)`**: Groups the cumulative `http_requests_total` counter by HTTP response status code (`200`, `201`, `404`, `500`, etc.).
- Enables immediate visibility into **2xx** successful responses, **4xx** client errors, and **5xx** server errors.

### Query 3 — CPU Usage in `bookstore` Namespace
```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```
- **`container_cpu_usage_seconds_total`**: Cumulative CPU time (in seconds) consumed by each container, exposed by cAdvisor.
- **`rate(...[5m])`**: Converts cumulative CPU seconds into CPU cores consumed per second over a 5-minute window.
- **`namespace="bookstore", container!="", container!="POD"`**: Filters to the `bookstore` namespace and excludes cgroup root and pause (`POD`) containers so only real application containers are summed.

---

## 10. Q2 — Grafana Dashboard & Alerting

### Access Grafana
- **NodePort:** `http://localhost:30300`
- **Port-Forward:**
```powershell
kubectl port-forward svc/grafana-service -n monitoring 3001:3000
```
- **Demo Login Credentials:** Username `admin` / Password `admin` (change in production).

### Dashboard: `Online Bookstore Monitoring`
Provisioned automatically from `prometheus/grafana-dashboard.json`:
1. **HTTP Request Rate** (Time series, `req/s`): `sum(rate(http_requests_total[5m]))`
2. **HTTP Requests by Status Code** (Bar chart): `sum by (status_code) (http_requests_total)`
3. **Backend CPU Usage** (Time series, `cores`): `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container="backend"}[5m]))`
4. **Backend Pod Readiness** (Stat): `sum(kube_pod_status_ready{namespace="bookstore", pod=~"backend-.*", condition="true"})`

### Alert Rule: `Online Bookstore - High HTTP 5xx Error Rate`
Provisioned from `prometheus/grafana/alerting.yml` (and mirrored in `prometheus/alert-rules.yml`):
- **Condition:**
  ```promql
  (sum(rate(http_requests_total{status_code=~"5.."}[5m])) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100 > 5
  ```
  combined with a **minimum-traffic condition**:
  ```promql
  sum(rate(http_requests_total[5m])) > 0.05
  ```
  to prevent false positives during idle/low-traffic periods.
- **Evaluation Interval:** `30s` | **Pending Period (`for`):** `2m` | **Severity:** `critical`

### Controlled Alert Demonstration
1. Send controlled invalid requests (e.g., `POST /api/books` with non-numeric `price`) alongside normal requests to generate >5% HTTP 500 errors above the minimum traffic threshold.
2. Observe the alert transition from `Normal` → `Pending` → `Firing` (after 2 minutes) in Grafana **Alerting → Alert rules**.
3. Stop error requests and resume normal `GET /api/books` traffic; observe the alert recover to `Normal`.

---

## 11. Cleanup

```powershell
kubectl delete -f k8s/monitoring/
kubectl delete -f k8s/
```

---

## 12. Troubleshooting

- **Pods stuck in `ImagePullBackOff` with `429 Too Many Requests` on Docker Desktop:** Pull the image on the host (`docker pull <image>`) while logged in to Docker Hub, then delete the pod so Kubernetes recreates it.
- **NodePort `30080`/`30090`/`30300` unreachable on `localhost`:** Use `kubectl port-forward` as documented above when running Docker Desktop with a kind-based `desktop-control-plane` node.
- **Backend waiting on DB:** Check `kubectl logs -n bookstore deployment/backend -c wait-for-postgres` and `kubectl get pvc -n bookstore`.

---

## 13. Evidence Checklist

See [evidence/EVIDENCE_CHECKLIST.md](evidence/EVIDENCE_CHECKLIST.md) for the complete 21-item Q1 & Q2 screenshot and verification checklist.

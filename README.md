# Online Bookstore — Full Stack Kubernetes Deployment & Monitoring (SSED ESE Set A)

Complete Docker containerization, Kubernetes deployment, Prometheus instrumentation, Grafana dashboarding, and HTTP 5xx alerting implementation for the **Online Bookstore** application (**SSED AI316B – Set A**).

---

## 1. Project Overview

Students can browse books from a PostgreSQL-backed catalogue and submit demo orders through a React + Vite web interface served by Nginx, backed by a Node.js/Express REST API instrumented with `prom-client` for Prometheus scraping, Grafana visualization, and automated alerting.

---

## 2. Architecture

```text
Browser / User
   │  (http://localhost:8080 via port-forward -> NodePort 30080)
   ▼
[Frontend Service: frontend (NodePort 80:30080)]
   │
   ▼
[Frontend Pods: Nginx 1.27 + React/Vite SPA (2 replicas)]
   │  /api/*, /health, /metrics reverse-proxied to backend:3000
   ▼
[Backend Service: backend (ClusterIP 3000)] ◄── scrapes /metrics (15s) ── [Prometheus (monitoring ns)]
   │                                                                           ▲             │
   ▼                                                                           │             ▼
[Backend Pod: Node.js + Express + prom-client]                       [kube-state-metrics] [Grafana]
   │  Service DNS: postgres:5432                                     [kubelet cAdvisor]   (Dashboard &
   ▼                                                                                       5xx Alert)
[PostgreSQL Service: postgres (ClusterIP 5432)]
   │
   ▼
[PostgreSQL Pod: postgres:16-alpine] ──▶ [PVC: postgres-pvc (1Gi RWO)]
```

---

## 3. Technology Stack

- **Frontend**: React `^18.3.1`, Vite `^5.4.11`, Nginx `1.27-alpine`
- **Backend**: Node.js `20-alpine`, Express `^4.21.2`, `pg` `^8.13.1`, `prom-client` `^15.1.3`, `cors` `^2.8.5`
- **Database**: PostgreSQL `16-alpine` with `PersistentVolumeClaim`
- **Container & Orchestration**: Docker `29.9.3`, Docker Desktop `kind` Kubernetes `v1.36.1`
- **Monitoring & Alerting**: Prometheus `v2.54.1`, `kube-state-metrics` `v2.13.0`, Grafana `11.2.2`

---

## 4. Prerequisites

- Docker Desktop (with Kubernetes enabled)
- `kubectl` (`v1.36.1`)
- Node.js (`v24.15.0`) & npm (`11.12.1`) for local builds
- Docker Hub account (`mukesh9555`) authenticated via `docker login`

---

## 5. Project Structure

```text
.
├── .env.example
├── .gitignore
├── docker-compose.yml
├── README.md
├── backend/
│   ├── .dockerignore
│   ├── Dockerfile
│   ├── package.json
│   ├── package-lock.json
│   └── src/server.js
├── frontend/
│   ├── .dockerignore
│   ├── Dockerfile
│   ├── index.html
│   ├── nginx.conf
│   ├── package.json
│   ├── package-lock.json
│   ├── vite.config.js
│   └── src/
│       ├── main.jsx
│       └── style.css
├── k8s/
│   ├── 00-namespace.yaml
│   ├── 01-configmap.yaml
│   ├── 02-secret.yaml             # Template only (no real secrets)
│   ├── secret.example.yaml        # Template only (no real secrets)
│   ├── 03-database-pvc.yaml
│   ├── 04-database.yaml
│   ├── 05-backend.yaml
│   ├── 06-frontend.yaml
│   ├── 07-ingress.yaml
│   └── 08-hpa.yaml
├── monitoring/
│   ├── 00-namespace.yaml
│   ├── kube-state-metrics/manifest.yaml
│   ├── prometheus/
│   │   ├── manifest.yaml
│   │   └── prometheus.yml
│   └── grafana/
│       ├── kustomization.yaml
│       ├── manifest.yaml
│       ├── datasources.yaml
│       ├── dashboards-provisioning.yaml
│       ├── dashboards/online-bookstore-monitoring.json
│       └── alerts/bookstore-alerts.yaml
├── prometheus/prometheus.yml
├── docs/
│   ├── IMPLEMENTATION_PLAN.md
│   ├── DEPENDENCIES.md
│   ├── DEPLOYMENT_GUIDE.md
│   ├── MONITORING_GUIDE.md
│   ├── TEST_REPORT.md
│   ├── EVIDENCE_CHECKLIST.md
│   └── PR_DESCRIPTION.md
└── screenshots/
    ├── q1/
    └── q2/
```

---

## 6. Environment Configuration

Reference [`.env.example`](.env.example):
- `POSTGRES_DB=bookstore`
- `POSTGRES_USER=bookstore`
- `POSTGRES_PASSWORD=change-me`
- `DATABASE_URL=postgresql://bookstore:change-me@db:5432/bookstore`
- `PORT=3000`

In Kubernetes, non-sensitive values (`POSTGRES_HOST`, `POSTGRES_PORT`, `POSTGRES_DB`, `PORT`) come from [`k8s/01-configmap.yaml`](k8s/01-configmap.yaml), while `POSTGRES_USER` and `POSTGRES_PASSWORD` come from the locally created `postgres-secret` Secret (see [`k8s/secret.example.yaml`](k8s/secret.example.yaml)).

---

## 7. Docker Build Instructions

```powershell
docker build -t mukesh9555/bookstore-backend:v1 ./backend
docker build -t mukesh9555/bookstore-frontend:v1 ./frontend
docker login
docker push mukesh9555/bookstore-backend:v1
docker push mukesh9555/bookstore-frontend:v1
```

---

## 8. Docker Hub Image Information

| Component | Image & Tag | Registry URL |
|---|---|---|
| Backend API | `mukesh9555/bookstore-backend:v1` | https://hub.docker.com/r/mukesh9555/bookstore-backend |
| Frontend UI | `mukesh9555/bookstore-frontend:v1` | https://hub.docker.com/r/mukesh9555/bookstore-frontend |

---

## 9. Kubernetes Deployment Instructions

See [`docs/DEPLOYMENT_GUIDE.md`](docs/DEPLOYMENT_GUIDE.md) for detailed explanations.

```powershell
kubectl apply -f k8s/00-namespace.yaml
kubectl apply -f k8s/01-configmap.yaml

kubectl create secret generic postgres-secret -n bookstore `
  --from-literal=POSTGRES_USER=bookstore `
  --from-literal=POSTGRES_PASSWORD='<your-local-password>' `
  --dry-run=client -o yaml | kubectl apply -f -

kubectl apply -f k8s/03-database-pvc.yaml
kubectl apply -f k8s/04-database.yaml
kubectl apply -f k8s/05-backend.yaml
kubectl apply -f k8s/06-frontend.yaml
kubectl apply -f k8s/07-ingress.yaml
kubectl apply -f k8s/08-hpa.yaml
```

---

## 10. Application URL

```powershell
kubectl port-forward -n bookstore svc/frontend 8080:80
```
- **Frontend**: `http://localhost:8080` *(Cluster NodePort: `30080`)*

## 11. Prometheus URL

```powershell
kubectl port-forward -n monitoring svc/prometheus 9090:9090
```
- **Prometheus**: `http://localhost:9090` *(Cluster NodePort: `30090`)*

## 12. Grafana URL

```powershell
kubectl port-forward -n monitoring svc/grafana 3001:3000
```
- **Grafana**: `http://localhost:3001` *(Cluster NodePort: `30300`; default login `admin` / `admin`)*

---

## 13. Monitoring Setup

Deploy Prometheus, `kube-state-metrics`, and Grafana (with pre-provisioned Prometheus datasource, dashboard, and alert rule):

```powershell
kubectl apply -f monitoring/00-namespace.yaml
kubectl apply -f monitoring/kube-state-metrics/manifest.yaml
kubectl apply -f monitoring/prometheus/manifest.yaml
kubectl apply -k monitoring/grafana
```

Full documentation: [`docs/MONITORING_GUIDE.md`](docs/MONITORING_GUIDE.md).

---

## 14. PromQL Queries

1. **HTTP Request Rate**:
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
2. **HTTP Requests Grouped by Status Code**:
   ```promql
   sum by (status_code) (http_requests_total)
   ```
3. **Container CPU Usage (`bookstore` namespace)**:
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```

---

## 15. Alert Configuration

- **Rule Name**: `BookstoreHighHTTP5xxRate` ([`monitoring/grafana/alerts/bookstore-alerts.yaml`](monitoring/grafana/alerts/bookstore-alerts.yaml))
- **Condition**: `((sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100 > 5` with minimum traffic `sum(rate(http_requests_total[5m])) >= 0.02`
- **Evaluation Interval / Pending**: `30s` / `2m` (`for: 2m`)
- **Verified Transitions**: `Normal` → `Pending` → `Firing` (29.72% 5xx during 40 controlled HTTP 500 requests) → `Normal` after restoring healthy traffic.

---

## 16. Verification Commands

```powershell
kubectl get pods,svc,pvc,deployments -n bookstore
kubectl get pods,svc -n monitoring
curl.exe http://localhost:8080/health
curl.exe http://localhost:8080/api/books
curl.exe http://localhost:8080/metrics
```

---

## 17. Screenshots

### Q1 — Docker & Kubernetes Deployment
- [`screenshots/q1/01-docker-build.png`](screenshots/q1/01-docker-build.png)
- [`screenshots/q1/02-dockerhub-frontend.png`](screenshots/q1/02-dockerhub-frontend.png)
- [`screenshots/q1/03-dockerhub-backend.png`](screenshots/q1/03-dockerhub-backend.png)
- [`screenshots/q1/04-k8s-pods.png`](screenshots/q1/04-k8s-pods.png)
- [`screenshots/q1/05-k8s-services.png`](screenshots/q1/05-k8s-services.png)
- [`screenshots/q1/06-k8s-pvc.png`](screenshots/q1/06-k8s-pvc.png)
- [`screenshots/q1/07-running-frontend.png`](screenshots/q1/07-running-frontend.png)
- [`screenshots/q1/08-book-catalogue.png`](screenshots/q1/08-book-catalogue.png)
- [`screenshots/q1/09-successful-demo-order.png`](screenshots/q1/09-successful-demo-order.png)

### Q2 — Prometheus, Grafana & Alerting
- [`screenshots/q2/01-backend-metrics.png`](screenshots/q2/01-backend-metrics.png)
- [`screenshots/q2/02-prometheus-targets-up.png`](screenshots/q2/02-prometheus-targets-up.png)
- [`screenshots/q2/03-promql-http-request-rate.png`](screenshots/q2/03-promql-http-request-rate.png)
- [`screenshots/q2/04-promql-http-status-code.png`](screenshots/q2/04-promql-http-status-code.png)
- [`screenshots/q2/05-promql-cpu-usage.png`](screenshots/q2/05-promql-cpu-usage.png)
- [`screenshots/q2/06-grafana-dashboard.png`](screenshots/q2/06-grafana-dashboard.png)
- [`screenshots/q2/07-grafana-four-panels.png`](screenshots/q2/07-grafana-four-panels.png)
- [`screenshots/q2/08-grafana-alert-rule.png`](screenshots/q2/08-grafana-alert-rule.png)
- [`screenshots/q2/09-grafana-alert-firing.png`](screenshots/q2/09-grafana-alert-firing.png)

---

## 18. Troubleshooting

- **Backend fails DB connection on startup**: `initDb()` retries 15 times (2s interval) while PostgreSQL initializes. Check `kubectl logs deployment/backend -n bookstore`.
- **NodePort unreachable on Windows Docker Desktop `kind`**: Use `kubectl port-forward -n bookstore svc/frontend 8080:80` (and `9090:9090` / `3001:3000` for monitoring).
- **Empty `rate()` graphs right after deploy**: Prometheus scrapes every 15s; allow 30–60s of traffic for two scrape samples.

---

## 19. Cleanup Instructions

```powershell
kubectl delete -k monitoring/grafana
kubectl delete -f monitoring/prometheus/manifest.yaml
kubectl delete -f monitoring/kube-state-metrics/manifest.yaml
kubectl delete -f monitoring/00-namespace.yaml
kubectl delete namespace bookstore
```

# Online Bookstore — Kubernetes Deployment & Monitoring

Fullstack Online Bookstore application (React/Vite + Nginx frontend, Node.js/Express backend, PostgreSQL database) containerized with Docker, deployed on Kubernetes, and monitored with Prometheus, `kube-state-metrics`, and Grafana.

- **Repository (Fork):** https://github.com/luckysingh7220/SSED-ESE-Set-A
- **Full Verification Report & Screenshots:** [REPORT.md](REPORT.md) | [screenshots/](screenshots/)

---

## Architecture & Repository Structure

- **Frontend (`frontend/`):** React + Vite SPA built with a multi-stage `node:20-alpine` → `nginx:1.27-alpine` Dockerfile ([frontend/Dockerfile](frontend/Dockerfile)), proxying `/api/`, `/health`, and `/metrics` to `http://backend:3000` ([frontend/nginx.conf](frontend/nginx.conf)).
- **Backend (`backend/`):** Node.js/Express REST API ([backend/src/server.js](backend/src/server.js)) exposing `/api/books`, `/api/orders`, `/health`, `/metrics` (`prom-client`), and `/api/error-test` (controlled 5xx test route), packaged in [backend/Dockerfile](backend/Dockerfile).
- **Kubernetes Manifests (`k8s/`):**
  - `00-namespace.yaml`: `bookstore` namespace
  - `01-configmap.yaml`: non-sensitive DB & app configuration (`DB_HOST`, `DB_PORT`, `DB_NAME`, `PORT`)
  - `02-secret.yaml`: PostgreSQL credentials
  - `03-database-pvc.yaml`: `1Gi` PersistentVolumeClaim (`postgres-pvc`)
  - `04-database.yaml`: PostgreSQL 16 Deployment & `ClusterIP` Service (`postgres:5432`)
  - `05-backend.yaml`: Backend Deployment & `ClusterIP` Service (`backend:3000`) with Kubernetes Service DNS `DATABASE_URL`, resource requests/limits, and `/health` probes
  - `06-frontend.yaml`: Frontend Deployment & `NodePort` Service (`30080`)
  - `07-ingress.yaml`: `networking.k8s.io/v1` Ingress (`bookstore.local`)
  - `08-hpa.yaml`: HorizontalPodAutoscaler for `backend`
- **Monitoring & Alerting (`prometheus/`, `grafana/`, `k8s/monitoring/`):**
  - [prometheus/prometheus.yml](prometheus/prometheus.yml): scrapes `bookstore-backend`, `kube-state-metrics`, `kubernetes-cadvisor`, and `prometheus`
  - [k8s/monitoring/](k8s/monitoring/): manifests for `monitoring` namespace, `kube-state-metrics`, Prometheus (`NodePort 30090`), and Grafana (`NodePort 30300`)
  - [grafana/bookstore-dashboard.json](grafana/bookstore-dashboard.json): **Online Bookstore Monitoring** dashboard export
  - [grafana/alert-rule.json](grafana/alert-rule.json): **High HTTP 5xx Error Rate** alert rule (`> 5%` for `2m` with `>= 0.05 req/s` minimum traffic)

---

## 1. Docker Images (Docker Hub)

- **Backend:** `luckysingh7220/bookstore-backend:1.0` (`luckysingh7220/bookstore-backend:latest`) — https://hub.docker.com/r/luckysingh7220/bookstore-backend
- **Frontend:** `luckysingh7220/bookstore-frontend:1.0` (`luckysingh7220/bookstore-frontend:latest`) — https://hub.docker.com/r/luckysingh7220/bookstore-frontend

```powershell
docker compose build
docker tag ssed-ese-set-a-backend:latest luckysingh7220/bookstore-backend:1.0
docker tag ssed-ese-set-a-frontend:latest luckysingh7220/bookstore-frontend:1.0
docker push luckysingh7220/bookstore-backend:1.0
docker push luckysingh7220/bookstore-frontend:1.0
```

---

## 2. Deploy Online Bookstore to Kubernetes (`bookstore` namespace)

```powershell
kubectl apply -f k8s/
kubectl rollout status deployment/postgres -n bookstore
kubectl rollout status deployment/backend -n bookstore
kubectl rollout status deployment/frontend -n bookstore
kubectl get pods,svc,pvc,ingress,configmap,secret -n bookstore
```

---

## 3. Deploy Prometheus, kube-state-metrics & Grafana (`monitoring` namespace)

```powershell
kubectl apply -f k8s/monitoring/00-monitoring-namespace.yaml
kubectl create configmap prometheus-config --from-file=prometheus.yml=prometheus/prometheus.yml -n monitoring --dry-run=client -o yaml | kubectl apply -f -
kubectl create configmap grafana-dashboards --from-file=bookstore-dashboard.json=grafana/bookstore-dashboard.json -n monitoring --dry-run=client -o yaml | kubectl apply -f -
kubectl apply -f k8s/monitoring/
kubectl get pods,svc -n monitoring
```

---

## 4. Access URLs (`kubectl port-forward` / NodePort)

| Component | NodePort | Port-Forward Command | Local URL |
|---|---|---|---|
| Bookstore Frontend | `30080` | `kubectl port-forward -n bookstore svc/frontend 18080:80` | http://localhost:18080 |
| Bookstore Backend (`/metrics`) | ClusterIP (`3000`) | `kubectl port-forward -n bookstore svc/backend 18081:3000` | http://localhost:18081/metrics |
| Prometheus | `30090` | `kubectl port-forward -n monitoring svc/prometheus 19090:9090` | http://localhost:19090 |
| Grafana (`admin` / `admin`) | `30300` | `kubectl port-forward -n monitoring svc/grafana 13000:3000` | http://localhost:13000/d/bookstore-monitoring/online-bookstore-monitoring |

---

## 5. Verification, PromQL Queries & Alert Testing

### API & Frontend Connectivity
```powershell
curl.exe -s http://localhost:18080/api/books
curl.exe -s -X POST http://localhost:18080/api/orders -H "Content-Type: application/json" -d '{\"bookIds\":[1]}'
```

### PromQL Queries
- **HTTP request rate:** `sum(rate(http_requests_total[5m]))`
- **HTTP requests by status code:** `sum by (status_code) (http_requests_total)`
- **Bookstore namespace CPU usage:** `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))`

### Triggering the 5xx Alert Rule (`High HTTP 5xx Error Rate`)
```powershell
1..36 | ForEach-Object { curl.exe -s http://localhost:18080/api/books > $null; curl.exe -s http://localhost:18080/api/error-test > $null; Start-Sleep -Seconds 5 }
```
Grafana evaluates every `30s` and transitions the alert to **Firing** after `2m` when the 5xx error percentage exceeds `5%` and total traffic is `>= 0.05 req/s`.

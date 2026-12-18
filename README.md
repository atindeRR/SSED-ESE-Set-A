# Online Bookstore — Kubernetes Deployment, Monitoring & Alerting (SSED ESE Set A)

Complete containerization, Kubernetes deployment (Minikube), Prometheus monitoring, Grafana dashboarding, and Grafana alerting solution for the **Online Bookstore** application (Software System Engineering and DevOps — AI316B, Set A).

---

## Architecture

- **Frontend:** React + Vite production bundle served by Nginx (`yashkalra9/bookstore-frontend:1.0`), proxying `/api/`, `/health`, and `/metrics` to the Kubernetes `backend` Service (`http://backend:3000`).
- **Backend:** Node.js + Express REST API (`yashkalra9/bookstore-backend:1.0`) instrumented with `prom-client` at `/metrics`, connected to PostgreSQL via `DATABASE_URL` constructed from ConfigMap and Secret values.
- **Database:** PostgreSQL 16 (`postgres:16-alpine`) backed by a `1Gi` `PersistentVolumeClaim` (`postgres-pvc`) in the `bookstore` namespace.
- **Monitoring & Alerting (`monitoring` namespace):**
  - **Prometheus (`prom/prometheus:latest`)** scraping `bookstore-backend`, `kube-state-metrics`, and `kubernetes-cadvisor`.
  - **kube-state-metrics (`v2.13.0`)** for Pod readiness and availability metrics.
  - **Grafana (`grafana/grafana:latest`)** with provisioned Prometheus datasource, **Online Bookstore Monitoring** dashboard, and **Online Bookstore - High HTTP 5xx Error Rate** alert rule.

---

## Repository Structure

```text
.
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
│   ├── 02-secret.yaml          # Safe template (real credentials applied out-of-band)
│   ├── 03-database-pvc.yaml
│   ├── 04-database.yaml
│   ├── 05-backend.yaml
│   ├── 06-frontend.yaml
│   └── 07-ingress.yaml
├── prometheus/
│   └── prometheus.yml
└── monitoring/
    ├── 00-namespace.yaml
    ├── 01-prometheus-rbac.yaml
    ├── 02-kube-state-metrics.yaml
    ├── 03-prometheus.yaml
    ├── 04-grafana.yaml
    ├── promql-queries.md
    └── grafana/
        ├── online-bookstore-dashboard.json
        ├── alert-rule.json
        └── alert-verification.md
```

---

## Q1: Docker Images & Kubernetes Deployment

### Docker Build & Registry Push
- **Backend Image:** `yashkalra9/bookstore-backend:1.0` (`latest`)
- **Frontend Image:** `yashkalra9/bookstore-frontend:1.0` (`latest`)

```bash
docker build -t yashkalra9/bookstore-backend:1.0 -t yashkalra9/bookstore-backend:latest ./backend
docker build -t yashkalra9/bookstore-frontend:1.0 -t yashkalra9/bookstore-frontend:latest ./frontend

docker push yashkalra9/bookstore-backend:1.0
docker push yashkalra9/bookstore-backend:latest
docker push yashkalra9/bookstore-frontend:1.0
docker push yashkalra9/bookstore-frontend:latest
```

### Kubernetes Deployment (`bookstore` Namespace)
```bash
kubectl apply -f k8s/00-namespace.yaml
kubectl apply -f k8s/01-configmap.yaml

# Apply database credentials securely without committing secrets to Git
kubectl create secret generic bookstore-secret -n bookstore \
  --from-literal=POSTGRES_USER=bookstore \
  --from-literal=POSTGRES_PASSWORD='<your-secure-password>' \
  --dry-run=client -o yaml | kubectl apply -f -

kubectl apply -f k8s/03-database-pvc.yaml
kubectl apply -f k8s/04-database.yaml
kubectl apply -f k8s/05-backend.yaml
kubectl apply -f k8s/06-frontend.yaml
kubectl apply -f k8s/07-ingress.yaml
```

### Service & Access Details
| Service | Namespace | Type | Port / NodePort | Local Port-Forward URL |
|---|---|---|---|---|
| `frontend` | `bookstore` | `NodePort` | `80:30088/TCP` | `http://127.0.0.1:8081` |
| `backend` | `bookstore` | `ClusterIP` | `3000/TCP` | Proxied at `/api/*`, `/health`, `/metrics` |
| `postgres` | `bookstore` | `ClusterIP` | `5432/TCP` | Internal DNS: `postgres.bookstore.svc.cluster.local` |
| `prometheus` | `monitoring` | `NodePort` | `9090:30090/TCP` | `http://127.0.0.1:9090` |
| `grafana` | `monitoring` | `NodePort` | `3000:30030/TCP` | `http://127.0.0.1:3001` |

```bash
# Port-forward commands for local access (Windows/WSL2 Docker driver)
kubectl port-forward -n bookstore svc/frontend 8081:80
kubectl port-forward -n monitoring svc/prometheus 9090:9090
kubectl port-forward -n monitoring svc/grafana 3001:3000
```

- **Frontend URL:** `http://127.0.0.1:8081/` (or `http://<minikube-ip>:30088/`)
- **Backend Health URL:** `http://127.0.0.1:8081/health`
- **Backend Books API:** `http://127.0.0.1:8081/api/books`
- **Backend Orders API:** `POST http://127.0.0.1:8081/api/orders` with `{"bookIds":[1]}`
- **Metrics URL:** `http://127.0.0.1:8081/metrics`

---

## Q2: Monitoring, Grafana Dashboard & Alerting

### Deploy Monitoring Stack (`monitoring` Namespace)
```bash
kubectl apply -f monitoring/00-namespace.yaml
kubectl apply -f monitoring/01-prometheus-rbac.yaml
kubectl apply -f monitoring/02-kube-state-metrics.yaml

kubectl create configmap prometheus-config -n monitoring \
  --from-file=prometheus.yml=prometheus/prometheus.yml \
  --dry-run=client -o yaml | kubectl apply -f -

kubectl apply -f monitoring/03-prometheus.yaml
kubectl apply -f monitoring/04-grafana.yaml
```

### PromQL Queries
See [monitoring/promql-queries.md](monitoring/promql-queries.md) for full query explanations and verified results:
1. **HTTP Request Rate:** `sum(rate(http_requests_total[5m]))`
2. **HTTP Requests by Status Code:** `sum by (status_code) (http_requests_total)`
3. **Namespace CPU Usage:** `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))`

### Grafana Dashboard
- **Dashboard Name:** `Online Bookstore Monitoring`
- **Exported JSON:** [monitoring/grafana/online-bookstore-dashboard.json](monitoring/grafana/online-bookstore-dashboard.json)
- **Panels:**
  1. HTTP Request Rate (`timeseries`, `reqps`)
  2. HTTP Requests by Status Code (`timeseries`, grouped by `status_code`)
  3. Backend CPU Usage (`timeseries`, cAdvisor CPU cores)
  4. Backend Pod Availability / Readiness (`stat`, `kube_pod_status_ready`)

### Grafana Alerting
- **Alert Rule:** `Online Bookstore - High HTTP 5xx Error Rate`
- **Condition:** HTTP 5xx error rate `> 5%` for `2m` consecutive minutes, with minimum-traffic protection (`sum(rate(http_requests_total[5m])) > 0.05`) and `noDataState: OK`.
- **Rule Export & Verification:** [monitoring/grafana/alert-rule.json](monitoring/grafana/alert-rule.json) and [monitoring/grafana/alert-verification.md](monitoring/grafana/alert-verification.md).

---

## Verification & Troubleshooting

1. **Verify Pods & PVCs:**
   ```bash
   kubectl get all,pvc -n bookstore
   kubectl get all -n monitoring
   ```
2. **Verify API & Persistence:**
   ```bash
   curl -s http://127.0.0.1:8081/health
   curl -s http://127.0.0.1:8081/api/books
   curl -s -X POST http://127.0.0.1:8081/api/orders -H "Content-Type: application/json" -d '{"bookIds":[1]}'
   ```
3. **Docker Hub 429 Rate Limits in Minikube:**
   If Minikube hits `429 Too Many Requests` pulling public images, load cached local images directly with `minikube image load <image>` and set `imagePullPolicy: IfNotPresent`.
4. **Testing-Only Endpoint:**
   `/api/test-error` is disabled by default (`404`) and only enabled if `ENABLE_TEST_ENDPOINTS=true` is explicitly set.

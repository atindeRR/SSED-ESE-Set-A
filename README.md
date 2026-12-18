# Online Bookstore — Kubernetes Deployment & Monitoring (SSED AI316B Set A)

Complete solution for **Q1 (Containerization & Kubernetes Deployment)** and **Q2 (Monitoring, Dashboarding & Alerting)** on the Set A Online Bookstore application.

---

## Architecture & Images

- **Frontend:** React + Vite built in a multi-stage Dockerfile and served via Nginx (`nginx:1.27-alpine`), proxying `/api/`, `/health`, and `/metrics` to `http://backend:3000`.
  - Docker Hub Image: [`saumyaa0318/bookstore-frontend:1.0.0`](https://hub.docker.com/r/saumyaa0318/bookstore-frontend) (`:latest`)
- **Backend:** Node.js 20 (`node:20-alpine`) Express REST API instrumented with `prom-client` (`/api/books`, `/api/orders`, `/api/simulate-error`, `/health`, `/metrics`), reading PostgreSQL connection configuration from Kubernetes `ConfigMap` and `Secret` environment variables.
  - Docker Hub Image: [`saumyaa0318/bookstore-backend:1.0.0`](https://hub.docker.com/r/saumyaa0318/bookstore-backend) (`:latest`)
- **Database:** PostgreSQL (`postgres:16-alpine`) backed by a `1Gi` `PersistentVolumeClaim` (`postgres-pvc`) using the cluster default `standard` (`rancher.io/local-path`) StorageClass.
- **Monitoring Stack (`monitoring` namespace):**
  - **Prometheus (`quay.io/prometheus/prometheus:v2.54.1`):** Scrapes `bookstore-backend`, `kube-state-metrics`, and `kubernetes-cadvisor`.
  - **kube-state-metrics (`registry.k8s.io/kube-state-metrics/kube-state-metrics:v2.13.0`):** Exposes pod/deployment readiness metrics.
  - **Grafana (`grafana/grafana:11.2.2`):** Auto-provisioned Prometheus datasource, **Online Bookstore Monitoring** dashboard, and **High HTTP 5xx Error Rate (> 5%)** alert rule.

---

## Repository Structure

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
├── monitoring/
│   ├── 00-namespace.yaml
│   ├── 01-prometheus.yaml
│   ├── 02-kube-state-metrics.yaml
│   ├── 03-grafana.yaml
│   └── 04-grafana-dashboards.yaml
├── prometheus/
│   └── prometheus.yml
├── grafana/
│   ├── online-bookstore-dashboard.json
│   └── alert-rule.json
├── evidence/
│   └── verification_results.json
├── screenshots/
│   ├── 01-bookstore-ui-order.png
│   ├── 02-prometheus-targets.png
│   ├── 03-promql-q1-req-rate.png
│   ├── 04-promql-q2-status-codes.png
│   ├── 05-promql-q3-cpu-usage.png
│   ├── 06-grafana-dashboard.png
│   ├── 07-grafana-alert-firing.png
│   ├── 08-grafana-alert-list.png
│   └── 09-terminal-k8s-evidence.png
├── docker-compose.yml
├── REPORT.md
├── REPORT.docx
└── README.md
```

---

## Setup & Reproduction Steps

### 1. Build, Tag, and Push Docker Images

```bash
docker build -t saumyaa0318/bookstore-backend:1.0.0 -t saumyaa0318/bookstore-backend:latest ./backend
docker build -t saumyaa0318/bookstore-frontend:1.0.0 -t saumyaa0318/bookstore-frontend:latest ./frontend

docker push saumyaa0318/bookstore-backend:1.0.0
docker push saumyaa0318/bookstore-backend:latest
docker push saumyaa0318/bookstore-frontend:1.0.0
docker push saumyaa0318/bookstore-frontend:latest
```

### 2. Deploy Bookstore Application to Kubernetes (Q1)

```bash
kubectl apply -f k8s/
kubectl wait --for=condition=Ready pods --all -n bookstore --timeout=180s
```

### 3. Deploy Prometheus, kube-state-metrics, and Grafana (Q2)

```bash
kubectl apply -f monitoring/
kubectl wait --for=condition=Ready pods --all -n monitoring --timeout=180s
```

### 4. Access Services (Port-Forward / NodePort)

On Docker Desktop (`kind` cluster mode), forward local ports to reach the services directly:

```bash
kubectl port-forward -n bookstore svc/frontend 18080:80
kubectl port-forward -n monitoring svc/prometheus 19090:9090
kubectl port-forward -n monitoring svc/grafana 13030:3000
```

| Service | Access URL | Cluster Service / NodePort | Credentials |
|---|---|---|---|
| Campus Bookstore Frontend (Ingress) | `http://localhost` (`Host: bookstore.local`) | `bookstore-ingress` (`nginx`) | None |
| Campus Bookstore Frontend (Port-Forward) | `http://localhost:18080` | `frontend` (`:30080`) | None |
| Prometheus UI | `http://localhost:19090` | `prometheus` (`:30090`) | None |
| Grafana UI | `http://localhost:13030` | `grafana` (`:30030`) | `admin` / `admin` |

> **Note on Ingress, Metrics Server & Secrets:** `ingress-nginx` (Kind provider) and `metrics-server` (`--kubelet-insecure-tls`) are installed in the cluster so `bookstore-ingress` (`ADDRESS: localhost`) routes `/`, `/api`, and `/metrics` for `Host: bookstore.local`, and `backend-hpa` reports live CPU utilization (`cpu: 7%/70%`). `k8s/02-secret.yaml` contains non-production demo placeholder credentials matching `.env.example`; override them before any non-local use.

---

## Verification Steps & Observed Results

### Q1 Verification

```bash
kubectl get pods,svc,pvc,ingress,hpa,cm,secret -n bookstore
kubectl top nodes
kubectl top pods -n bookstore
curl -s -H "Host: bookstore.local" http://localhost/health
curl -s -H "Host: bookstore.local" http://localhost/api/books
curl -s -X POST -H "Host: bookstore.local" -H "Content-Type: application/json" -d '{"bookIds":[1]}' http://localhost/api/orders
curl -s http://localhost:18080/metrics | head -n 20
```

- All Pods (`backend`, `frontend`, `postgres`) reached `1/1 Running`.
- `bookstore-ingress` (`CLASS: nginx`, `HOSTS: bookstore.local`, `ADDRESS: localhost`) routed `/`, `/health`, `/api/books`, `/api/orders`, and `/metrics` (`200`/`201`).
- `backend-hpa` reported live CPU utilization (`cpu: 7%/70%`), with `kubectl top pods -n bookstore` showing `backend 7m`, `frontend 1m`, `postgres 5m`.
- `postgres-pvc` (`1Gi`, `RWO`, `standard`) bound cleanly and preserved newly inserted book records (`Site Reliability Engineering`) across `kubectl delete pod -n bookstore -l app=postgres`.

### Q2 PromQL Queries

1. **HTTP Request Rate (`sum(rate(http_requests_total[5m]))`)** — Measures total backend requests per second over a 5-minute sliding window. Observed live value: `0.361 req/s` (peaked at `~0.67 req/s` during load testing).
2. **HTTP Requests by Status Code (`sum by (status_code) (http_requests_total)`)** — Cumulative request counts grouped by HTTP response status (`200`, `201`, `500`).
3. **Namespace Container CPU Usage (`sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))`)** — Total CPU core usage across application containers in `bookstore`, scraped via cAdvisor (`~0.0115 cores`).

### Alerting Rule (`High HTTP 5xx Error Rate (> 5%)`)

- **Evaluation Interval:** `10s`, **Pending Window (`for`):** `2m`
- **Minimum-Traffic Guard:** `$A > 5 && $B > 0.05` where `$A` is the 5xx error percentage and `$B` is `sum(rate(http_requests_total[5m]))` (`noDataState: OK`), preventing false alerts when traffic is idle or below `0.05 req/s` (`3 req/min`).
- **Controlled Demonstration:** Sending requests to `/api/simulate-error` raised the 5xx ratio to `21.79%–43.48%` (`> 0.58 req/s`), transitioning the rule `Normal -> Pending (t=15s) -> Alerting/Firing (t=136s)` and auto-resolving back to `Normal` once 5xx traffic stopped.

---

## GitHub Fork & Pull Request Status

- **Forked Repository (`origin`):** `https://github.com/saumyagupta34/SSED-ESE-Set-A`
- **Upstream Repository (`upstream`):** `https://github.com/atindeRR/SSED-ESE-Set-A`
- **Branch Status:** `main` pushed to `origin/main`.
- **Pull Request:** Open a Pull Request from `saumyagupta34/SSED-ESE-Set-A:main` to `atindeRR/SSED-ESE-Set-A:main` with your **Name**, **University Roll Number**, **Docker Hub image links**, **Application URL**, and **summary of completed tasks**.

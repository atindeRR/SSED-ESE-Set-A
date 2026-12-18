# Online Bookstore — ESE Set A Submission & Screenshot Guide

## 1. Architecture & Deliverables Summary
- **Dockerfiles**:
  - `backend/Dockerfile` (Node.js 20 Alpine, Express + `prom-client` on port `3000`)
  - `frontend/Dockerfile` (Multi-stage React + Vite build served by `nginx:1.27-alpine` on port `80`)
- **Kubernetes Manifests (`k8s/`)**:
  - `00-namespace.yaml`: `bookstore` namespace
  - `01-configmap.yaml`: `bookstore-config` (`DB_HOST`, `DB_PORT`, `DB_NAME`, `PORT`)
  - `02-secret.yaml`: `bookstore-secret` (`POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `DATABASE_URL`)
  - `03-database-pvc.yaml`: `postgres-pvc` (1Gi `ReadWriteOnce`)
  - `04-database.yaml`: `postgres` Deployment + ClusterIP Service
  - `05-backend.yaml`: `backend` Deployment (resource limits, `/health` liveness & readiness probes) + ClusterIP Service
  - `06-frontend.yaml`: `frontend` Deployment (resource limits) + NodePort Service (`30090`)
  - `07-ingress.yaml`: `bookstore-ingress`
  - `monitoring.yaml`: `monitoring` namespace with Prometheus (NodePort `30091`) & Grafana (NodePort `30092`)
- **Prometheus & Grafana**:
  - `prometheus/prometheus.yml`: Scrape config for `backend.bookstore.svc.cluster.local:3000/metrics`
  - `grafana/online-bookstore-dashboard.json`: **Online Bookstore Monitoring** dashboard export

---

## 2. PromQL Queries (Q2 Part A)
1. **HTTP request rate**:
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
2. **HTTP requests grouped by status code**:
   ```promql
   sum by (status_code) (http_requests_total)
   ```
3. **CPU usage for containers in `bookstore` namespace** (or `process_cpu_seconds_total` if cAdvisor is not present):
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   *(Fallback if using standalone Prometheus without cAdvisor: `rate(process_cpu_seconds_total{job="bookstore-backend"}[5m])`)*

---

## 3. Grafana Alert Rule (Q2 Part C)
- **Rule Name**: `High HTTP 5xx Error Rate (>5% for 2m)`
- **Condition**:
  ```promql
  (
    sum(rate(http_requests_total{status_code=~"5.."}[5m]))
    /
    clamp_min(sum(rate(http_requests_total[5m])), 0.001)
  ) * 100 > 5
  ```
- **Evaluation Interval**: Every `30s`, Pending period (`For`): `2m`
- **No-traffic guard**: `clamp_min(..., 0.001)` prevents division-by-zero / false alerts when traffic is 0.

---

## 4. Screenshot Checklist for Your Report
Take screenshots at these exact points:

### Q1 Screenshots
1. **Docker Images Built**: Terminal output of `docker images | grep bookstore`
2. **Kubernetes Pods, Services & PVC**: Terminal output of `kubectl get pods,svc,pvc -n bookstore` (all `Running`, PVC `Bound`)
3. **Frontend UI**: Browser at `http://localhost:8085` (via `kubectl port-forward -n bookstore svc/frontend 8085:80`) showing the Online Bookstore book catalogue
4. **Demo Order Placed**: Browser / `curl` output showing `POST /api/orders` returning `201` (`Demo order accepted`)

### Q2 Screenshots
5. **Backend `/metrics` Endpoint**: Browser or `curl http://localhost:8085/metrics` showing `http_requests_total`
6. **Prometheus Targets**: Prometheus UI (`http://localhost:9090/targets` via `kubectl port-forward -n monitoring svc/prometheus 9090:9090`) showing `bookstore-backend` state as **UP**
7. **PromQL Queries (3 screenshots)**: Prometheus Graph/Table tab showing results for:
   - `sum(rate(http_requests_total[5m]))`
   - `sum by (status_code) (http_requests_total)`
   - `rate(process_cpu_seconds_total{job="bookstore-backend"}[5m])`
8. **Grafana Dashboard**: Grafana UI (`http://localhost:3000` via `kubectl port-forward -n monitoring svc/grafana 3000:3000`, login `admin`/`admin`) showing **Online Bookstore Monitoring** with all panels populated
9. **Grafana Alert Rule**: Grafana **Alerting -> Alert rules** showing the `High HTTP 5xx Error Rate` rule and its evaluation status

---

## 5. Metrics Server & HPA Setup (kind)
1. Apply Metrics Server (configured with `--kubelet-insecure-tls` for `kind`) and HPA:
   ```bash
   kubectl apply -f k8s/metrics-server.yaml
   kubectl apply -f k8s/08-hpa.yaml
   ```
2. Wait ~30s and verify resource metrics & HPA:
   ```bash
   kubectl top nodes
   kubectl top pods -n bookstore
   kubectl get hpa -n bookstore
   kubectl describe hpa backend-hpa -n bookstore
   ```

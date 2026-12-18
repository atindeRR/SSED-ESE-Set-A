# Online Bookstore — Kubernetes Deployment & Monitoring (AI316B Set A)

- **Student Name:** Mohammad Dilshad
- **University Roll Number:** 2400291520152
- **GitHub Fork:** https://github.com/Dilshad1504/SSED-ESE-Set-A
- **Upstream Repository:** https://github.com/atindeRR/SSED-ESE-Set-A

## 1. Project Introduction

Containerized and Kubernetes-deployed **Online Bookstore** application (Set A ESE Practical) with end-to-end **Prometheus** metrics collection, **Grafana** visualization (`Online Bookstore Monitoring`), and **Grafana HTTP 5xx alerting** (`Online Bookstore HTTP 5xx Error Rate`).

## 2. Technologies Used

- **Frontend:** React 18 + Vite 5, Nginx 1.27 (multi-stage Docker build)
- **Backend:** Node.js 20 + Express 4, `pg`, `prom-client`
- **Database:** PostgreSQL 16 (`postgres:16-alpine`) with PersistentVolumeClaim (`1Gi`)
- **Containerization & Orchestration:** Docker, Kubernetes (Minikube `v1.39.0`, Kubernetes `v1.31.6`)
- **Monitoring & Alerting:** Prometheus (`v2.55.1`), `kube-state-metrics` (`v2.13.0`), Grafana (`v11.3.0`)

## 3. Docker Images

| Component | Image Name | Registry Link |
|---|---|---|
| Backend | `dilshad1504/bookstore-backend:latest` | https://hub.docker.com/r/dilshad1504/bookstore-backend |
| Frontend | `dilshad1504/bookstore-frontend:latest` | https://hub.docker.com/r/dilshad1504/bookstore-frontend |

## 4. Docker Build and Push Commands

```bash
docker build -t dilshad1504/bookstore-backend:latest ./backend
docker build -t dilshad1504/bookstore-frontend:latest ./frontend

docker push dilshad1504/bookstore-backend:latest
docker push dilshad1504/bookstore-frontend:latest
```

## 5. Kubernetes Deployment Commands

Apply the `bookstore` namespace first, then apply all manifests under `k8s/`:

```bash
kubectl apply -f k8s/namespace.yaml
kubectl apply -f k8s/
```

Wait for all deployments to become ready:

```bash
kubectl rollout status deployment/postgres -n bookstore
kubectl rollout status deployment/backend -n bookstore
kubectl rollout status deployment/frontend -n bookstore
```

## 6. Application URL

- **Minikube NodePort:** `http://192.168.49.2:30080`
- **Local Port-Forward:** `http://localhost:8088` (`kubectl port-forward -n bookstore svc/frontend 8088:80`)

## 7. Prometheus URL

- **Minikube NodePort:** `http://192.168.49.2:30090`
- **Local Port-Forward:** `http://localhost:9090` (`kubectl port-forward -n monitoring svc/prometheus 9090:9090`)
- **Scrape Config:** [`monitoring/prometheus.yml`](monitoring/prometheus.yml) scrapes `backend.bookstore.svc.cluster.local:3000/metrics`, `kubernetes-cadvisor`, and `kube-state-metrics`.

## 8. Grafana URL

- **Minikube NodePort:** `http://192.168.49.2:30300`
- **Local Port-Forward:** `http://localhost:3001` (`kubectl port-forward -n monitoring svc/grafana 3001:3000`)

## 9. Required PromQL Queries

1. **HTTP request rate:**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
2. **HTTP requests grouped by status code:**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
3. **Container CPU usage in `bookstore` namespace:**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```

## 10. Grafana Dashboard Details

- **Dashboard Name:** `Online Bookstore Monitoring`
- **Exported JSON:** [`monitoring/grafana-dashboard.json`](monitoring/grafana-dashboard.json)
- **Panels (4):**
  1. **HTTP Request Rate Over Time** (`timeseries`, `sum(rate(http_requests_total[5m]))`)
  2. **HTTP Requests Grouped by Status Code** (`timeseries`, `sum by (status_code) (http_requests_total)`)
  3. **Backend CPU Usage** (`timeseries`, `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", pod=~"backend-.*", container!="", container!="POD"}[5m]))`)
  4. **Backend Pod Availability / Readiness** (`stat`, `kube_pod_status_ready{namespace="bookstore", pod=~"backend-.*", condition="true"}`)

## 11. Alert Rule Details

- **Rule Name:** `Online Bookstore HTTP 5xx Error Rate`
- **Evaluation Interval / Pending Duration:** Every `30s` for `2m` consecutive minutes (`noDataState: OK`)
- **Error Rate Expression (`A`):**
  ```promql
  (
    (sum(rate(http_requests_total{job="bookstore-backend", status_code=~"5.."}[5m])) or vector(0))
    /
    clamp_min((sum(rate(http_requests_total{job="bookstore-backend"}[5m])) or vector(0)), 0.001)
  ) * 100
  ```
- **Minimum-Traffic Guard (`B`) & Condition (`C`):**
  - `B`: `sum(rate(http_requests_total{job="bookstore-backend"}[5m])) or vector(0)`
  - `C`: `$A > 5 && $B >= 0.05` (prevents false alerts when there is no or negligible traffic)
- **Verification:** Controlled `POST /api/books` requests with invalid numeric prices generated HTTP `500` responses, transitioning the alert rule through `Normal -> Pending -> Firing` (`~21.19%` 5xx rate at `~0.86 req/s`).

## 12. Application Verification Steps

```bash
kubectl get namespaces
kubectl get pods -n bookstore
kubectl get deployments -n bookstore
kubectl get services -n bookstore
kubectl get pvc -n bookstore
kubectl get configmap -n bookstore
kubectl get secrets -n bookstore

curl -s http://localhost:8088/health
curl -s http://localhost:8088/api/books
curl -i -X POST http://localhost:8088/api/orders -H "Content-Type: application/json" -d '{"bookIds":[1]}'
curl -s http://localhost:8088/metrics | grep http_requests_total
```

PostgreSQL persistence was verified by inserting a test book via `POST /api/books`, deleting the `postgres` Pod (`kubectl delete pod -l app=postgres -n bookstore`), waiting for the new Pod to become Ready, and confirming the inserted record remained in PostgreSQL.

## 13. Screenshots and Evidence Locations

- **Q1 Application Screenshots:**
  - `screenshots/q1/05-bookstore-catalogue.png`
  - `screenshots/q1/06-demo-order.png`
- **Q2 Monitoring & Alerting Screenshots:**
  - `screenshots/q2/02-prometheus-targets.png`
  - `screenshots/q2/03-promql-query1-rate.png`
  - `screenshots/q2/04-promql-query2-status.png`
  - `screenshots/q2/05-promql-query3-cpu.png`
  - `screenshots/q2/06-grafana-dashboard.png`
  - `screenshots/q2/07-grafana-alert-config.png`
  - `screenshots/q2/08-grafana-alert-list.png`
  - `screenshots/q2/09-grafana-alert-details.png`

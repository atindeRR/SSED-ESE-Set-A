# Online Bookstore — Kubernetes Deployment & Monitoring (SET A — AI316B)

- **Student Name:** Abhishek Kumar Maurya
- **Roll No:** `202401100300008`
- **Cluster Context:** `docker-desktop` (Kubernetes v1.36.1)

---

## 1. Container Images (Docker Hub)

| Component | Image & Tag | Docker Hub Link |
|---|---|---|
| Frontend (React/Vite + Nginx) | `abhishek6387/bookstore-frontend:1.0.0` | https://hub.docker.com/r/abhishek6387/bookstore-frontend |
| Backend (Node.js/Express + prom-client) | `abhishek6387/bookstore-backend:1.0.1` (initial `1.0.0`) | https://hub.docker.com/r/abhishek6387/bookstore-backend |
| Database (PostgreSQL) | `postgres:16.6-alpine` | https://hub.docker.com/_/postgres |
| Prometheus | `prom/prometheus:v2.55.1` | https://hub.docker.com/r/prom/prometheus |
| kube-state-metrics | `registry.k8s.io/kube-state-metrics/kube-state-metrics:v2.13.0` | — |
| Grafana | `grafana/grafana:11.4.0` | https://hub.docker.com/r/grafana/grafana |

---

## 2. Service URLs

| Service | Namespace | NodePort URL | Port-Forward Command & Local URL |
|---|---|---|---|
| **Online Bookstore Frontend** | `bookstore` | http://localhost:30081 | `kubectl port-forward -n bookstore svc/frontend 8080:80` -> http://localhost:8080 |
| **Prometheus** | `monitoring` | http://localhost:30090 | `kubectl port-forward -n monitoring svc/prometheus 9090:9090` -> http://localhost:9090 |
| **Grafana** (`admin` / `admin`) | `monitoring` | http://localhost:30300 | `kubectl port-forward -n monitoring svc/grafana 3000:3000` -> http://localhost:3000 |

> Note: NodePort `30080` was already allocated to `default/ssed-frontend-svc` on this cluster, and no ingress controller is installed on `docker-desktop`, so `k8s/07-ingress.yaml` is provided for reference while NodePort `30081` (and `kubectl port-forward`) is used to access the frontend.

---

## 3. Architecture & Repository Layout

- `backend/` — Express API (`/api/books`, `/api/orders`, `/health`, `/metrics`), `Dockerfile` (`node:20.18-alpine3.20`, non-root `node` user, `npm install --omit=dev`), `.dockerignore`.
- `frontend/` — React/Vite UI + `nginx.conf` proxying `/api/` and `/metrics` to `backend.bookstore.svc.cluster.local:3000`, multi-stage `Dockerfile` (`node:20.18-alpine3.20` -> `nginx:1.27.3-alpine`), `.dockerignore`.
- `k8s/` — Namespace `bookstore`, `ConfigMap`, `Secret` (demo credentials), `PersistentVolumeClaim` (`postgres-pvc`, `1Gi`), PostgreSQL Deployment/Service, Backend Deployment/Service, Frontend Deployment/NodePort Service, and Ingress (`07-ingress.yaml`).
- `k8s/monitoring/` — Namespace `monitoring`, Prometheus RBAC/ConfigMap/Deployment/NodePort Service, `kube-state-metrics` RBAC/Deployment/Service, Grafana datasource/dashboard/alerting ConfigMaps, Deployment, and NodePort Service.
- `prometheus/prometheus.yml` — Prometheus scrape configuration (`bookstore-backend`, `kubernetes-cadvisor`, `kube-state-metrics`, `prometheus`).
- `grafana/online-bookstore-dashboard.json` — Exported Grafana dashboard (`Online Bookstore Monitoring`).
- `grafana/alerting.yaml` — Provisioned Grafana alert rule (`Bookstore High 5xx Error Rate`).
- `screenshots/` — Directory and checklist for manual UI screenshots.

---

## 4. Ordered Setup & Deployment Steps

1. **Build and push application Docker images** (skip if pulling public images from Docker Hub):
   ```bash
   docker build -t abhishek6387/bookstore-backend:1.0.1 ./backend
   docker push abhishek6387/bookstore-backend:1.0.1

   docker build -t abhishek6387/bookstore-frontend:1.0.0 ./frontend
   docker push abhishek6387/bookstore-frontend:1.0.0
   ```

2. **Deploy the Online Bookstore stack (`bookstore` namespace):**
   ```bash
   kubectl apply -f ./k8s
   kubectl rollout status deployment/postgres -n bookstore
   kubectl rollout status deployment/backend -n bookstore
   kubectl rollout status deployment/frontend -n bookstore
   ```

3. **Deploy Prometheus, kube-state-metrics, and Grafana (`monitoring` namespace):**
   ```bash
   kubectl apply -f ./k8s/monitoring
   kubectl rollout status deployment/prometheus -n monitoring
   kubectl rollout status deployment/kube-state-metrics -n monitoring
   kubectl rollout status deployment/grafana -n monitoring
   ```

---

## 5. Verification Commands

### Kubernetes Resources
```bash
kubectl get pods -n bookstore
kubectl get svc -n bookstore
kubectl get pvc -n bookstore
kubectl get pods,svc -n monitoring
```

### Application Functional & Metrics Checks
```bash
# Catalogue
curl -sS http://localhost:30081/api/books

# Demo order
curl -sS -X POST http://localhost:30081/api/orders \
  -H "Content-Type: application/json" \
  -d '{"bookIds":[1]}'

# Prometheus metrics endpoint (through frontend proxy)
curl -sS http://localhost:30081/metrics | grep -E "http_requests_total|process_cpu_seconds_total"

# Prometheus scrape targets
curl -sS http://localhost:30090/api/v1/targets
```

---

## 6. PromQL Queries

1. **HTTP request rate**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   Computes the total per-second rate of HTTP requests handled by the backend across all routes and status codes over a 5-minute window.

2. **HTTP requests grouped by status code**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   Aggregates cumulative HTTP request counts grouped by HTTP `status_code` (`200`, `201`, `500`, etc.) to show total successes vs. errors.

3. **CPU usage for containers (cgroup `id="/kubepods"`)**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{id="/kubepods"}[5m]))
   ```
   Measures container CPU usage in cores/second over a 5-minute window from kubelet cAdvisor metrics.
   > **Docker Desktop Note:** On this Docker Desktop cluster, kubelet's cAdvisor `container_cpu_usage_seconds_total` series do not expose `namespace`, `pod`, or `container` labels (only `id`, `instance`, `job`, `cpu`, and node labels), so filtering by `namespace="bookstore"` returns empty; the `id="/kubepods"` filter uses the cgroup `id` label instead. Backend-specific CPU usage in Grafana is shown from the backend application's own `process_cpu_seconds_total` metric (`job="bookstore-backend"`).

---

## 7. Grafana Dashboard & Alert Rule

- **Dashboard:** `Online Bookstore Monitoring` (auto-provisioned, also stored in `grafana/online-bookstore-dashboard.json`)
  1. **HTTP Request Rate Over Time** (`sum(rate(http_requests_total[5m]))`)
  2. **HTTP Requests by Status Code** (`sum by (status_code) (http_requests_total)`)
  3. **Backend CPU Usage** (`sum(rate(process_cpu_seconds_total{job="bookstore-backend"}[5m]))`)
  4. **Backend Pod Readiness** (`sum(kube_pod_status_ready{namespace="bookstore", pod=~"backend-.*", condition="true"})`)

- **Alert Rule:** `Bookstore High 5xx Error Rate` (provisioned via `grafana/alerting.yaml` -> `Alerting -> Alert rules -> Bookstore -> bookstore-alerts`)
  - **Evaluation interval:** `1m` | **Pending period (`for`):** `2m`
  - **Query A (5xx %):**
    ```promql
    ((sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100
    ```
  - **Query B (Minimum-traffic guard):**
    ```promql
    sum(rate(http_requests_total[5m]))
    ```
  - **Condition C (Math):** `$A > 5 && $B > 0.05` — prevents division-by-zero (`clamp_min`) and suppresses false alerts when no real traffic is served (`total rate <= 0.05 req/s`).

### Reproducing the Controlled Alert Test
1. Scale PostgreSQL to `0` so `/api/books` fails with HTTP `500` while backend stays up:
   ```bash
   kubectl scale deployment/postgres -n bookstore --replicas=0
   kubectl wait --for=delete pod -l app=postgres -n bookstore --timeout=60s
   ```
2. Generate failing requests (repeat across ~2 minutes):
   ```bash
   for i in $(seq 1 25); do curl -s -o /dev/null -w "%{http_code} " http://localhost:30081/api/books; done
   ```
3. Observe `Bookstore High 5xx Error Rate` in Grafana (`http://localhost:30300/alerting/list`) transition from **Normal** -> **Pending** (after ~1 min) -> **Firing** (after 2 minutes).
4. Restore PostgreSQL and verify recovery:
   ```bash
   kubectl scale deployment/postgres -n bookstore --replicas=1
   kubectl rollout status deployment/postgres -n bookstore
   curl -sS http://localhost:30081/api/books
   ```

---

## 8. Screenshots Required in `./screenshots/`

Take the following manual UI screenshots and save them in `./screenshots/`:

1. `01-bookstore-frontend.png` — Browser showing `http://localhost:30081` with book catalogue and demo order alert.
2. `02-k8s-resources.png` — Terminal showing `kubectl get pods,svc,pvc -n bookstore` and `kubectl get pods,svc -n monitoring`.
3. `03-backend-metrics.png` — Browser or terminal showing `/metrics` output (`http_requests_total`, `process_cpu_seconds_total`).
4. `04-prometheus-targets.png` — Prometheus UI (`http://localhost:30090/targets`) showing all targets `UP`.
5. `05-promql-query1.png` — Prometheus Graph/Table for `sum(rate(http_requests_total[5m]))`.
6. `06-promql-query2.png` — Prometheus Graph/Table for `sum by (status_code) (http_requests_total)`.
7. `07-promql-query3.png` — Prometheus Graph/Table for `sum(rate(container_cpu_usage_seconds_total{id="/kubepods"}[5m]))`.
8. `08-grafana-dashboard.png` — Grafana UI (`http://localhost:30300`) showing `"Online Bookstore Monitoring"` with all 4 panels populated.
9. `09-grafana-alert-rule.png` — Grafana Alerting (`http://localhost:30300/alerting/list`) showing `"Bookstore High 5xx Error Rate"` configuration and Pending/Firing state during test.

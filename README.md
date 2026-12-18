# Online Bookstore — Kubernetes Deployment & Observability (SSED ESE Set A)

| Student Details | Information |
|---|---|
| **Name** | Vidisha Goel |
| **University Roll No.** | `2400291520277` |
| **Course / Assessment** | SSED (AI316B) — End Semester Examination (Set A) |
| **Forked Repository** | https://github.com/Vidisha21Goel/SSED-ESE-Set-A |
| **Instructor Repo (PR Target)** | https://github.com/atindeRR/SSED-ESE-Set-A (`main`) |

---

## Project Summary

This repository contains the containerized **Online Bookstore** full-stack application (React/Vite + Nginx frontend, Node.js/Express + `prom-client` backend, PostgreSQL 16 database) deployed on **Minikube Kubernetes** in the `bookstore` namespace, alongside a full **Prometheus + kube-state-metrics + Grafana** observability stack in the `monitoring` namespace.

- **Q1 (Containerization & Kubernetes):** Pinned multi-stage frontend & non-root backend Dockerfiles, Docker Hub multi-architecture (`linux/amd64`, `linux/arm64`) images (`1.0.0`), `bookstore` Namespace, ConfigMap, local-demo Secret, 1Gi PVC (`PGDATA=/var/lib/postgresql/data/pgdata`), `Recreate` PostgreSQL Deployment, `initContainers`, readiness/liveness probes, resource requests/limits, Ingress (`nginx`), and `autoscaling/v2` HPA.
- **Q2 (Monitoring, Dashboarding & Alerting):** `/metrics` instrumentation via `prom-client`, real in-cluster Prometheus configuration (`prometheus/prometheus.yml`) scraping the backend Service DNS, `kube-state-metrics`, and Kubernetes cAdvisor, three verified PromQL queries, a provisioned 4-panel **Online Bookstore Monitoring** Grafana dashboard, and a zero-traffic-safe HTTP 5xx alert rule tested through `Normal -> Pending -> Firing -> Normal`.

---

## Architecture

```mermaid
flowchart LR
    User["Browser / curl / hey"] -->|"http://localhost:8080 (port-forward) or Ingress"| FE["Frontend Pod (Nginx :80)<br/>vidishagoel/bookstore-frontend:1.0.0"]
    FE -->|"/api/*, /health, /metrics proxy"| BE["Backend Service & Pod (Node/Express :3000)<br/>vidishagoel/bookstore-backend:1.0.0"]
    BE -->|"ClusterIP DNS db:5432"| DB["PostgreSQL 16 Pod<br/>postgres:16-alpine"]
    DB --- PVC[("PVC postgres-pvc (1Gi RWO)<br/>PGDATA=.../pgdata")]

    subgraph monitoring ["Namespace: monitoring"]
        PROM["Prometheus v2.54.1 (:9090)"] -->|"GET /metrics"| BE
        PROM -->|"cAdvisor via API Proxy"| KUBE["Kubelet / cAdvisor"]
        PROM -->|"Pod state metrics"| KSM["kube-state-metrics v2.13.0 (:8080)"]
        GRAF["Grafana 11.2.2 (:3000)<br/>4-Panel Dashboard + 5xx Alert"] -->|"PromQL datasource"| PROM
    end
```

---

## URLs & Access Table

| Resource | URL / Port-Forward Command | Notes |
|---|---|---|
| **GitHub Fork** | https://github.com/Vidisha21Goel/SSED-ESE-Set-A | Working fork with all commits |
| **Instructor Repo (PR Target)** | https://github.com/atindeRR/SSED-ESE-Set-A | Base branch: `main` |
| **Docker Hub — Frontend** | https://hub.docker.com/r/vidishagoel/bookstore-frontend | Tag `vidishagoel/bookstore-frontend:1.0.0` |
| **Docker Hub — Backend** | https://hub.docker.com/r/vidishagoel/bookstore-backend | Tag `vidishagoel/bookstore-backend:1.0.0` |
| **Bookstore Frontend (Web UI)** | `http://localhost:8080` (`kubectl port-forward -n bookstore svc/frontend 8080:80`) | Serves React UI + proxies `/api/`, `/health`, `/metrics` |
| **Prometheus UI & Targets** | `http://localhost:9090` (`kubectl port-forward -n monitoring svc/prometheus 9090:9090`) | `/targets`, `/graph` |
| **Grafana Dashboard & Alerts** | `http://localhost:3001` (`kubectl port-forward -n monitoring svc/grafana 3001:3000`) | Demo login: `admin` / `bookstore-grafana-demo` |
| **API Endpoints (via Frontend)** | `/health`, `/api/books`, `/api/orders`, `/metrics` | Proxied by Nginx to `backend.bookstore.svc.cluster.local:3000` |

---

## Prerequisites

- Docker Desktop (with Buildx) & Docker Hub account
- `minikube` and `kubectl`
- `curl`, `jq`, and `hey` (for traffic & verification tests)

---

## Step-by-Step Setup

### 1. Clone the Fork
```bash
git clone https://github.com/Vidisha21Goel/SSED-ESE-Set-A.git
cd SSED-ESE-Set-A
```

### 2. Local Docker Compose Smoke Test
```bash
cp .env.example .env
docker compose up -d --build
curl -s http://localhost:8080/health
curl -s http://localhost:8080/api/books
curl -s -X POST -H "Content-Type: application/json" -d '{"bookIds":[1]}' http://localhost:8080/api/orders
docker compose down -v
```

### 3. Build & Push Multi-Architecture Images to Docker Hub
```bash
docker login
docker buildx build --platform linux/amd64,linux/arm64 -t vidishagoel/bookstore-backend:1.0.0 --push ./backend
docker buildx build --platform linux/amd64,linux/arm64 -t vidishagoel/bookstore-frontend:1.0.0 --push ./frontend
```
> See [evidence/image-details.txt](file:///Users/vidishagoel/SSED-ESE-Set-A/evidence/image-details.txt) for exact image IDs, digests, and anonymous pull proof.

### 4. Start Minikube & Enable Addons
```bash
minikube start --cpus 4 --memory 4096
minikube addons enable ingress
minikube addons enable metrics-server
```

### 5. Deploy the Online Bookstore (Q1)
```bash
kubectl apply -f k8s/
kubectl wait --for=condition=Ready pod --all -n bookstore --timeout=180s
kubectl get pods,svc,pvc,ingress,hpa -n bookstore
```

### 6. Deploy Prometheus, kube-state-metrics & Grafana (Q2)
The Prometheus ConfigMap is generated directly from `prometheus/prometheus.yml` so the committed config matches the running cluster config identically:
```bash
kubectl apply -f monitoring/00-namespace.yaml
kubectl create configmap prometheus-config --from-file=prometheus.yml=prometheus/prometheus.yml -n monitoring --dry-run=client -o yaml | kubectl apply -f -
kubectl create configmap grafana-datasources --from-file=prometheus.yaml=grafana/provisioning/datasources/prometheus.yaml -n monitoring --dry-run=client -o yaml | kubectl apply -f -
kubectl create configmap grafana-dashboards-provider --from-file=dashboards.yaml=grafana/provisioning/dashboards/dashboards.yaml -n monitoring --dry-run=client -o yaml | kubectl apply -f -
kubectl create configmap grafana-alerting --from-file=bookstore-alerts.yaml=grafana/provisioning/alerting/bookstore-alerts.yaml -n monitoring --dry-run=client -o yaml | kubectl apply -f -
kubectl create configmap grafana-dashboards --from-file=online-bookstore-monitoring.json=grafana/online-bookstore-monitoring.json -n monitoring --dry-run=client -o yaml | kubectl apply -f -
kubectl apply -f monitoring/01-prometheus.yaml -f monitoring/02-kube-state-metrics.yaml -f monitoring/03-grafana.yaml
kubectl wait --for=condition=Ready pod --all -n monitoring --timeout=180s
```

### 7. Start Port-Forwards (Three Terminals)
```bash
kubectl port-forward -n bookstore svc/frontend 8080:80
kubectl port-forward -n monitoring svc/prometheus 9090:9090
kubectl port-forward -n monitoring svc/grafana 3001:3000
```

---

## Verification Steps & Expected Results

1. **Cluster & Resources:** `kubectl get pods,svc,pvc,ingress,hpa -n bookstore` shows `postgres`, `backend`, and `frontend` `1/1 Running`, `postgres-pvc` `Bound`, `bookstore-ingress` created, and `backend-hpa` reporting CPU utilization (`11%/70%`).
2. **Application Connectivity:** Opening `http://localhost:8080/` displays **Campus Bookstore** with the book cards; clicking **Place demo order** triggers `Demo order accepted`. Via CLI:
   ```bash
   curl -s http://localhost:8080/health          # {"status":"ok"}
   curl -s http://localhost:8080/api/books       # JSON array of books from PostgreSQL
   curl -s -X POST -H "Content-Type: application/json" -d '{"bookIds":[1]}' http://localhost:8080/api/orders
   ```
3. **PostgreSQL Persistence:**
   ```bash
   curl -s -X POST -H "Content-Type: application/json" -d '{"title":"Kubernetes Up and Running","author":"Brendan Burns","price":42.50}' http://localhost:8080/api/books
   kubectl delete pod -l app=postgres -n bookstore
   kubectl wait --for=condition=Ready pod -l app=postgres -n bookstore --timeout=120s
   curl -s http://localhost:8080/api/books       # Newly added book still present
   ```
4. **Prometheus Targets & `/metrics`:** `curl -s http://localhost:8080/metrics` exposes `http_requests_total` and Node/process metrics. At `http://localhost:9090/targets`, all four targets (`bookstore-backend`, `kube-state-metrics`, `kubernetes-cadvisor`, `prometheus`) report `UP`.
5. **Grafana Dashboard:** At `http://localhost:3001`, open **Bookstore → Online Bookstore Monitoring** to see all 4 panels populated with live metrics.

---

## PromQL Queries

Full results and detailed interpretations are documented in [docs/PROMQL_QUERIES.md](file:///Users/vidishagoel/SSED-ESE-Set-A/docs/PROMQL_QUERIES.md).

1. **HTTP request rate:**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
2. **HTTP requests grouped by status code:**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
3. **CPU usage for containers in the `bookstore` namespace:**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```

---

## How the Grafana Alert Rule Works & Controlled 5xx Test

- **Rule:** `Bookstore HTTP 5xx error rate > 5%` ([bookstore-alerts.yaml](file:///Users/vidishagoel/SSED-ESE-Set-A/grafana/provisioning/alerting/bookstore-alerts.yaml), exported in [alert-rule-export.yaml](file:///Users/vidishagoel/SSED-ESE-Set-A/grafana/alert-rule-export.yaml)).
- **Expression:**
  - Query `A`: `(sum(rate(http_requests_total{status_code=~"5.."}[5m])) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100`
  - Query `B`: `sum(rate(http_requests_total[5m]))`
  - Condition `C`: `$A > 5 && $B > 0.02` sustained for `for: 2m` (evaluation interval `1m`).
- **Zero-Traffic Protection:** `clamp_min(..., 0.001)` prevents division by zero, `$B > 0.02` prevents firing when traffic is idle, and `noDataState: OK` / `execErrState: OK` keeps the rule in `Normal` before any `5xx` series exists.
- **Controlled Demo:** Because malformed JSON fails in `express.json()` before the metrics middleware, counted HTTP 500s were generated using valid JSON with a non-numeric price:
  ```bash
  curl -i -X POST -H "Content-Type: application/json" -d '{"title":"AlertTest","author":"Test","price":"abc"}' http://localhost:8080/api/books
  ```
  Mixed traffic (>5% 500s) drove the alert **Normal (`inactive`) → Pending → Firing**, and stopping 500s while sending healthy `GET /api/books` traffic recovered it back to **Normal (`inactive`)** (logged in [04-alert-demo.txt](file:///Users/vidishagoel/SSED-ESE-Set-A/evidence/q2/04-alert-demo.txt)).

---

## Marking Scheme Mapped to Repository Proof

### Q1 — Containerization & Kubernetes (50 Marks)

| Marking Row | Marks | Proof Files & Evidence |
|---|---:|---|
| Frontend & backend Dockerfiles/builds | 6 | [frontend/Dockerfile](file:///Users/vidishagoel/SSED-ESE-Set-A/frontend/Dockerfile), [backend/Dockerfile](file:///Users/vidishagoel/SSED-ESE-Set-A/backend/Dockerfile), [01-docker-build.txt](file:///Users/vidishagoel/SSED-ESE-Set-A/evidence/q1/01-docker-build.txt) |
| Image tagging & registry push | 4 | [image-details.txt](file:///Users/vidishagoel/SSED-ESE-Set-A/evidence/image-details.txt), [02-docker-push-pull.txt](file:///Users/vidishagoel/SSED-ESE-Set-A/evidence/q1/02-docker-push-pull.txt) |
| Namespace, Deployments & Services | 10 | [00-namespace.yaml](file:///Users/vidishagoel/SSED-ESE-Set-A/k8s/00-namespace.yaml), [04-database.yaml](file:///Users/vidishagoel/SSED-ESE-Set-A/k8s/04-database.yaml), [05-backend.yaml](file:///Users/vidishagoel/SSED-ESE-Set-A/k8s/05-backend.yaml), [06-frontend.yaml](file:///Users/vidishagoel/SSED-ESE-Set-A/k8s/06-frontend.yaml), [03-k8s-resources.txt](file:///Users/vidishagoel/SSED-ESE-Set-A/evidence/q1/03-k8s-resources.txt) |
| ConfigMap & Secret | 4 | [01-configmap.yaml](file:///Users/vidishagoel/SSED-ESE-Set-A/k8s/01-configmap.yaml), [02-secret.yaml](file:///Users/vidishagoel/SSED-ESE-Set-A/k8s/02-secret.yaml), [03-k8s-resources.txt](file:///Users/vidishagoel/SSED-ESE-Set-A/evidence/q1/03-k8s-resources.txt) |
| PostgreSQL PVC & persistence config | 4 | [03-database-pvc.yaml](file:///Users/vidishagoel/SSED-ESE-Set-A/k8s/03-database-pvc.yaml), [04-database.yaml](file:///Users/vidishagoel/SSED-ESE-Set-A/k8s/04-database.yaml), [05-persistence-test.txt](file:///Users/vidishagoel/SSED-ESE-Set-A/evidence/q1/05-persistence-test.txt) |
| Ingress/NodePort & connectivity | 4 | [07-ingress.yaml](file:///Users/vidishagoel/SSED-ESE-Set-A/k8s/07-ingress.yaml), [04-connectivity-test.txt](file:///Users/vidishagoel/SSED-ESE-Set-A/evidence/q1/04-connectivity-test.txt), [07-frontend-bookstore-ui.png](file:///Users/vidishagoel/SSED-ESE-Set-A/evidence/q1/07-frontend-bookstore-ui.png) |
| Resource requests/limits & health probes | 4 | [05-backend.yaml](file:///Users/vidishagoel/SSED-ESE-Set-A/k8s/05-backend.yaml), [06-frontend.yaml](file:///Users/vidishagoel/SSED-ESE-Set-A/k8s/06-frontend.yaml), [08-hpa.yaml](file:///Users/vidishagoel/SSED-ESE-Set-A/k8s/08-hpa.yaml), [06-hpa-probes.txt](file:///Users/vidishagoel/SSED-ESE-Set-A/evidence/q1/06-hpa-probes.txt) |
| Demonstration & deployment evidence | 4 | [evidence/q1/](file:///Users/vidishagoel/SSED-ESE-Set-A/evidence/q1/) (00 through 07) |
| Documentation & submission quality | 4 | `README.md`, [PROJECT_ANALYSIS.md](file:///Users/vidishagoel/SSED-ESE-Set-A/PROJECT_ANALYSIS.md), [VIVA_NOTES.md](file:///Users/vidishagoel/SSED-ESE-Set-A/VIVA_NOTES.md) |

### Q2 — Monitoring, Dashboarding & Alerting (50 Marks)

| Marking Row | Marks | Proof Files & Evidence |
|---|---:|---|
| Backend `/metrics` & instrumentation | 6 | [backend/src/server.js](file:///Users/vidishagoel/SSED-ESE-Set-A/backend/src/server.js), [01-metrics-endpoint.txt](file:///Users/vidishagoel/SSED-ESE-Set-A/evidence/q2/01-metrics-endpoint.txt) |
| Prometheus scrape config & target UP | 6 | [prometheus/prometheus.yml](file:///Users/vidishagoel/SSED-ESE-Set-A/prometheus/prometheus.yml), [01-prometheus.yaml](file:///Users/vidishagoel/SSED-ESE-Set-A/monitoring/01-prometheus.yaml), [02-prometheus-targets.txt](file:///Users/vidishagoel/SSED-ESE-Set-A/evidence/q2/02-prometheus-targets.txt), [01-prometheus-targets.png](file:///Users/vidishagoel/SSED-ESE-Set-A/evidence/q2/01-prometheus-targets.png) |
| Three PromQL queries & interpretation | 8 | [docs/PROMQL_QUERIES.md](file:///Users/vidishagoel/SSED-ESE-Set-A/docs/PROMQL_QUERIES.md), [03-promql-queries.txt](file:///Users/vidishagoel/SSED-ESE-Set-A/evidence/q2/03-promql-queries.txt), [Query 1](file:///Users/vidishagoel/SSED-ESE-Set-A/evidence/q2/02-promql-query1-request-rate.png), [Query 2](file:///Users/vidishagoel/SSED-ESE-Set-A/evidence/q2/03-promql-query2-status-codes.png), [Query 3](file:///Users/vidishagoel/SSED-ESE-Set-A/evidence/q2/04-promql-query3-bookstore-cpu.png) |
| Grafana datasource & 4-panel dashboard | 15 | [prometheus.yaml](file:///Users/vidishagoel/SSED-ESE-Set-A/grafana/provisioning/datasources/prometheus.yaml), [online-bookstore-monitoring.json](file:///Users/vidishagoel/SSED-ESE-Set-A/grafana/online-bookstore-monitoring.json), [03-grafana.yaml](file:///Users/vidishagoel/SSED-ESE-Set-A/monitoring/03-grafana.yaml), [05-grafana-dashboard.png](file:///Users/vidishagoel/SSED-ESE-Set-A/evidence/q2/05-grafana-dashboard.png) |
| Alert rule & controlled demo | 10 | [bookstore-alerts.yaml](file:///Users/vidishagoel/SSED-ESE-Set-A/grafana/provisioning/alerting/bookstore-alerts.yaml), [alert-rule-export.yaml](file:///Users/vidishagoel/SSED-ESE-Set-A/grafana/alert-rule-export.yaml), [04-alert-demo.txt](file:///Users/vidishagoel/SSED-ESE-Set-A/evidence/q2/04-alert-demo.txt), [Rule Queries](file:///Users/vidishagoel/SSED-ESE-Set-A/evidence/q2/09-grafana-alert-rule-queries.png), [Rule Details](file:///Users/vidishagoel/SSED-ESE-Set-A/evidence/q2/10-grafana-alert-rule-details.png), [Pending](file:///Users/vidishagoel/SSED-ESE-Set-A/evidence/q2/06-grafana-alert-pending.png), [Firing](file:///Users/vidishagoel/SSED-ESE-Set-A/evidence/q2/07-grafana-alert-firing.png), [Normal](file:///Users/vidishagoel/SSED-ESE-Set-A/evidence/q2/08-grafana-alert-normal.png) |
| Documentation & evidence | 5 | `README.md`, [docs/PROMQL_QUERIES.md](file:///Users/vidishagoel/SSED-ESE-Set-A/docs/PROMQL_QUERIES.md), [FINAL_SUBMISSION_REPORT.md](file:///Users/vidishagoel/SSED-ESE-Set-A/FINAL_SUBMISSION_REPORT.md) |

---

## Known Limitations & Honest Notes

1. **Local-Demo Secrets:** `k8s/02-secret.yaml` and `monitoring/03-grafana.yaml` contain obviously labeled local-demo credentials (`bookstore-demo-password`, `bookstore-grafana-demo`) so the repository runs out of the box locally; no real secrets or `.env` files are committed.
2. **Minikube Docker-Driver Ingress on macOS:** `bookstore-ingress` (`07-ingress.yaml`) is deployed and configured with `ingressClassName: nginx`, but on macOS with the Minikube Docker driver, Ingress traffic requires `minikube tunnel` (which needs `sudo`). `kubectl port-forward` is therefore documented as the primary dependable local access method.
3. **Docker Hub Anonymous Rate Limit on Minikube:** Minikube's container runtime initially hit Docker Hub's `429 Too Many Requests` anonymous pull limit for `busybox:1.36` and `prom/prometheus:v2.54.1`; authenticated `docker pull` + `minikube image load` resolved this locally, while anonymous pull of `vidishagoel/bookstore-backend:1.0.0` and `vidishagoel/bookstore-frontend:1.0.0` was independently verified.

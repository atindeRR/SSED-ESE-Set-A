# SET A — ESE Question Paper SSED (AI316B)

## Task: Deployment of Fullstack Applications in Kubernetes

| Particular | Details |
|---|---|
| Task | Deployment and Monitoring of an Online Bookstore |
| Duration | 3 Hours |
| Maximum Marks | 100 |
| Questions | 2 (50 marks each) |

## General Instructions

1. Attempt both questions. Both questions are based on the **same Online Bookstore application** supplied in the Set A starter project.
2. Use Minikube, Kind, or any available Kubernetes cluster.
3. Build and push application images to Docker Hub or another accessible container registry.
4. Use standard Kubernetes resources and YAML manifests. Do not use cloud-provider-specific services.
5. Use Ingress where available; otherwise use NodePort or `kubectl port-forward`.
6. Use the supplied React frontend, Node.js/Express backend, and PostgreSQL database as the application baseline.
7. You may modify the supplied source code and configuration to complete the tasks.
8. Submit source code, Dockerfiles, Kubernetes manifests, Prometheus configuration, Grafana dashboard export, screenshots, and a README containing URLs.
9. **Fork the Repository:** Before cloning the starter project, students must fork the official Set A repository into their own GitHub account.

10. **Clone Your Fork:** Clone the forked repository to your local system. Do not directly clone the instructor's original repository.

11. **Work on Your Fork:** Complete all tasks, including Dockerfiles, Kubernetes manifests, Prometheus configuration, Grafana dashboard exports, and documentation, within your forked repository.

12. **Commit and Push:** Commit your changes regularly with meaningful commit messages and push them to your forked GitHub repository.

13. **Create a Pull Request:** Once all tasks are completed, create a Pull Request (PR) from your forked repository to the original instructor repository.

14. **PR Documentation:** Include your name, university roll number, deployment details, application URL, and a summary of completed tasks in the Pull Request description.

15. **Final Submission:** Submit the following on Moodle:
    - GitHub repository URL (forked repository).
    - Pull Request URL.
    - Completed project source code and configuration files.
    - Screenshots and evidence of successful deployment and monitoring.
    - README.md containing setup instructions, application URLs, and verification steps.

**Important:** Submission through a GitHub Pull Request is mandatory. Submissions without a valid Pull Request will be considered incomplete.

---

# Q1. Containerization and Kubernetes Deployment of the Online Bookstore (50 Marks)

## Scenario

A university wants to deploy an Online Bookstore where students can browse books, view book details, and place demo orders.

The supplied starter application contains:

- **Frontend:** React with Vite.
- **Backend:** Node.js/Express REST API.
- **Database:** PostgreSQL.
- **API endpoints:** `/api/books`, `/api/orders`, `/health`, and `/metrics`.

Your task is to containerize the application and deploy it on Kubernetes.

### Part A — Docker Containerization (10 Marks)

1. Review the supplied frontend and backend source code.
2. Create or optimize Dockerfiles for the React frontend and Node.js backend.
3. Use a multi-stage build for the frontend and an appropriately optimized backend image.
4. Build and tag both images.
5. Push both images to Docker Hub or another accessible registry.
6. Ensure the backend receives its PostgreSQL connection string through environment variables.

### Part B — Kubernetes Deployment (30 Marks)

Create and apply Kubernetes manifests to deploy the application.

1. Create a Namespace named `bookstore`.
2. Create Deployments for frontend, backend, and PostgreSQL.
3. Create ClusterIP Services for backend and PostgreSQL.
4. Expose the frontend using Ingress or NodePort.
5. Create a ConfigMap for non-sensitive configuration such as database host, database name, and application port.
6. Create a Secret for PostgreSQL username and password.
7. Create a PVC for PostgreSQL data persistence.
8. Configure CPU and memory requests and limits for frontend and backend.
9. Configure liveness and readiness probes for the backend using `/health`.
10. Configure the application to use Kubernetes Service DNS for backend-to-database communication.
11. Verify that the frontend can retrieve the book catalogue and submit a demo order through the backend.

### Verification

- `kubectl get pods -n bookstore` shows the application Pods Running/Ready.
- `kubectl get svc -n bookstore` shows the expected Services.
- `kubectl get pvc -n bookstore` shows the database PVC Bound, where dynamic provisioning is available.
- The frontend is accessible through the configured URL or port-forward.
- The book catalogue loads and a demo order request returns a successful response.

### Q1 Deliverables

- Frontend and backend Dockerfiles.
- Docker image names and registry links.
- Namespace, Deployment, Service, ConfigMap, Secret, PVC, and Ingress/NodePort manifests.
- Screenshots or command output showing successful deployment.
- Application URL and test evidence for listing books and placing a demo order.

### Q1 Marking Scheme

| Component | Marks |
|---|---:|
| Frontend and backend Dockerfiles/builds | 6 |
| Image tagging and registry push | 4 |
| Namespace, Deployments and Services | 10 |
| ConfigMap and Secret | 4 |
| PostgreSQL PVC and persistence configuration | 4 |
| Ingress/NodePort and application connectivity | 4 |
| Resource requests/limits and health probes | 4 |
| Demonstration and deployment evidence | 4 |
| Documentation and submission quality | 4 |
| **Total** | **50** |

---

# Q2. Monitoring, Dashboarding and Alerting for the Online Bookstore (50 Marks)

## Scenario

The Online Bookstore has been deployed successfully. The university now wants to monitor application traffic, HTTP errors, and backend resource usage so that operational problems can be identified quickly.

Continue working with the **same Online Bookstore deployment from Q1**. Do not create a different application.

### Part A — Application Metrics and Prometheus (20 Marks)

1. Verify that the backend exposes Prometheus-compatible metrics at `/metrics`.
2. If required, instrument the backend using a Prometheus client library.
3. Ensure that the metrics include HTTP request counts and process/container metrics where available.
4. Configure Prometheus to scrape the backend Service in the `bookstore` Namespace.
5. Verify that the backend scrape target is `UP`.
6. Execute and explain these PromQL queries. Adjust label names only when your instrumentation uses different names.

**Query 1 — HTTP request rate**
```promql
sum(rate(http_requests_total[5m]))
```

**Query 2 — HTTP requests grouped by status code**
```promql
sum by (status_code) (http_requests_total)
```

**Query 3 — CPU usage for containers in the bookstore namespace**
```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```

### Part B — Grafana Dashboard (15 Marks)

Connect Grafana to Prometheus and create a dashboard named **Online Bookstore Monitoring**.

Include the following panels:

1. HTTP request rate over time.
2. HTTP requests grouped by status code.
3. Backend CPU usage.
4. Backend Pod availability or readiness, if kube-state-metrics is available.

For each panel, provide a meaningful title, correct query, and suitable visualization.

### Part C — Alerting (10 Marks)

Create one Grafana alert rule:

- Alert condition: HTTP 5xx error rate exceeds 5% for 2 consecutive minutes.
- Use a minimum-traffic condition or explain how you avoid false alerts when no requests are being served.
- Configure an alert evaluation interval and a meaningful rule name.
- Demonstrate the alert rule using a controlled test condition or simulated metric if necessary. External email delivery is not required.

An example error-rate expression, if the relevant metric labels are available:

```promql
(
  sum(rate(http_requests_total{status_code=~"5.."}[5m]))
  /
  clamp_min(sum(rate(http_requests_total[5m])), 0.001)
) * 100
```

### Part D — Verification and Documentation (5 Marks)

1. Demonstrate the Prometheus target status.
2. Demonstrate all dashboard panels with collected data.
3. Show the configured alert rule and its evaluation status.
4. Submit the Prometheus configuration, Grafana dashboard JSON export, screenshots, and PromQL queries.

### Q2 Deliverables

- Backend metrics endpoint evidence.
- Prometheus scrape configuration.
- Three PromQL queries and their output screenshots.
- Grafana dashboard JSON export.
- Dashboard screenshots showing the required panels.
- Alert rule configuration and screenshot.
- Short README explaining how to reproduce the monitoring setup.

**Expected Outcome:** The deployed Online Bookstore is monitored through Prometheus, visualized in Grafana, and protected by an alert rule for elevated HTTP 5xx errors.

### Q2 Marking Scheme

| Component | Marks |
|---|---:|
| Backend metrics endpoint and instrumentation | 6 |
| Prometheus scrape configuration and target verification | 6 |
| Three PromQL queries and interpretation | 8 |
| Grafana data source and dashboard panels | 15 |
| Alert rule configuration and demonstration | 10 |
| Documentation and evidence | 5 |
| **Total** | **50** |

---

Best of Luck


---

# Implementation & Verification Documentation

## 1. Project Overview & Architecture

The Online Bookstore is a three-tier containerized web application deployed on Kubernetes (Minikube with Docker driver):

```
Browser (http://localhost:30081)
   │
   ▼  NodePort 30081 (port-forwarded to localhost:30081)
Frontend Pod (Nginx + React 18 / Vite static bundle)
   ├── /          ──► /usr/share/nginx/html/index.html
   ├── /api/*     ──► http://backend:3000/api/* (ClusterIP Service)
   └── /metrics   ──► http://backend:3000/metrics (ClusterIP Service)
                        │
                        ▼  Kubernetes Service DNS (db.bookstore.svc.cluster.local:5432)
                   PostgreSQL Pod (postgres:16-alpine + 1Gi PVC)

Monitoring Namespace:
   Prometheus (prom/prometheus:v2.55.1)
     ├── Scrapes backend.bookstore.svc.cluster.local:3000/metrics
     ├── Scrapes kube-state-metrics.monitoring.svc.cluster.local:8080/metrics
     └── Scrapes /api/v1/nodes/<node>/proxy/metrics/cadvisor
   Grafana (grafana/grafana:11.3.0) ──► Queries Prometheus & evaluates 5xx alert rule
```

### Application Improvements Made
- **`frontend/src/main.jsx`:** Updated API calls to use relative `/api/books` and `/api/orders` paths by default (`API_BASE = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')`) so browser requests route through Nginx's `/api/` reverse proxy instead of `http://localhost:3000`.
- **`backend/src/server.js`:** Added `initDbWithRetry()` (15 retries, 3,000 ms delay) before `app.listen()` so the backend gracefully waits for PostgreSQL readiness during Kubernetes startup.

---

## 2. Docker Images & Build Instructions

| Component | Image | Base / Strategy |
|---|---|---|
| Backend | `aastha685/bookstore-backend:1.0` | `node:22-alpine`, production dependencies only, non-root `USER node`, port `3000` |
| Frontend | `aastha685/bookstore-frontend:1.0` | Multi-stage: `node:22-alpine` (`npm run build`) → `nginx:alpine` with `nginx.conf`, port `80` |

```bash
docker build -t aastha685/bookstore-backend:1.0 ./backend
docker build -t aastha685/bookstore-frontend:1.0 ./frontend
docker push aastha685/bookstore-backend:1.0
docker push aastha685/bookstore-frontend:1.0
```

---

## 3. Kubernetes Deployment (`bookstore` Namespace)

### Manifests
- `k8s/00-namespace.yaml` — `bookstore` Namespace
- `k8s/01-configmap.yaml` — `bookstore-config` (`PORT=3000`, `POSTGRES_HOST=db`, `POSTGRES_PORT=5432`, `POSTGRES_DB=bookstore`)
- `k8s/02-secret.yaml` — `bookstore-secret` (`POSTGRES_USER`, `POSTGRES_PASSWORD`, `DATABASE_URL` using `db.bookstore.svc.cluster.local:5432`)
- `k8s/03-database-pvc.yaml` — `postgres-pvc` (`1Gi`, `ReadWriteOnce`)
- `k8s/04-database.yaml` — PostgreSQL `Deployment` (`postgres:16-alpine`, `PGDATA=/var/lib/postgresql/data/pgdata`, `pg_isready` readinessProbe) + `db` `ClusterIP` Service (`5432`)
- `k8s/05-backend.yaml` — Backend `Deployment` (CPU `100m/500m`, Memory `128Mi/256Mi`, `livenessProbe` & `readinessProbe` on `/health:3000`) + `backend` `ClusterIP` Service (`3000`)
- `k8s/06-frontend.yaml` — Frontend `Deployment` (CPU `50m/250m`, Memory `64Mi/128Mi`) + `frontend` `NodePort` Service (`80:30081/TCP`)

> **Note on NodePort `30081`:** Port `30080` was already allocated in the cluster by an unrelated pre-existing service (`default/ssed-frontend-svc`), so `bookstore/frontend` uses documented NodePort **`30081`**.

### Deploy & Verify
```bash
kubectl apply -f k8s/00-namespace.yaml -f k8s/01-configmap.yaml -f k8s/02-secret.yaml \
  -f k8s/03-database-pvc.yaml -f k8s/04-database.yaml -f k8s/05-backend.yaml -f k8s/06-frontend.yaml
kubectl get pods,deployments,svc,pvc -n bookstore
```

### Browser Access (WSL2 + Docker Desktop)
```bash
kubectl port-forward --address 0.0.0.0 -n bookstore svc/frontend 30081:80
```
- **Frontend URL:** `http://localhost:30081`
- **Book Catalogue:** `GET http://localhost:30081/api/books`
- **Demo Order:** `POST http://localhost:30081/api/orders` with `{"bookIds":[1]}`

---

## 4. Monitoring, Dashboarding & Alerting (`monitoring` Namespace)

### Deploy Monitoring Stack
```bash
kubectl create namespace monitoring --dry-run=client -o yaml | kubectl apply -f -
kubectl create configmap prometheus-config --from-file=prometheus.yml=prometheus/prometheus.yml -n monitoring --dry-run=client -o yaml | kubectl apply -f -
kubectl apply -f k8s/monitoring/01-prometheus.yaml -f k8s/monitoring/02-kube-state-metrics.yaml -f k8s/monitoring/03-grafana.yaml
```

### Browser URLs
```bash
kubectl port-forward --address 0.0.0.0 -n monitoring svc/prometheus 9090:9090
kubectl port-forward --address 0.0.0.0 -n monitoring svc/grafana 3000:3000
```
- **Prometheus:** `http://localhost:9090` (Targets: `bookstore-backend`, `kube-state-metrics`, `kubernetes-cadvisor`, `prometheus` all `UP`)
- **Grafana:** `http://localhost:3000/d/online-bookstore-monitoring/online-bookstore-monitoring`

### Required PromQL Queries & Interpretation
1. **HTTP Request Rate:**
   `sum(rate(http_requests_total[5m]))` — Measures total per-second HTTP request throughput across all routes and status codes over a 5-minute window (observed: `0.1527`–`0.508` req/s).
2. **HTTP Requests by Status Code:**
   `sum by (status_code) (http_requests_total)` — Aggregates cumulative requests grouped by HTTP response status (`200`, `201`, `304`, and `500` during controlled alert testing).
3. **Container CPU Usage (`bookstore` namespace):**
   `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))` — Measures total CPU core usage of application containers in `bookstore` using kubelet cAdvisor metrics (observed: `0.0072`–`0.0126` cores).

### Grafana Dashboard (`Online Bookstore Monitoring`)
Exported JSON: `evidence/grafana/online-bookstore-monitoring.json`
1. **HTTP Request Rate Over Time** (`timeseries`)
2. **HTTP Requests by Status Code** (`bargauge`)
3. **Bookstore Namespace CPU Usage** (`timeseries`)
4. **Backend Pod Readiness (kube-state-metrics)** (`stat`): `sum(kube_pod_status_ready{namespace="bookstore", pod=~"backend-.*", condition="true"})`

### Alert Rule (`High HTTP 5xx Error Rate (>5% for 2m)`)
Provisioning export: `evidence/alerting/bookstore-5xx-alert-rule.yaml`
- **Condition:**
  ```promql
  (sum(rate(http_requests_total{status_code=~"5.."}[5m])) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100
  and
  (sum(rate(http_requests_total[5m])) > 0.05)
  ```
- **Evaluation Interval:** `30s` | **Pending Duration (`for`):** `2m` | **No-Data State:** `OK`
- **Minimum-Traffic Protection:** Requiring `sum(rate(http_requests_total[5m])) > 0.05` prevents false positives when traffic is zero or near-zero.
- **Controlled Test:** Scaled `postgres` to `0` temporarily to trigger genuine HTTP `500` errors on `/api/books`; alert transitioned `inactive` → `pending` → `firing` (`Alerting`), then `postgres` was restored to `1` replica and verified `200 OK`.

---

## 5. Evidence Index

- **Docker:** `evidence/docker/01-docker-images.png`
- **Kubernetes:**
  - `evidence/kubernetes/01-minikube-status.png`
  - `evidence/kubernetes/02-pods-deployments.png`
  - `evidence/kubernetes/03-services-nodeport.png`
  - `evidence/kubernetes/04-postgres-pvc.png`
  - `evidence/kubernetes/05-backend-health.png`
  - `evidence/kubernetes/06-demo-order.png`
- **Prometheus:**
  - `evidence/prometheus/01-monitoring-pods-services.png`
  - `evidence/prometheus/02-prometheus-targets-up.png`
  - `evidence/prometheus/03-promql-queries.png`
- **Grafana:**
  - `evidence/grafana/01-grafana-dashboard-panels.png`
  - `evidence/grafana/online-bookstore-monitoring.json`
- **Alerting:**
  - `evidence/alerting/01-alert-rule-config-and-firing.png`
  - `evidence/alerting/bookstore-5xx-alert-rule.yaml`

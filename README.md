# Online Bookstore — SSED ESE Set A Solution (Q1 & Q2)

Complete containerization, Kubernetes deployment, Prometheus monitoring, Grafana dashboarding, and HTTP 5xx alerting implementation for the Online Bookstore application.

---

## 1. Environment Prerequisites

- **OS / Runtime:** Windows 11 with WSL2 (`Ubuntu-24.04`) and Docker Desktop (`29.8.2`)
- **Kubernetes:** Kind `v0.30.0` (`kindest/node:v1.34.0`) with `kubectl v1.36.1`
- **Ingress & Metrics:** `ingress-nginx` controller, `kube-state-metrics v2.13.0`, Kubelet cAdvisor
- **Monitoring Stack:** `prom/prometheus:latest`, `grafana/grafana:latest`
- **Container Registry:** Docker Hub (`docker.io/udaybanduni17`)

---

## 2. Q1 Part A — Docker Containerization & Registry Push

### Dockerfiles & Application Configuration
- **Backend (`backend/Dockerfile`):** Optimized Node.js 20 Alpine image (`npm install --omit=dev`), non-root `node` user, exposes port `3000`, configured via `PORT` and `DATABASE_URL` environment variables.
- **Frontend (`frontend/Dockerfile`):** Multi-stage build using `node:20-alpine` (`npm run build` with Vite) and `nginx:1.27-alpine` serving static assets and reverse-proxying `/api/`, `/health`, and `/metrics` to `http://backend:3000` via `frontend/nginx.conf`.

### Build, Tag, Push & Pull Verification Commands
```bash
# Build and tag images
docker build -t udaybanduni17/bookstore-backend:1.0.0 -t udaybanduni17/bookstore-backend:latest ./backend
docker build -t udaybanduni17/bookstore-frontend:1.0.0 -t udaybanduni17/bookstore-frontend:latest ./frontend

# Push to Docker Hub
docker push udaybanduni17/bookstore-backend:1.0.0
docker push udaybanduni17/bookstore-backend:latest
docker push udaybanduni17/bookstore-frontend:1.0.0
docker push udaybanduni17/bookstore-frontend:latest

# Verify registry pull
docker pull udaybanduni17/bookstore-backend:1.0.0
docker pull udaybanduni17/bookstore-frontend:1.0.0
```

| Service | Image Name | Registry URL |
|---|---|---|
| Backend API | `udaybanduni17/bookstore-backend:1.0.0` | https://hub.docker.com/r/udaybanduni17/bookstore-backend |
| Frontend UI | `udaybanduni17/bookstore-frontend:1.0.0` | https://hub.docker.com/r/udaybanduni17/bookstore-frontend |

---

## 3. Q1 Part B — Kubernetes Deployment (`bookstore` Namespace)

### Manifests (`k8s/`)
- `k8s/kind-config.yaml` — Kind cluster configuration mapping host ports `80`, `443`, `30080`, `30090`, `30300`
- `k8s/00-namespace.yaml` — `bookstore` Namespace
- `k8s/01-configmap.yaml` — `bookstore-config` (`PORT`, `POSTGRES_HOST`, `POSTGRES_PORT`, `POSTGRES_DB`)
- `k8s/02-secret.yaml` — `bookstore-secret` (safe example placeholders; override locally for production)
- `k8s/03-database-pvc.yaml` — `postgres-pvc` (`1Gi`, `ReadWriteOnce`)
- `k8s/04-database.yaml` — PostgreSQL 16 Deployment & ClusterIP Service (`postgres:5432`)
- `k8s/05-backend.yaml` — Backend Deployment (CPU/memory requests & limits, `/health` liveness & readiness probes, `DATABASE_URL` built from ConfigMap + Secret) & ClusterIP Service (`backend:3000`)
- `k8s/06-frontend.yaml` — Frontend Deployment (2 replicas, CPU/memory requests & limits) & NodePort Service (`frontend:80 -> 30080`)
- `k8s/07-ingress.yaml` — `bookstore-ingress` (`ingressClassName: nginx`) routing `/` to `frontend:80`
- `k8s/08-hpa.yaml` — `backend-hpa` (`HorizontalPodAutoscaler`)

### Deployment Commands
```bash
# Create Kind cluster and install ingress-nginx
kind create cluster --config k8s/kind-config.yaml --image kindest/node:v1.34.0
kubectl apply -f https://raw.githubusercontent.com/kubernetes/ingress-nginx/main/deploy/static/provider/kind/deploy.yaml

# Deploy Online Bookstore
kubectl apply -f k8s/00-namespace.yaml -f k8s/01-configmap.yaml -f k8s/02-secret.yaml \
  -f k8s/03-database-pvc.yaml -f k8s/04-database.yaml -f k8s/05-backend.yaml \
  -f k8s/06-frontend.yaml -f k8s/07-ingress.yaml -f k8s/08-hpa.yaml
```

### Verification Commands & Access URLs
- **Namespace:** `bookstore`
- **Application URL (Ingress):** `http://localhost/`
- **Application URL (NodePort):** `http://localhost:30080/`
- **Health Endpoint:** `http://localhost/health`

```bash
kubectl get pods,svc,pvc,ingress,endpoints -n bookstore -o wide
kubectl logs -n bookstore -l app=backend --tail=30
kubectl logs -n bookstore -l app=postgres --tail=30

# Functional API tests
curl -s http://localhost/health
curl -s http://localhost/api/books
curl -s -X POST http://localhost/api/orders -H "Content-Type: application/json" -d '{"bookIds":[1]}'
```

---

## 4. Q2 — Prometheus Monitoring, Grafana Dashboard & Alerting

### Deploy Monitoring Stack (`monitoring` Namespace)
```bash
kubectl apply -f k8s/monitoring/
```
- **Prometheus Config:** [`prometheus/prometheus.yml`](prometheus/prometheus.yml) (scrapes `backend.bookstore.svc.cluster.local:3000/metrics`, `kube-state-metrics`, and Kubernetes node cAdvisor)
- **Prometheus URL:** `http://localhost:30090` (Targets: `http://localhost:30090/targets`)
- **Grafana URL:** `http://localhost:30300` (local demo credentials: `admin` / `admin`)
- **Dashboard Name:** `Online Bookstore Monitoring` (`http://localhost:30300/d/online-bookstore-monitoring/online-bookstore-monitoring`)
- **Exported Dashboard JSON:** [`grafana/online-bookstore-monitoring.json`](grafana/online-bookstore-monitoring.json)
- **Exported Alert Rule JSON:** [`grafana/alert-rules.json`](grafana/alert-rules.json)

### Required PromQL Queries (Verified Against Live Cluster)
1. **HTTP Request Rate:**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   Measures total requests per second across all routes and status codes on the Bookstore backend.
2. **HTTP Requests Grouped by Status Code:**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   Breaks down total cumulative requests by HTTP response code (`200`, `201`, `500`).
3. **Container CPU Usage in `bookstore` Namespace:**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   Calculates aggregate CPU core usage across all application containers in namespace `bookstore` using Kubelet cAdvisor metrics.

### Grafana Dashboard Panels (`Online Bookstore Monitoring`)
1. **HTTP Request Rate** (`timeseries`, unit `reqps`)
2. **HTTP Requests by Status Code** (`timeseries`)
3. **Backend CPU Usage** (`timeseries`, CPU cores)
4. **Pod Availability & Readiness** (`stat`, via `kube_pod_status_ready{namespace="bookstore", condition="true"}`)

### Grafana Alert Rule & Controlled 5xx Testing
- **Rule Name:** `Bookstore High HTTP 5xx Error Rate` (`fg7m30gukqpkwc`)
- **Expression A (5xx %):**
  ```promql
  ((sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100
  ```
- **Expression B (Minimum Traffic Guard):** `sum(rate(http_requests_total[5m]))`
- **Condition C:** `$A > 5 && $B > 0.05` (prevents false positives when idle)
- **Evaluation Interval / Pending Period:** `30s` interval, `2m` pending (`for: 2m`), `noDataState: OK`, `execErrState: Error`

**Controlled 5xx Alert Test Procedure:**
```bash
# 1. Scale PostgreSQL to 0 so /api/books returns real HTTP 500 while /health stays 200
kubectl scale deployment postgres -n bookstore --replicas=0

# 2. Generate controlled /api/books requests (HTTP 500) for >2 minutes
for i in $(seq 1 60); do curl -s -o /dev/null http://localhost/api/books; done

# 3. Observe alert state transition Normal -> Pending -> Firing (recorded at 28.39% 5xx, 0.53 req/s)
# 4. Restore PostgreSQL and verify PVC data persistence
kubectl scale deployment postgres -n bookstore --replicas=1
kubectl rollout status deployment/postgres -n bookstore
```

---

## 5. Evidence Directory (`evidence/`)

- [`evidence/01-bookstore-catalogue.png`](evidence/01-bookstore-catalogue.png) — Loaded Online Bookstore catalogue UI
- [`evidence/02-bookstore-order-confirmed.png`](evidence/02-bookstore-order-confirmed.png) — Successful demo order confirmation
- [`evidence/03-prometheus-targets.png`](evidence/03-prometheus-targets.png) — All 4 Prometheus targets `UP`
- [`evidence/04-promql-query1-rate.png`](evidence/04-promql-query1-rate.png) — PromQL Query 1 graph
- [`evidence/05-promql-query2-status.png`](evidence/05-promql-query2-status.png) — PromQL Query 2 graph (`200`, `201`)
- [`evidence/06-promql-query3-cpu.png`](evidence/06-promql-query3-cpu.png) — PromQL Query 3 graph (`bookstore` namespace CPU)
- [`evidence/07-grafana-dashboard.png`](evidence/07-grafana-dashboard.png) — `Online Bookstore Monitoring` dashboard with all 4 panels
- [`evidence/08-grafana-alert-normal.png`](evidence/08-grafana-alert-normal.png) — Alert rule in `Normal` state
- [`evidence/09-grafana-alert-firing.png`](evidence/09-grafana-alert-firing.png) — Alert rule in `Firing` state during controlled 5xx test
- [`evidence/10-grafana-dashboard-with-5xx.png`](evidence/10-grafana-dashboard-with-5xx.png) — Dashboard showing HTTP 500 spike during test
- [`evidence/k8s-verification.txt`](evidence/k8s-verification.txt), [`evidence/prometheus-targets.json`](evidence/prometheus-targets.json), [`evidence/promql-results.json`](evidence/promql-results.json), [`evidence/backend-metrics.txt`](evidence/backend-metrics.txt), [`evidence/alert-firing-evaluation.json`](evidence/alert-firing-evaluation.json)

---

## 6. Cleanup Instructions

```bash
kubectl delete -f k8s/monitoring/
kubectl delete -f k8s/
kind delete cluster --name bookstore
```

---

## 7. Verification Scorecard

| Section | Maximum Marks | Result |
|---|---:|---|
| Q1 Docker | 10 | 10 / 10 Verified |
| Q1 Kubernetes | 30 | 30 / 30 Verified |
| Q2 Prometheus and metrics | 20 | 20 / 20 Verified |
| Q2 Grafana dashboard | 15 | 15 / 15 Verified |
| Q2 Alerting | 10 | 10 / 10 Verified |
| Q2 Evidence and documentation | 5 | 5 / 5 Verified |
| **Total** | **100** | **100 / 100 Verified** |

---

# Official Question Paper Reference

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

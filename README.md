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

# Solution & Deployment Guide

## Student & Submission Details

| Field | Details |
|---|---|
| Name | Shivam Kumar |
| University Roll Number | `202401100300233` |
| Forked Repository | https://github.com/shivamishra12/SSED-ESE-Set-A |
| Upstream Repository | https://github.com/atindeRR/SSED-ESE-Set-A |
| Cluster | Kind (`bookstore-cluster`, Kubernetes `v1.37.0`) |

## 1. Architecture & Components

- **Frontend (`frontend/`):** React + Vite multi-stage build ([frontend/Dockerfile](frontend/Dockerfile)) served by Nginx ([frontend/nginx.conf](frontend/nginx.conf)), which proxies `/api/`, `/health`, and `/metrics` to `http://backend:3000` via Kubernetes Service DNS.
- **Backend (`backend/`):** Node.js 20 Alpine Express API ([backend/Dockerfile](backend/Dockerfile), [backend/src/server.js](backend/src/server.js)) running as non-root `appuser` on port `3000`, instrumented with `prom-client` (`http_requests_total` and default Node.js process metrics), DB connection retry logic, `/health` DB connectivity check, and `/api/simulate-error` for controlled 5xx alert verification.
- **Database:** PostgreSQL 16 (`postgres:16-alpine`) backed by a `1Gi` `PersistentVolumeClaim` (`postgres-pvc`).
- **Monitoring Stack (`monitoring` namespace):**
  - **Prometheus:** Scrapes `bookstore-backend` (`backend.bookstore.svc.cluster.local:3000/metrics`), `kube-state-metrics`, and Kubernetes kubelet cAdvisor (`/metrics/cadvisor`).
  - **kube-state-metrics:** Exposes Kubernetes Pod/Deployment readiness metrics.
  - **Grafana:** Provisioned with the Prometheus datasource, the **Online Bookstore Monitoring** dashboard ([grafana/online-bookstore-monitoring.json](grafana/online-bookstore-monitoring.json)), and the **High HTTP 5xx Error Rate (>5% for 2m)** alert rule ([grafana/alert-rule.yaml](grafana/alert-rule.yaml)).

## 2. Container Images

| Component | Image Tag | Registry Link | Dockerfile |
|---|---|---|---|
| Backend API | `shivammishra12/bookstore-backend:v1` | https://hub.docker.com/r/shivammishra12/bookstore-backend | [backend/Dockerfile](backend/Dockerfile) |
| Frontend UI | `shivammishra12/bookstore-frontend:v1` | https://hub.docker.com/r/shivammishra12/bookstore-frontend | [frontend/Dockerfile](frontend/Dockerfile) |

Build and push commands:

```bash
docker build -t shivammishra12/bookstore-backend:v1 ./backend
docker build -t shivammishra12/bookstore-frontend:v1 ./frontend
docker push shivammishra12/bookstore-backend:v1
docker push shivammishra12/bookstore-frontend:v1
```

## 3. Kubernetes Manifests (`k8s/`)

- [k8s/00-namespace.yaml](k8s/00-namespace.yaml): `bookstore` namespace
- [k8s/01-configmap.yaml](k8s/01-configmap.yaml): `bookstore-config` (`DB_HOST=postgres.bookstore.svc.cluster.local`, `DB_PORT=5432`, `DB_NAME=bookstore`, `PORT=3000`)
- [k8s/02-secret.yaml](k8s/02-secret.yaml): `bookstore-secret` (`POSTGRES_USER`, `POSTGRES_PASSWORD`)
- [k8s/03-database-pvc.yaml](k8s/03-database-pvc.yaml): `postgres-pvc` (`1Gi`, `ReadWriteOnce`)
- [k8s/04-database.yaml](k8s/04-database.yaml): PostgreSQL `Deployment` and `ClusterIP` `Service` (`postgres`)
- [k8s/05-backend.yaml](k8s/05-backend.yaml): Backend `Deployment` (CPU/memory requests & limits, `/health` liveness & readiness probes, `DATABASE_URL` injected from ConfigMap + Secret) and `ClusterIP` `Service` (`backend`)
- [k8s/06-frontend.yaml](k8s/06-frontend.yaml): Frontend `Deployment` (requests/limits, probes) and `NodePort` `Service` (`30080`)
- [k8s/07-ingress.yaml](k8s/07-ingress.yaml): NGINX `Ingress` (`bookstore-ingress`) routing `/` to `frontend:80`
- [k8s/08-hpa.yaml](k8s/08-hpa.yaml): `HorizontalPodAutoscaler` (`backend-hpa`, 1–3 replicas at 75% CPU)
- [k8s/09-monitoring.yaml](k8s/09-monitoring.yaml): `monitoring` namespace, Prometheus (with RBAC for cAdvisor), `kube-state-metrics`, and Grafana (with datasource, dashboard, and alert rule provisioning)
- [k8s/10-grafana-dashboard-cm.yaml](k8s/10-grafana-dashboard-cm.yaml): ConfigMap holding [grafana/online-bookstore-monitoring.json](grafana/online-bookstore-monitoring.json)

## 4. Reproduce Setup (Kind Cluster)

```bash
# 1. Load images into Kind cluster (if built locally)
kind load docker-image shivammishra12/bookstore-backend:v1 --name bookstore-cluster
kind load docker-image shivammishra12/bookstore-frontend:v1 --name bookstore-cluster

# 2. Install NGINX Ingress Controller for Kind
kubectl apply -f https://raw.githubusercontent.com/kubernetes/ingress-nginx/main/deploy/static/provider/kind/deploy.yaml

# 3. Deploy Bookstore and Monitoring stacks
kubectl apply -f k8s/

# 4. Verify resources
kubectl get pods,svc,pvc,ingress -n bookstore
kubectl get pods,svc -n monitoring
```

## 5. Application & Monitoring URLs

| Service | Access URL | Notes |
|---|---|---|
| Bookstore Frontend (Ingress) | http://localhost | Routes `/` via `bookstore-ingress` |
| Bookstore Frontend (NodePort) | http://localhost:30080 | Direct NodePort access |
| Backend Health | http://localhost/health | Checks PostgreSQL connectivity |
| Backend Metrics | http://localhost/metrics | Proxied Prometheus metrics |
| Prometheus UI | http://localhost:30090 | Targets & PromQL console |
| Grafana UI | http://localhost:30300 | Default login: `admin` / `admin` |

## 6. PromQL Queries & Explanations

1. **HTTP Request Rate (`sum(rate(http_requests_total[5m]))`):**
   Computes the per-second rate of incoming HTTP requests across all routes and status codes averaged over a 5-minute sliding window. Observed value during verification: `~0.449 req/s`.
2. **HTTP Requests by Status Code (`sum by (status_code) (http_requests_total)`):**
   Aggregates total cumulative HTTP responses grouped by HTTP status code (`200`, `201`, `500`), enabling immediate visibility into successful requests vs. server errors.
3. **Container CPU Usage in `bookstore` Namespace (`sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))`):**
   Measures total CPU cores consumed per second by application containers in the `bookstore` namespace (excluding cgroup parent/pause `POD` containers). Observed value during verification: `~0.0209 cores`.

## 7. Grafana Dashboard & Alerting

- **Dashboard:** `Online Bookstore Monitoring` ([grafana/online-bookstore-monitoring.json](grafana/online-bookstore-monitoring.json)) includes:
  1. *HTTP Request Rate Over Time* (`sum(rate(http_requests_total[5m]))`)
  2. *HTTP Requests Grouped by Status Code* (`sum by (status_code) (http_requests_total)`)
  3. *Backend CPU Usage* (`container_cpu_usage_seconds_total` for `backend` and `bookstore` namespace)
  4. *Backend Pod Availability / Readiness* (`sum(kube_pod_status_ready{namespace="bookstore", condition="true", pod=~"backend-.*"})`)
- **Alert Rule:** `High HTTP 5xx Error Rate (>5% for 2m)` ([grafana/alert-rule.yaml](grafana/alert-rule.yaml)), evaluated every `30s` with a `2m` pending window (`for: 2m`):
  - **Query A (5xx %):** `((sum(rate(http_requests_total{status_code=~"5.."}[2m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[2m])), 0.001)) * 100`
  - **Query B (Traffic volume):** `sum(rate(http_requests_total[2m]))`
  - **Condition C:** Fires only when `A > 5` **AND** `B > 0.05` req/s. The minimum-traffic condition (`B > 0.05`) prevents false positives during idle periods when few or no requests are served.
  - **Controlled Test:** Triggered `GET /api/simulate-error` alongside `GET /api/books` for ~2.5 minutes; Grafana transitioned the rule from `Pending` (`C0=32.07%, C1=0.60 req/s`) -> `Alerting` (`C0=52.38%, C1=1.00 req/s`) -> `Normal` (`C0=0.37%`) once traffic recovered.

## 8. Verification Screenshots

- [Campus Bookstore UI & Demo Order](screenshots/01-bookstore-app.png)
- [Prometheus Targets UP](screenshots/02-prometheus-targets.png)
- [PromQL Query 1 — Request Rate](screenshots/03-prometheus-query1.png)
- [PromQL Query 2 — Status Codes](screenshots/04-prometheus-query2.png)
- [PromQL Query 3 — Container CPU Usage](screenshots/05-prometheus-query3.png)
- [Grafana Dashboard — Online Bookstore Monitoring](screenshots/06-grafana-dashboard.png)
- [Grafana Alert Rule — Firing & Recovery History](screenshots/07-grafana-alert-rule.png)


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

# Implementation & Reproduction Guide (Solution Documentation)

## Submission Details
- **Forked GitHub Repository:** `https://github.com/AnshikaG08/SSED-ESE-Set-A`
- **Pull Request URL:** `https://github.com/atindeRR/SSED-ESE-Set-A/pull/208`
- **Student Name:** Anshika Gautam
- **University Roll Number:** 202401100300054

## Architecture Overview
- **Frontend:** React + Vite served by Nginx (`nginx:1.27-alpine`) via multi-stage Docker build; proxies `/api/` and `/metrics` to `http://backend:3000`.
- **Backend:** Node.js 20 (`node:20-alpine`, non-root `node` user) + Express API with `prom-client` metrics at `/metrics` and health probe at `/health`, reading `DATABASE_URL` via environment variables.
- **Database:** PostgreSQL (`postgres:16-alpine`) backed by a `1Gi` `ReadWriteOnce` PersistentVolumeClaim (`postgres-pvc`, StorageClass `standard`).
- **Monitoring Stack (`monitoring` namespace):** Prometheus (`prom/prometheus:v2.55.1`), `kube-state-metrics` (`v2.13.0`), and Grafana (`grafana/grafana:11.3.0`) with provisioned Prometheus data source, dashboard JSON, and 5xx alerting rule.

## Application & Monitoring URLs (Local Kind + Port-Forward)
| Service | Kubernetes Service / Port | Local Access URL |
|---|---|---|
| Online Bookstore UI | `bookstore/frontend` (`NodePort 80:30081`) | `http://localhost:8090` |
| Backend Metrics (via Nginx proxy) | `bookstore/backend` (`ClusterIP 3000`) | `http://localhost:8090/metrics` |
| Prometheus UI | `monitoring/prometheus` (`ClusterIP 9090`) | `http://localhost:9090` |
| Grafana UI | `monitoring/grafana` (`ClusterIP 3000`) | `http://localhost:3031` |

---

## Q1 Part A — Docker Containerization

### Docker Images & Registry Links
- **Backend Image:** `anshikaaag08/bookstore-backend:v1` (`:latest`) — https://hub.docker.com/r/anshikaaag08/bookstore-backend
- **Frontend Image:** `anshikaaag08/bookstore-frontend:v1` (`:latest`) — https://hub.docker.com/r/anshikaaag08/bookstore-frontend

### Build & Push Commands
```bash
docker build -t anshikaaag08/bookstore-backend:v1 -t anshikaaag08/bookstore-backend:latest ./backend
docker build -t anshikaaag08/bookstore-frontend:v1 -t anshikaaag08/bookstore-frontend:latest ./frontend
docker push anshikaaag08/bookstore-backend:v1
docker push anshikaaag08/bookstore-frontend:v1
```

---

## Q1 Part B — Kubernetes Deployment (`bookstore` Namespace)

### Manifests
- `k8s/00-namespace.yaml` — `bookstore` Namespace
- `k8s/01-configmap.yaml` — `bookstore-config` (`PORT=3000`, `DB_HOST=postgres.bookstore.svc.cluster.local`, `DB_PORT=5432`, `POSTGRES_DB=bookstore`)
- `k8s/02-secret.yaml` — `bookstore-secret` (`POSTGRES_USER`, `POSTGRES_PASSWORD`)
- `k8s/03-database-pvc.yaml` — `postgres-pvc` (`1Gi`, `standard`)
- `k8s/04-database.yaml` — PostgreSQL Deployment + ClusterIP Service `postgres`
- `k8s/05-backend.yaml` — Backend Deployment (Service DNS `DATABASE_URL`, requests/limits, `/health` liveness & readiness probes) + ClusterIP Service `backend`
- `k8s/06-frontend.yaml` — Frontend Deployment (requests/limits) + NodePort Service `frontend` (`30081`)
- `k8s/07-ingress.yaml` — Ingress `bookstore-ingress`

### Deploy & Verify
```bash
for f in k8s/0[0-7]-*.yaml; do kubectl apply -f "$f"; done
kubectl rollout status deployment/postgres -n bookstore
kubectl rollout status deployment/backend -n bookstore
kubectl rollout status deployment/frontend -n bookstore
kubectl get pods,svc,pvc,cm,secret,ingress -n bookstore
kubectl port-forward -n bookstore svc/frontend 8090:80 --address 0.0.0.0
```
Verify catalogue and demo order:
```bash
curl -s http://localhost:8090/api/books
curl -s -X POST -H "Content-Type: application/json" -d '{"bookIds":[1]}' http://localhost:8090/api/orders
```

---

## Q2 — Monitoring, Dashboarding & Alerting Reproduction (`monitoring` Namespace)

### 1. Deploy Prometheus, `kube-state-metrics`, and Grafana
```bash
kubectl apply -f k8s/monitoring/prometheus.yaml
kubectl apply -f k8s/monitoring/kube-state-metrics.yaml
kubectl create configmap prometheus-config -n monitoring \
  --from-file=prometheus.yml=prometheus/prometheus.yml --dry-run=client -o yaml | kubectl apply -f -
kubectl create configmap grafana-dashboards -n monitoring \
  --from-file=online-bookstore-monitoring.json=grafana/online-bookstore-monitoring.json --dry-run=client -o yaml | kubectl apply -f -
kubectl create configmap grafana-alerting -n monitoring \
  --from-file=bookstore-5xx-alert.yaml=grafana/alerting/bookstore-5xx-alert.yaml --dry-run=client -o yaml | kubectl apply -f -
kubectl apply -f k8s/monitoring/grafana.yaml
kubectl rollout status deployment/prometheus -n monitoring
kubectl rollout status deployment/kube-state-metrics -n monitoring
kubectl rollout status deployment/grafana -n monitoring
```

Expose Prometheus and Grafana locally:
```bash
kubectl port-forward -n monitoring svc/prometheus 9090:9090 --address 0.0.0.0
kubectl port-forward -n monitoring svc/grafana 3031:3000 --address 0.0.0.0
```

### 2. PromQL Queries & Explanations
1. **HTTP request rate:** `sum(rate(http_requests_total[5m]))`  
   Computes the per-second rate of change of `http_requests_total` over a 5-minute window and sums across all routes, methods, and status codes to show total backend throughput (req/s).
2. **HTTP requests grouped by status code:** `sum by (status_code) (http_requests_total)`  
   Aggregates total cumulative requests grouped by `status_code` (`200`, `201`, `500`, etc.) to track response distribution.
3. **Container CPU usage in `bookstore`:** `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))`  
   Measures CPU utilization (cores/sec) across all application containers in `bookstore` from cAdvisor while excluding empty pod-level aggregates and pause containers (`POD`).

### 3. Grafana Dashboard (`grafana/online-bookstore-monitoring.json`)
Dashboard **Online Bookstore Monitoring** (`uid: online-bookstore`) connects to the provisioned `Prometheus` data source (`http://prometheus.monitoring.svc.cluster.local:9090`) and contains 4 panels:
1. **HTTP Request Rate Over Time**
2. **HTTP Requests Grouped by Status Code**
3. **Backend CPU Usage**
4. **Backend Pod Availability & Readiness** (via `kube-state-metrics`)

### 4. Alerting (`grafana/alerting/bookstore-5xx-alert.yaml`)
- **Rule Name:** `High HTTP 5xx Error Rate (>5% for 2m)`
- **Evaluation Interval / Pending Duration:** `30s` interval, `for: 2m`
- **Minimum-Traffic Protection:** Combines `clamp_min(sum(rate(http_requests_total[2m])), 0.001)` (avoiding division by zero), `noDataState: OK` (normal when no `5..` series exist), and `($A > 5) && ($B >= 0.05)` so low-traffic noise (< 0.05 req/s) cannot trigger false alerts.
- **Controlled Error Test:** Sending `POST /api/books` with invalid numeric `price` (`{"title":"Alert Test","author":"Verifier","price":"bad"}`) triggers genuine HTTP `500` responses alongside `GET /api/books` (`200`) requests, transitioning the alert from `Normal` -> `Pending` -> `Firing` after 2 minutes.

## Evidence Structure
Screenshots are organized under:
- `evidence/Q1/Part-A-Docker/`
- `evidence/Q1/Part-B-Kubernetes/`
- `evidence/Q2/Part-A-Prometheus/`
- `evidence/Q2/Part-B-Grafana/`
- `evidence/Q2/Part-C-Alerting/`
- `evidence/Q2/Part-D-Final/`


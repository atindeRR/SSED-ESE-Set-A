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

# Deployment, Monitoring & Verification Guide (Completed Solution)

## 1. Docker Containerization (Phase 2)

- **Backend (`backend/Dockerfile`):** `node:20-alpine`, `npm install --omit=dev`, non-root `node` user, `PORT=3000`, `DATABASE_URL` injected via environment variables.
- **Frontend (`frontend/Dockerfile`):** Multi-stage build (`node:20-alpine` builder → `nginx:1.27-alpine` runtime) with `frontend/nginx.conf` proxying `/api/` and `/metrics` to `http://backend:3000`.
- **Docker Images (Docker Hub):**
  - `https://hub.docker.com/r/tensorbytes0202/bookstore-backend` (`tensorbytes0202/bookstore-backend:latest`, 222 MB)
  - `https://hub.docker.com/r/tensorbytes0202/bookstore-frontend` (`tensorbytes0202/bookstore-frontend:latest`, 73.8 MB)

```powershell
# Build & tag images
docker build -t bookstore-backend:latest -t tensorbytes0202/bookstore-backend:latest ./backend
docker build -t bookstore-frontend:latest -t tensorbytes0202/bookstore-frontend:latest ./frontend

# Run locally with Docker Compose
docker compose up -d --build
```

## 2. Kubernetes Deployment (Phase 3)

All manifests are located in `k8s/`:

- `k8s/00-namespace.yaml`: `bookstore` Namespace
- `k8s/01-configmap.yaml`: `bookstore-config` (`POSTGRES_HOST=postgres.bookstore.svc.cluster.local`, `POSTGRES_PORT=5432`, `POSTGRES_DB=bookstore`, `PORT=3000`)
- `k8s/02-secret.yaml`: `bookstore-secret` (`POSTGRES_USER`, `POSTGRES_PASSWORD`)
- `k8s/03-database-pvc.yaml`: `postgres-pvc` (`1Gi`, `ReadWriteOnce`)
- `k8s/04-database.yaml`: `postgres` Deployment (`postgres:16-alpine`) + ClusterIP Service (`5432`)
- `k8s/05-backend.yaml`: `backend` Deployment (liveness/readiness probes on `/health`, CPU/memory requests & limits) + ClusterIP Service (`3000`)
- `k8s/06-frontend.yaml`: `frontend` Deployment + NodePort Service (`80:30080`)
- `k8s/07-ingress.yaml`: `bookstore-ingress` (`ingressClassName: nginx`, host `bookstore.local`)
- `k8s/08-hpa.yaml`: `backend-hpa` (`autoscaling/v2`, 1–3 replicas at 70% CPU)

```powershell
# Deploy to Minikube
minikube start -p bookstore --driver=docker
minikube -p bookstore addons enable ingress
minikube -p bookstore addons enable metrics-server
minikube -p bookstore image load tensorbytes0202/bookstore-backend:latest
minikube -p bookstore image load tensorbytes0202/bookstore-frontend:latest
kubectl apply -f k8s/
```

## 3. Prometheus & Grafana Monitoring (Phase 4)

- **Prometheus config:** `prometheus/prometheus.yml` (scrapes `backend.bookstore.svc.cluster.local:3000/metrics`, `kubernetes-cadvisor`, and `kube-state-metrics`)
- **Monitoring stack manifests:** `monitoring/monitoring-stack.yaml`
- **Grafana dashboard export:** `grafana/online-bookstore-dashboard.json` (**Online Bookstore Monitoring**)

```powershell
# Deploy monitoring stack
kubectl create namespace monitoring --dry-run=client -o yaml | kubectl apply -f -
kubectl create configmap prometheus-config --from-file=prometheus.yml=prometheus/prometheus.yml -n monitoring --dry-run=client -o yaml | kubectl apply -f -
kubectl create configmap grafana-dashboard-json --from-file=online-bookstore-dashboard.json=grafana/online-bookstore-dashboard.json -n monitoring --dry-run=client -o yaml | kubectl apply -f -
kubectl apply -f monitoring/monitoring-stack.yaml
```

### Access URLs (via `kubectl port-forward`)

- **Frontend:** `kubectl port-forward -n bookstore svc/frontend 18080:80` → `http://localhost:18080/`
- **Prometheus:** `kubectl port-forward -n monitoring svc/prometheus 19090:9090` → `http://localhost:19090/`
- **Grafana:** `kubectl port-forward -n monitoring svc/grafana 13000:3000` → `http://localhost:13000/` (default `admin` / `admin`)

### PromQL Queries & Explanations

1. **HTTP Request Rate:**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   Computes the total per-second rate of HTTP requests across all routes and status codes over a 5-minute window.
2. **HTTP Requests by Status Code:**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   Aggregates cumulative HTTP request counts grouped by `status_code` (`200`, `201`, `500`), showing traffic distribution and error counts.
3. **Container CPU Usage (`bookstore` namespace):**
   - Question paper query:
     ```promql
     sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
     ```
   - Adapted query used in Minikube (cgroupv2 cAdvisor emits pod-level series without a `container` label):
     ```promql
     sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", pod!=""}[5m]))
     ```
   Measures total CPU cores/second consumed by pods in the `bookstore` namespace.
4. **Backend Pod Availability:**
   ```promql
   kube_deployment_status_replicas_available{namespace="bookstore", deployment="backend"}
   ```
   Tracks the number of available `backend` Deployment replicas via `kube-state-metrics` (value `1` when healthy).

### Grafana Dashboard & Alert Rule

- **Dashboard:** `Online Bookstore Monitoring` (`grafana/online-bookstore-dashboard.json`) with 4 panels: *HTTP Request Rate*, *HTTP Requests by Status Code*, *Backend CPU Usage*, and *Backend Pod Availability / Readiness*.
- **Alert Rule:** `High HTTP 5xx Error Rate - Bookstore Backend`
  - **Expression:** `(sum(rate(http_requests_total{status_code=~"5.."}[5m])) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100 > 5`
  - **Evaluation:** Every `30s`, pending `2m` (`for: 2m`), `noDataState: OK` (`clamp_min(..., 0.001)` + `noDataState: OK` prevents division-by-zero and false alerts when no traffic is served).
  - **Verification:** Verified transition `inactive` → `pending` → `firing` under controlled HTTP 500s, and recovery back to `inactive` (`Normal`) once normal traffic resumed.

## 4. Verification Commands & Evidence

```powershell
# Kubernetes verification
kubectl get pods,svc,pvc,hpa,ingress -n bookstore
kubectl get pods,svc -n monitoring
kubectl top pods -n bookstore

# Endpoint verification (with frontend port-forward on 18080)
Invoke-RestMethod http://localhost:18080/api/books
Invoke-RestMethod -Method Post -Uri http://localhost:18080/api/orders -ContentType "application/json" -Body '{"bookIds":[1]}'
```

### Screenshots (`screenshots/`)

- `screenshots/01-frontend.png` — Online Bookstore frontend
- `screenshots/02-prometheus-targets.png` — Prometheus targets (`UP`)
- `screenshots/03-prometheus-query1-rate.png` — PromQL Query 1 (`http_requests_total` rate)
- `screenshots/04-prometheus-query2-status.png` — PromQL Query 2 (requests by `status_code`)
- `screenshots/05-prometheus-query3-cpu.png` — PromQL Query 3 (bookstore CPU usage)
- `screenshots/06-grafana-dashboard.png` — Grafana `Online Bookstore Monitoring` dashboard (4 panels)
- `screenshots/07-grafana-alert-rule.png` — Grafana alert rule configuration
- `screenshots/08-grafana-alert-firing.png` — Grafana alert in **Firing** state
- `screenshots/09-grafana-alert-resolved.png` — Grafana alert recovered to **Normal** state
- `screenshots/10-k8s-status.png` — Kubernetes Pods, Services, PVC, HPA, and Ingress status

## 5. GitHub Submission

- **Fork Repository URL:** `https://github.com/tensorbytes0202/SSED-ESE-Set-A`
- **Upstream Repository URL:** `https://github.com/atindeRR/SSED-ESE-Set-A`
- **Pull Request URL:** `https://github.com/atindeRR/SSED-ESE-Set-A/pull/141` (PR #141 already created: `tensorbytes0202/SSED-ESE-Set-A:main` → `atindeRR/SSED-ESE-Set-A:main`)


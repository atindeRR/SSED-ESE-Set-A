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

# Solution Implementation & Deployment Guide

## Architecture Overview

- **Frontend (`frontend/`)**: React 18 + Vite application built with a multi-stage Dockerfile (`node:20-alpine` -> `nginx:1.27-alpine`). Nginx serves static assets on port `80` and reverse-proxies `/api/`, `/health`, and `/metrics` to the Kubernetes Service DNS `http://backend:3000`.
- **Backend (`backend/`)**: Node.js/Express REST API (`node:20-alpine`, non-root `node` user) connecting to PostgreSQL via environment variables (`DATABASE_URL` or `DB_HOST`/`DB_PORT`/`DB_NAME`/`DB_USER`/`DB_PASSWORD`). Exposes `/api/books`, `/api/books/:id`, `/api/orders`, `/api/simulate-error`, `/health`, and `/metrics` (`prom-client` default metrics + `http_requests_total` + `http_request_duration_seconds`).
- **Database (`k8s/03-database-pvc.yaml`, `k8s/04-database.yaml`)**: PostgreSQL 16 (`postgres:16-alpine`) backed by a `1Gi` `PersistentVolumeClaim` (`postgres-pvc`), initialized with `books` and `orders` tables.
- **Observability (`prometheus/`, `grafana/`, `k8s/monitoring/`)**: Prometheus scraping backend pods in the `bookstore` namespace, `kube-state-metrics`, and node cAdvisor metrics; Grafana pre-provisioned with the **Online Bookstore Monitoring** dashboard and the **High HTTP 5xx Error Rate (>5% for 2m)** alert rule.

## Repository Structure

```text
.
├── backend/
│   ├── Dockerfile
│   ├── .dockerignore
│   ├── package.json
│   └── src/server.js
├── frontend/
│   ├── Dockerfile
│   ├── .dockerignore
│   ├── index.html
│   ├── nginx.conf
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── main.jsx
│       └── style.css
├── k8s/
│   ├── 00-namespace.yaml
│   ├── 01-configmap.yaml
│   ├── 02-secret.yaml
│   ├── 03-database-pvc.yaml
│   ├── 04-database.yaml
│   ├── 05-backend.yaml
│   ├── 06-frontend.yaml
│   ├── 07-ingress.yaml
│   ├── 08-hpa.yaml
│   └── monitoring/
│       ├── 00-namespace.yaml
│       ├── 01-prometheus.yaml
│       ├── 02-kube-state-metrics.yaml
│       └── 03-grafana.yaml
├── prometheus/
│   ├── prometheus.yml          # Kubernetes Prometheus scrape configuration
│   └── prometheus.docker.yml   # Local Docker Compose scrape configuration
├── grafana/
│   ├── dashboards/
│   │   └── online-bookstore-monitoring.json
│   └── provisioning/
│       ├── alerting/high-5xx-alert.yaml
│       ├── dashboards/dashboards.yaml
│       └── datasources/prometheus.yaml
├── scripts/
│   ├── build-and-push.sh
│   ├── deploy-k8s.sh
│   └── verify-and-simulate-alert.sh
├── screenshots/
├── docker-compose.yml
└── .env.example
```

---

## Quick Start — Local Verification with Docker Compose

1. Copy `.env.example` to `.env` if desired:
   ```bash
   cp .env.example .env
   ```
2. Build and start the full stack (PostgreSQL, Backend, Frontend, Prometheus, Grafana):
   ```bash
   docker compose up -d --build
   ```
3. Access the local services:
   - **Frontend UI**: `http://localhost:8080`
   - **Backend API & Health**: `http://localhost:3000/health`, `http://localhost:3000/api/books`
   - **Backend Metrics**: `http://localhost:3000/metrics`
   - **Prometheus**: `http://localhost:9090`
   - **Grafana**: `http://localhost:3001` (`admin` / `admin`)

---

## Q1 — Containerization & Kubernetes Deployment

### Part A: Build, Tag, and Push Docker Images

Replace `<dockerhub-username>` with your Docker Hub username:

```bash
docker login
./scripts/build-and-push.sh <dockerhub-username> 1.0.0 --push
```

Or run manually:

```bash
docker build -t <dockerhub-username>/bookstore-backend:1.0.0 ./backend
docker build -t <dockerhub-username>/bookstore-frontend:1.0.0 ./frontend
docker push <dockerhub-username>/bookstore-backend:1.0.0
docker push <dockerhub-username>/bookstore-frontend:1.0.0
```

> If using Minikube or Kind without a remote push, load images directly:
> - Minikube: `minikube image load <dockerhub-username>/bookstore-backend:1.0.0` and `minikube image load <dockerhub-username>/bookstore-frontend:1.0.0`
> - Kind: `kind load docker-image <dockerhub-username>/bookstore-backend:1.0.0 <dockerhub-username>/bookstore-frontend:1.0.0`

### Part B: Deploy to Kubernetes

1. Apply application and monitoring manifests:
   ```bash
   ./scripts/deploy-k8s.sh
   ```
   Or apply the application manifests individually:
   ```bash
   kubectl apply -f k8s/
   ```
2. Verify Kubernetes resources:
   ```bash
   kubectl get pods -n bookstore
   kubectl get svc -n bookstore
   kubectl get pvc -n bookstore
   kubectl get ingress -n bookstore
   kubectl get hpa -n bookstore
   ```
3. Application URLs:
   - **NodePort**: `http://<cluster-ip>:30080` (on Docker Desktop / Kind port-mapped: `http://localhost:30080`; on Minikube: `minikube service frontend -n bookstore --url`)
   - **Ingress** (when `ingress-nginx` is installed): `http://localhost/`
   - **Port-forward fallback**:
     ```bash
     kubectl port-forward -n bookstore svc/frontend 8080:80
     # Open http://localhost:8080
     ```
4. Verify API & demo order flow:
   ```bash
   ./scripts/verify-and-simulate-alert.sh http://localhost:30080
   ```

---

## Q2 — Monitoring, Dashboarding, and Alerting

### Part A: Prometheus Targets & PromQL Queries

Access Prometheus via NodePort `http://<cluster-ip>:30090` or `kubectl port-forward -n monitoring svc/prometheus 9090:9090`.
Verify under **Status -> Targets** that `bookstore-backend` (`bookstore` namespace) is **`UP`**.

1. **Query 1 — HTTP request rate:**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   *Explanation:* Computes the per-second rate of increase of `http_requests_total` averaged over a 5-minute sliding window across all endpoints and status codes, then sums across all backend pods to show total cluster HTTP throughput (`req/s`).

2. **Query 2 — HTTP requests grouped by status code:**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   *Explanation:* Aggregates the cumulative `http_requests_total` counter across all pods and routes grouped by the `status_code` label (`200`, `201`, `400`, `404`, `500`, etc.) to track response distribution and isolate errors.

3. **Query 3 — CPU usage for containers in the `bookstore` namespace:**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   *Explanation:* Measures total CPU cores consumed by active application containers (`container!=""` excludes cgroup rollups and `container!="POD"` excludes pause containers) in the `bookstore` namespace over a 5-minute rate window.

### Part B: Grafana Dashboard (`Online Bookstore Monitoring`)

Access Grafana via NodePort `http://<cluster-ip>:30300` or `kubectl port-forward -n monitoring svc/grafana 3001:3000` (login: `admin` / `admin`).

The dashboard (`grafana/dashboards/online-bookstore-monitoring.json`) is automatically provisioned and includes:
1. **HTTP Request Rate Over Time** (`sum(rate(http_requests_total[5m]))`)
2. **HTTP Requests Grouped by Status Code** (`sum by (status_code) (http_requests_total)`)
3. **Backend & Namespace CPU Usage** (`sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))` with process CPU fallback)
4. **Backend Pod Availability & Readiness** (`sum(kube_pod_status_ready{namespace="bookstore", condition="true", pod=~"backend.*"})`, `kube_deployment_status_replicas_available{namespace="bookstore", deployment="backend"}`, and `sum(up{job="bookstore-backend"})`)
5. **HTTP 5xx Error Rate (%)** (with 5% red threshold line)

### Part C: Alerting Rule (`High HTTP 5xx Error Rate (>5% for 2m)`)

Provisioned in `grafana/provisioning/alerting/high-5xx-alert.yaml`:
- **Evaluation interval:** `30s`
- **Pending period (`for`):** `2m` (must stay above threshold for 2 consecutive minutes)
- **5xx error rate expression (`A`):**
  ```promql
  ((sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100
  ```
- **Minimum-traffic guard (`B` & condition `C`):**
  `B = sum(rate(http_requests_total[5m])) or vector(0)`, and condition `C` checks `$A > 5 && $B > 0.05`. Requiring `$B > 0.05` (and `clamp_min(..., 0.001)`) prevents division-by-zero and avoids false alerts during zero- or low-traffic periods when a single health probe or stray 5xx could otherwise exceed 5%.
- **Controlled test simulation:**
  ```bash
  ./scripts/verify-and-simulate-alert.sh http://localhost:30080 --simulate-5xx
  ```
  This generates ~33% HTTP 500 responses (using `/api/simulate-error`) alongside normal `/api/books` traffic for 150 seconds, transitioning the Grafana alert rule from **Normal** -> **Pending** -> **Firing**.

---

## Verified Deployment Evidence & URLs

### Student & Submission Links
- **Name:** Krish Gupta
- **University Roll Number:** `2400291520136`
- **Class:** `CSE(AI)-B`
- **Forked Repository:** https://github.com/Krish6004/SSED-ESE-Set-A
- **Pull Request:** https://github.com/atindeRR/SSED-ESE-Set-A/pull/80

### Docker Hub Images
- **Backend Image**: `krish6004/bookstore-backend:1.0.0` (`https://hub.docker.com/r/krish6004/bookstore-backend`)
- **Frontend Image**: `krish6004/bookstore-frontend:1.0.0` (`https://hub.docker.com/r/krish6004/bookstore-frontend`)

### Live Kubernetes Cluster Endpoints (`kind-bookstore` on Docker Desktop)
- **Online Bookstore Frontend (NodePort)**: `http://localhost:30080`
- **Backend Health / API / Metrics (via Frontend proxy)**: `http://localhost:30080/health`, `http://localhost:30080/api/books`, `http://localhost:30080/metrics`
- **Prometheus UI & Targets**: `http://localhost:30090` (`http://localhost:30090/targets`)
- **Grafana UI**: `http://localhost:30300` (`admin` / `admin`)

### Screenshots (`screenshots/`)
- [01-bookstore-ui.png](screenshots/01-bookstore-ui.png) — Online Bookstore catalogue loaded from PostgreSQL
- [01-bookstore-order-confirmed.png](screenshots/01-bookstore-order-confirmed.png) — Demo order submission response (`ORD-...`)
- [02-prometheus-targets.png](screenshots/02-prometheus-targets.png) — Prometheus Targets (`bookstore-backend (2/2 up)`, `kube-state-metrics (1/1 up)`, `kubernetes-cadvisor (1/1 up)`)
- [03-prometheus-promql-queries.png](screenshots/03-prometheus-promql-queries.png) — All three Q2 PromQL queries evaluated with live cluster data
- [04-grafana-dashboard.png](screenshots/04-grafana-dashboard.png) — **Online Bookstore Monitoring** Grafana dashboard
- [05-grafana-alert-firing.png](screenshots/05-grafana-alert-firing.png) — **High HTTP 5xx Error Rate (>5% for 2m)** Grafana alert rule in **Firing** state

---

## Submission Checklist (GitHub Fork & Pull Request)

- [x] Dockerfiles built, tagged, and pushed to Docker Hub (`krish6004/bookstore-backend:1.0.0`, `krish6004/bookstore-frontend:1.0.0`).
- [x] Kubernetes manifests deployed to `bookstore` and `monitoring` namespaces and verified (`kubectl get pods,svc,pvc,ingress,hpa -n bookstore`).
- [x] Prometheus scraping `bookstore-backend`, `kube-state-metrics`, and `kubernetes-cadvisor` (`UP`).
- [x] Grafana dashboard (`Online Bookstore Monitoring`) and alert rule (`High HTTP 5xx Error Rate (>5% for 2m)`) provisioned and verified firing under controlled 5xx traffic.
- [x] Screenshots saved in `screenshots/`.
- [x] Forked `atindeRR/SSED-ESE-Set-A` (`Krish6004/SSED-ESE-Set-A`), pushed commits, and opened Pull Request #80 (`https://github.com/atindeRR/SSED-ESE-Set-A/pull/80`).


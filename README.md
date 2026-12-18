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

# Implementation & Deployment Guide (Solution Summary)

## Repository & Registry Links

- **Student Name / Roll Number:** Tanu Singh (`202401100300262`)
- **Student GitHub Repository:** https://github.com/TanuS2428/Online-Bookstore
- **Student GitHub Fork (for PR):** https://github.com/TanuS2428/SSED-ESE-Set-A
- **GitHub Pull Request:** https://github.com/atindeRR/SSED-ESE-Set-A/pull/244
- **Original Instructor Repository:** https://github.com/atindeRR/SSED-ESE-Set-A
- **Docker Hub — Backend Image:** https://hub.docker.com/r/tanusingh13/bookstore-backend (`tanusingh13/bookstore-backend:1.0.0`, `tanusingh13/bookstore-backend:latest`)
- **Docker Hub — Frontend Image:** https://hub.docker.com/r/tanusingh13/bookstore-frontend (`tanusingh13/bookstore-frontend:1.0.0`, `tanusingh13/bookstore-frontend:latest`)

## Architecture & Technologies Used

- **Frontend:** React 18 + Vite 5, multi-stage Docker build (`node:20-alpine` -> `nginx:1.27-alpine`), Nginx reverse proxy (`/api/`, `/metrics`, `/health`).
- **Backend:** Node.js 20 + Express + `pg` + `prom-client`, multi-stage Docker build running as non-root `node` user.
- **Database:** PostgreSQL 16 (`postgres:16-alpine`) backed by a `1Gi` `PersistentVolumeClaim` (`postgres-pvc`).
- **Orchestration:** Kubernetes (`bookstore` namespace for the application, `monitoring` namespace for observability) on Minikube (`v1.37.0`).
- **Monitoring & Alerting:** Prometheus (`v2.55.1`), `kube-state-metrics` (`v2.13.0`), kubelet cAdvisor, and Grafana (`11.3.1`) with provisioned datasource, dashboard (`Online Bookstore Monitoring`), and Unified Alerting rule (`High HTTP 5xx Error Rate (>5% for 2m)`).

## Prerequisites

- Docker Desktop & Docker Compose
- Minikube & `kubectl`
- Node.js 20+ (optional for local non-container dev)

## Installation & Execution Commands

### 1. Build Docker Images
```powershell
docker build -t tanusingh13/bookstore-backend:1.0.0 ./backend
docker build -t tanusingh13/bookstore-frontend:1.0.0 ./frontend
```

*(Optional local Docker Compose test: `docker compose up --build`)*

### 2. Push Images (Optional / Registry)
```powershell
docker push tanusingh13/bookstore-backend:1.0.0
docker push tanusingh13/bookstore-frontend:1.0.0
```
For local Minikube without pulling from a remote registry, load the images directly into Minikube containerd (`minikube image load ...`).

### 3. Deploy Q1 (Bookstore) & Q2 (Monitoring Stack)
```powershell
powershell -ExecutionPolicy Bypass -File ./scripts/deploy.ps1
```

### 4. Verify Endpoints, Targets & Health
```powershell
powershell -ExecutionPolicy Bypass -File ./scripts/verify.ps1
```

### 5. Simulate Sustained HTTP 5xx Errors (Alert Verification)
```powershell
powershell -ExecutionPolicy Bypass -File ./scripts/simulate-5xx.ps1 -BaseUrl "http://127.0.0.1:18080" -DurationSeconds 170 -IntervalSeconds 3
```

## Service Endpoints & Access URLs

> **Public & Local Exposure:** Live public HTTPS URLs are exposed via Cloudflare Quick Tunnels (`cloudflared tunnel --protocol http2`) backed by `kubectl port-forward` to the local Minikube cluster (`frontend:80` / NodePort `30830`, `prometheus:9090` / NodePort `30090`, `grafana:3000` / NodePort `30300`). PostgreSQL (`postgres:5432`), Kubernetes Secrets, ConfigMaps, and internal ClusterIP services (`backend`, `kube-state-metrics`) are **not** exposed publicly; backend endpoints are served safely through the Frontend Nginx reverse proxy (`/health`, `/api/`, `/metrics`).
> **Temporary Tunnel Dependency:** The `*.trycloudflare.com` URLs remain active only while Minikube, `kubectl port-forward`, and `cloudflared` stay running on the host machine; restarting `cloudflared` generates new quick-tunnel URLs.

### Verified Live Public & Local URLs

| Service Name | Full Clickable URL | HTTP Response / Status | Scope | Command / Tunnel Required |
|---|---|---|---|---|
| **Bookstore Frontend UI** | https://luck-circumstances-privacy-guam.trycloudflare.com/ | `HTTP 200 OK` (React SPA loads seeded books & order UI) | Public (`trycloudflare.com`) | `kubectl port-forward -n bookstore svc/frontend 18080:80` + `cloudflared tunnel --protocol http2 --url http://127.0.0.1:18080` |
| **Backend Health Endpoint** | https://luck-circumstances-privacy-guam.trycloudflare.com/health | `HTTP 200 OK` (`{"status":"ok"}`) | Public (via Frontend Nginx proxy) | Same frontend port-forward + Cloudflare tunnel |
| **Books API (`GET`/`POST`)** | https://luck-circumstances-privacy-guam.trycloudflare.com/api/books | `HTTP 200 OK` (returns JSON array of 2 PostgreSQL books) | Public (via Frontend Nginx proxy) | Same frontend port-forward + Cloudflare tunnel |
| **Orders API (`POST`)** | https://luck-circumstances-privacy-guam.trycloudflare.com/api/orders | `POST` -> `HTTP 201 Created` (`{"message":"Demo order accepted","bookIds":[1],"orderId":"ORD-..."}`; `GET` returns `404` as endpoint is `POST`-only) | Public (via Frontend Nginx proxy) | Same frontend port-forward + Cloudflare tunnel |
| **Backend Metrics Endpoint** | https://luck-circumstances-privacy-guam.trycloudflare.com/metrics | `HTTP 200 OK` (`prom-client` & `http_requests_total` metrics) | Public (via Frontend Nginx proxy) | Same frontend port-forward + Cloudflare tunnel |
| **Prometheus UI** | https://pond-licensing-although-valves.trycloudflare.com/ | `HTTP 200 OK` | Public (`trycloudflare.com`) | `kubectl port-forward -n monitoring svc/prometheus 19090:9090` + `cloudflared tunnel --protocol http2 --url http://127.0.0.1:19090` |
| **Prometheus Targets** | https://pond-licensing-although-valves.trycloudflare.com/targets | `HTTP 200 OK` (all 4 targets `UP`: `bookstore-backend`, `kube-state-metrics`, `kubernetes-cadvisor`, `prometheus`) | Public (`trycloudflare.com`) | Same Prometheus port-forward + Cloudflare tunnel |
| **Grafana Home** | https://critics-group-possession-maintains.trycloudflare.com/ | `HTTP 200 OK` (anonymous Viewer enabled) | Public (`trycloudflare.com`) | `kubectl port-forward -n monitoring svc/grafana 13030:3000` + `cloudflared tunnel --protocol http2 --url http://127.0.0.1:13030` |
| **Grafana Dashboard (`Online Bookstore Monitoring`)** | https://critics-group-possession-maintains.trycloudflare.com/d/online-bookstore-monitoring/online-bookstore-monitoring | `HTTP 200 OK` (5 live panels verified) | Public (`trycloudflare.com`) | Same Grafana port-forward + Cloudflare tunnel |
| **Grafana Alerting Rules** | https://critics-group-possession-maintains.trycloudflare.com/alerting/list | `HTTP 200 OK` (`High HTTP 5xx Error Rate (>5% for 2m)` active/provisioned) | Public (`trycloudflare.com`) | Same Grafana port-forward + Cloudflare tunnel |

### Local-Only Alternatives & Cluster-Internal Services

| Service / Endpoint | Local Port-Forward URL | HTTP Status (Verified) | NodePort / Cluster-Internal | Command Required |
|---|---|---|---|---|
| **Bookstore Frontend UI** | `http://127.0.0.1:18080/` | `HTTP 200` | NodePort `30830` / Ingress `bookstore-ingress` | `kubectl port-forward -n bookstore svc/frontend 18080:80` |
| **Backend Health / Books / Metrics** | `http://127.0.0.1:18080/health`, `/api/books`, `/metrics` | `HTTP 200` | `http://backend.bookstore.svc.cluster.local:3000` | Same frontend port-forward |
| **Orders API (`POST`)** | `http://127.0.0.1:18080/api/orders` | `POST` -> `HTTP 201` | `http://backend.bookstore.svc.cluster.local:3000/api/orders` | Same frontend port-forward |
| **Prometheus Home & Targets** | `http://127.0.0.1:19090/`, `http://127.0.0.1:19090/targets` | `HTTP 200` | NodePort `30090` | `kubectl port-forward -n monitoring svc/prometheus 19090:9090` |
| **Grafana Dashboard & Alerting** | `http://127.0.0.1:13030/d/online-bookstore-monitoring/online-bookstore-monitoring`, `/alerting/list` | `HTTP 200` | NodePort `30300` | `kubectl port-forward -n monitoring svc/grafana 13030:3000` |
| **PostgreSQL Database** | Not exposed (ClusterIP only) | Internal only | `postgres.bookstore.svc.cluster.local:5432` | Cluster-internal only (not exposed externally) |

## PromQL Queries Verified

1. **HTTP Request Rate:**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
2. **HTTP Requests Grouped by Status Code:**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
3. **CPU Usage in `bookstore` Namespace:**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```

## Deliverables & Documentation Index

- **Dockerfiles & Compose:** [backend/Dockerfile](backend/Dockerfile), [frontend/Dockerfile](frontend/Dockerfile), [docker-compose.yml](docker-compose.yml)
- **Q1 Kubernetes Manifests:** [k8s/](k8s/)
- **Q2 Monitoring Configs & Manifests:** [prometheus/prometheus.yml](prometheus/prometheus.yml), [grafana/](grafana/), [k8s/monitoring/](k8s/monitoring/)
- **Automation Scripts:** [scripts/](scripts/)
- **Reports & Viva Notes:** [IMPLEMENTATION_REPORT.md](IMPLEMENTATION_REPORT.md), [TEST_REPORT.md](TEST_REPORT.md), [VIVA_NOTES.md](VIVA_NOTES.md)
- **Screenshots:** [SCREENSHOTS/](SCREENSHOTS/) (`01-bookstore-frontend.png` through `08-grafana-dashboard-with-5xx.png`)


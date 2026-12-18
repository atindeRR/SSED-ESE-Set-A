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

# Implementation, Deployment & Monitoring Guide

## Repository Structure

```text
.
├── backend/
│   ├── Dockerfile                 # Optimized Node.js 20 Alpine backend image (non-root user + healthcheck)
│   ├── .dockerignore
│   ├── package.json
│   └── src/server.js              # Express API, PostgreSQL integration, /health & Prometheus /metrics
├── frontend/
│   ├── Dockerfile                 # Multi-stage build: Vite build -> Nginx 1.27 Alpine runtime
│   ├── .dockerignore
│   ├── nginx.conf                 # Serves SPA and reverse-proxies /api/, /health, /metrics to backend:3000
│   ├── vite.config.js
│   └── src/
├── k8s/
│   ├── 00-namespace.yaml          # Namespace: bookstore
│   ├── 01-configmap.yaml          # ConfigMap: DB_HOST, DB_PORT, DB_NAME, PORT
│   ├── 02-secret.yaml             # Secret: PostgreSQL credentials
│   ├── 03-database-pvc.yaml       # PersistentVolumeClaim: postgres-pvc (1Gi, ReadWriteOnce)
│   ├── 04-database.yaml           # PostgreSQL Deployment + ClusterIP Service (db:5432)
│   ├── 05-backend.yaml            # Backend Deployment + ClusterIP Service (backend:3000) + Probes + Limits
│   ├── 06-frontend.yaml           # Frontend Deployment + NodePort Service (30080) + Probes + Limits
│   ├── 07-ingress.yaml            # Standard networking.k8s.io/v1 Ingress (bookstore.local)
│   ├── 08-hpa.yaml                # HorizontalPodAutoscaler for backend
│   └── 09-monitoring.yaml         # Prometheus + Grafana Kubernetes manifests (NodePort 30090 / 30300)
├── prometheus/
│   ├── prometheus.yml             # Kubernetes Prometheus scrape configuration (bookstore namespace)
│   └── prometheus.docker.yml      # Docker Compose Prometheus scrape configuration
├── grafana/
│   ├── dashboards/
│   │   └── online-bookstore-monitoring.json   # Exported Grafana dashboard JSON
│   └── provisioning/
│       ├── datasources/prometheus.yml
│       ├── dashboards/dashboards.yml
│       └── alerting/alert-rules.yml           # HTTP 5xx > 5% for 2m alert rule with min-traffic guard
└── docker-compose.yml             # Full local stack (PostgreSQL, Backend, Frontend, Prometheus, Grafana)
```

---

## Q1 — Containerization & Deployment

### Prerequisites

- Docker & Docker Compose v2
- Kubernetes cluster (Minikube, Kind, or Docker Desktop Kubernetes) + `kubectl` (for Part B)
- Node.js 20+ (optional, only for running frontend/backend outside containers)

### Option 1: Local Development (Without Docker)

1. Ensure PostgreSQL is running and copy `.env.example` to `.env` with your `DATABASE_URL`.
2. Start backend:
   ```bash
   cd backend
   npm install
   npm start
   ```
3. Start frontend (proxies `/api`, `/health`, and `/metrics` to `http://localhost:3000`):
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

### Part A — Docker Build, Tag & Registry Push

1. **Build images:**
   ```bash
   docker build -t mahijindal/bookstore-backend:1.0.0 ./backend
   docker build -t mahijindal/bookstore-frontend:1.0.0 ./frontend
   ```
2. **Push images to Docker Hub (requires `docker login`):**
   ```bash
   docker push mahijindal/bookstore-backend:1.0.0
   docker push mahijindal/bookstore-frontend:1.0.0
   ```
3. **Run and verify the full stack locally with Docker Compose:**
   ```bash
   docker compose up -d --build
   docker compose ps
   ```
   To stop and clean up later:
   ```bash
   docker compose down
   ```

**Local Docker Compose URLs:**
- **Frontend:** `http://localhost:8080`
- **Backend API & Health:** `http://localhost:3000/health`, `http://localhost:8080/api/books`
- **Backend Metrics:** `http://localhost:3000/metrics`
- **Prometheus:** `http://localhost:9090`
- **Grafana:** `http://localhost:3001` (credentials: `admin` / `admin`)

### Part B — Kubernetes Deployment

1. **Apply application manifests:**
   ```bash
   kubectl apply -f k8s/00-namespace.yaml
   kubectl apply -f k8s/01-configmap.yaml
   kubectl apply -f k8s/02-secret.yaml
   kubectl apply -f k8s/03-database-pvc.yaml
   kubectl apply -f k8s/04-database.yaml
   kubectl apply -f k8s/05-backend.yaml
   kubectl apply -f k8s/06-frontend.yaml
   kubectl apply -f k8s/07-ingress.yaml
   kubectl apply -f k8s/08-hpa.yaml
   ```
2. **Verify Kubernetes resources:**
   ```bash
   kubectl get pods -n bookstore
   kubectl get svc -n bookstore
   kubectl get pvc -n bookstore
   kubectl get ingress -n bookstore
   ```
3. **Access the application in Kubernetes:**
   - **NodePort:** `http://<NODE_IP>:30080`
   - **Port-Forward:** `kubectl port-forward -n bookstore svc/frontend 8080:80` -> `http://localhost:8080`
   - **Ingress:** Map `<INGRESS_IP> bookstore.local` in `/etc/hosts` -> `http://bookstore.local`

**Backend-to-Database Service DNS:**
`backend` constructs `DATABASE_URL` using ConfigMap `DB_HOST=db.bookstore.svc.cluster.local`, `DB_PORT=5432`, `DB_NAME=bookstore` and Secret `DB_USER` / `DB_PASSWORD`.

**Smoke Test Commands:**
```bash
curl -s http://localhost:8080/health
curl -s http://localhost:8080/api/books
curl -s -X POST http://localhost:8080/api/orders -H "Content-Type: application/json" -d '{"bookIds":[1]}'
```

---

## Q2 — Monitoring, Dashboarding & Alerting

### Part A — Prometheus Setup & PromQL Queries

To deploy Prometheus & Grafana in Kubernetes:
```bash
kubectl apply -f k8s/09-monitoring.yaml
```
- **Prometheus (NodePort):** `http://<NODE_IP>:30090` (or `kubectl port-forward -n bookstore svc/prometheus 9090:9090`)
- **Grafana (NodePort):** `http://<NODE_IP>:30300` (or `kubectl port-forward -n bookstore svc/grafana 3001:3000`)

**PromQL Queries & Explanations:**
1. **HTTP request rate:**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   Computes the aggregate per-second rate of HTTP requests across all routes, methods, and status codes over a 5-minute sliding window.

2. **HTTP requests grouped by status code:**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   Aggregates total cumulative HTTP requests grouped by `status_code` (`200`, `201`, `400`, `500`, etc.) to monitor response status distribution.

3. **CPU usage for containers in the `bookstore` namespace:**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   Computes total CPU core utilization across all application containers in the `bookstore` namespace (excluding pause `POD` containers). On Docker hosts without cAdvisor, `sum(rate(process_cpu_seconds_total{job="bookstore-backend"}[5m]))` tracks Node.js process CPU directly.

### Part B — Grafana Dashboard

Provisioned automatically via `grafana/provisioning/` and exported at [online-bookstore-monitoring.json](grafana/dashboards/online-bookstore-monitoring.json):
- **Dashboard Name:** `Online Bookstore Monitoring`
- **Panels:**
  1. **HTTP Request Rate Over Time** (`sum(rate(http_requests_total[5m]))`)
  2. **HTTP Requests Grouped by Status Code** (`sum by (status_code) (http_requests_total)`)
  3. **Backend CPU Usage** (`container_cpu_usage_seconds_total` + `process_cpu_seconds_total` fallback)
  4. **Backend Pod Availability / Readiness** (`kube_deployment_status_replicas_available` or `up{job="bookstore-backend"}`)
  5. **HTTP 5xx Error Rate (%) - Alert Threshold** (visualizes the 5% SLA threshold)

### Part C — Alerting Rule & Controlled Verification

Provisioned at [alert-rules.yml](grafana/provisioning/alerting/alert-rules.yml):
- **Rule Name:** `High HTTP 5xx Error Rate - Online Bookstore`
- **Evaluation Interval:** `1m` | **Pending Duration (`for`):** `2m`
- **Expression A (5xx Error Rate %):**
  ```promql
  (sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.001) * 100
  ```
- **Expression B (Minimum-Traffic Guard):**
  ```promql
  sum(rate(http_requests_total[5m])) or vector(0)
  ```
- **Alert Condition C:** `$A > 5 && $B > 0.05`
  Requiring total traffic above `0.05 req/s` (`$B > 0.05`) combined with `clamp_min(..., 0.001)` prevents false alerts when the service is idle or when an isolated error occurs at near-zero traffic.

**Controlled Alert Test:**
Generate periodic `500` responses across multiple scrape intervals using `/api/simulate-error`:
```bash
for i in $(seq 1 12); do curl -s http://localhost:8080/api/simulate-error > /dev/null; sleep 15; done
```
Observe the alert transition `Normal` -> `Pending` -> `Firing` in Grafana (`Alerting -> Alert rules`).

---

## Submission Documentation

For the complete project report, architecture summary, PromQL explanations, evidence checklist, and submission placeholders, see [SUBMISSION.md](SUBMISSION.md).

- **Forked GitHub Repository:** https://github.com/Mahijindal321/SSED-ESE-Set-A
- **Pull Request URL:** `<PULL_REQUEST_URL>`
- **Student Name / Roll Number:** `<YOUR_NAME>` / `<YOUR_ROLL_NUMBER>`

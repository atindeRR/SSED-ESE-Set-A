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

# Implementation, Deployment & Verification Guide (Solution)

## 1. Architecture & Repository Layout

- **Application (`backend/`, `frontend/`)**
  - `backend/src/server.js`: Express REST API (`/health`, `/api/books`, `/api/orders`, `/metrics`) backed by PostgreSQL (`DATABASE_URL`), instrumented with `prom-client` (`http_requests_total` + default Node/process metrics), with database startup retry logic.
  - `frontend/src/main.jsx` & `frontend/nginx.conf`: React + Vite SPA served by Nginx on port `80`, reverse-proxying `/api/`, `/health`, and `/metrics` to `http://backend:3000`.
- **Docker Containerization (`docker-compose.yml`, `backend/Dockerfile`, `frontend/Dockerfile`)**
  - Multi-stage ARM64-compatible frontend build (`node:22-alpine` -> `nginx:1.27-alpine`) and optimized non-root `node:22-alpine` backend image.
  - Target images:
    - `krishnaaaa12/bookstore-backend:1.0.0` (`https://hub.docker.com/r/krishnaaaa12/bookstore-backend`)
    - `krishnaaaa12/bookstore-frontend:1.0.0` (`https://hub.docker.com/r/krishnaaaa12/bookstore-frontend`)
- **Kubernetes Manifests (`k8s/`)**
  - `00-namespace.yaml`: `bookstore` Namespace
  - `01-configmap.yaml`: `bookstore-config` (`PORT=3000`, `DB_HOST=postgres.bookstore.svc.cluster.local`, `DB_PORT=5432`, `POSTGRES_DB=bookstore`)
  - `02-secret.yaml`: `bookstore-secret` (`POSTGRES_USER`, `POSTGRES_PASSWORD` — local/dev placeholder values matching `.env.example`)
  - `03-database-pvc.yaml`: `postgres-pvc` (`1Gi`, `ReadWriteOnce`, `standard`)
  - `04-database.yaml`: PostgreSQL `16-alpine` Deployment + `ClusterIP` Service (`postgres:5432`)
  - `05-backend.yaml`: Backend Deployment (`replicas: 2`, `/health` readiness & liveness probes, CPU/memory requests & limits, Service DNS `DATABASE_URL`, Prometheus scrape annotations) + `ClusterIP` Service (`backend:3000`)
  - `06-frontend.yaml`: Frontend Deployment (`replicas: 2`, CPU/memory requests & limits, `/` probes) + `NodePort` Service (`frontend:80`, nodePort `30080`)
  - `07-ingress.yaml`: `bookstore-ingress` (`ingressClassName: nginx`, host `bookstore.local`)
  - `08-hpa.yaml`: `backend-hpa` (`autoscaling/v2`, 2–5 replicas at 70% CPU utilization)
- **Monitoring & Alerting (`prometheus/`, `grafana/`, `k8s/monitoring/`)**
  - `prometheus/prometheus.yml`: Scrapes `bookstore-backend` endpoints in `bookstore` namespace, `kube-state-metrics`, and `kubernetes-cadvisor`.
  - `grafana/dashboards/online-bookstore-monitoring.json`: Exported **Online Bookstore Monitoring** dashboard with 4 panels.
  - `grafana/provisioning/alerting/bookstore-alerts.yaml`: Provisioned alert rule **High HTTP 5xx Error Rate (>5%)**.

## 2. How to Run Locally with Docker Compose

```bash
cp .env.example .env
docker compose up -d --build
./scripts/verify.sh compose
```

- Frontend (via Nginx reverse proxy): `http://127.0.0.1:8081/`
- Backend health (direct): `http://127.0.0.1:3001/health`
- API catalogue (via Nginx): `http://127.0.0.1:8081/api/books`
- Metrics (via Nginx): `http://127.0.0.1:8081/metrics`

*(Default host ports `8081` and `3001` are parameterized via `FRONTEND_PORT` and `BACKEND_PORT` in `.env.example` to avoid conflicts with other local services on `8080`/`3000`.)*

## 3. How to Deploy to Kubernetes (Docker Desktop / Kind / Minikube)

```bash
# 1. Build (and optionally push) images
docker build -t krishnaaaa12/bookstore-backend:1.0.0 ./backend
docker build -t krishnaaaa12/bookstore-frontend:1.0.0 ./frontend
# docker push krishnaaaa12/bookstore-backend:1.0.0
# docker push krishnaaaa12/bookstore-frontend:1.0.0

# 2. Deploy Online Bookstore to the `bookstore` namespace
./scripts/deploy-bookstore.sh

# 3. Deploy Prometheus, kube-state-metrics, and Grafana to the `monitoring` namespace
./scripts/deploy-monitoring.sh
```

### Accessing Services Locally (`kubectl port-forward`)

On Docker Desktop Kind-mode (macOS), NodePorts (`30080`, `30090`, `30300`) are bound inside the Kind node container, so forward them to localhost:

```bash
kubectl port-forward -n bookstore svc/frontend 18080:80 &
kubectl port-forward -n monitoring svc/prometheus 19090:9090 &
kubectl port-forward -n monitoring svc/grafana 13000:3000 &
```

- **Online Bookstore UI:** `http://127.0.0.1:18080/`
- **Prometheus UI & Targets:** `http://127.0.0.1:19090/targets`
- **Grafana UI:** `http://127.0.0.1:13000/` (default dev credentials from `k8s/monitoring/04-grafana.yaml`: `admin` / `change-me-admin`)

### Verification

```bash
K8S_FRONTEND_URL=http://127.0.0.1:18080 \
K8S_PROMETHEUS_URL=http://127.0.0.1:19090 \
K8S_GRAFANA_URL=http://127.0.0.1:13000 \
./scripts/verify.sh all
```

## 4. PromQL Queries & Interpretation

1. **HTTP request rate**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   Computes total per-second request throughput across all backend pods over a 5-minute rate window (observed: `0.786` – `0.993` req/s under test traffic).

2. **HTTP requests grouped by status code**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   Aggregates cumulative HTTP requests across backend pods grouped by `status_code` (`200`, `201`, `500`), making error spikes immediately visible.

3. **CPU usage for containers in the `bookstore` namespace**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   Measures total CPU cores consumed by application containers in `bookstore` (excluding pause `POD` containers) using Kubernetes cAdvisor metrics (observed: `~0.016` – `0.022` cores).

## 5. Grafana Dashboard & Alerting

- **Dashboard (`Online Bookstore Monitoring`)**: Provisioned via `grafana/dashboards/online-bookstore-monitoring.json` with 4 panels:
  1. *HTTP Request Rate Over Time*
  2. *HTTP Requests Grouped by Status Code*
  3. *Backend CPU Usage*
  4. *Backend Pod Availability & Readiness* (powered by `kube-state-metrics`)
- **Alert Rule (`High HTTP 5xx Error Rate (>5%)`)**: Provisioned in `grafana/provisioning/alerting/bookstore-alerts.yaml` (evaluation interval `30s`, `for: 2m`):
  - **Query A (Error %):** `((sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100`
  - **Query B (Traffic rate):** `sum(rate(http_requests_total[5m])) or vector(0)`
  - **Condition C:** `$A > 5 && $B > 0.05`
  - **Avoiding false alerts at zero traffic:** `or vector(0)` prevents `NoData` when no 5xx errors exist yet, `clamp_min(..., 0.001)` prevents division by zero, and the `$B > 0.05` minimum-traffic guard ensures low/idle traffic cannot trigger false alerts.
  - **Controlled test:** Verified by sending `POST /api/books` payloads with non-numeric `price` (`"not-a-number"`), generating HTTP `500` responses (`~13.85%` – `14.49%` 5xx rate at `~0.99` req/s) for over 2 minutes until the alert transitioned `Normal` → `Pending` → `Firing`.

## 6. Evidence & Screenshots

Genuine screenshots captured from the running Kubernetes deployment are stored in `screenshots/`:

- `screenshots/01-bookstore-frontend.png` — Online Bookstore frontend loading books from PostgreSQL via Nginx & Backend API
- `screenshots/02-prometheus-targets.png` — Prometheus Targets (`bookstore-backend`, `kube-state-metrics`, `kubernetes-cadvisor` all `UP`)
- `screenshots/03-promql-query1-rate.png` — PromQL Query 1 (`sum(rate(http_requests_total[5m]))`)
- `screenshots/04-promql-query2-status.png` — PromQL Query 2 (`sum by (status_code) (http_requests_total)`)
- `screenshots/05-promql-query3-cpu.png` — PromQL Query 3 (`container_cpu_usage_seconds_total` in `bookstore`)
- `screenshots/06-grafana-dashboard.png` — Grafana **Online Bookstore Monitoring** dashboard (all 4 panels live)
- `screenshots/07-grafana-alerting.png` — Grafana Alert rules list showing `1 firing`
- `screenshots/08-grafana-alert-rule-detail.png` — `High HTTP 5xx Error Rate (>5%)` alert rule in `Firing` state with evaluated values
- `screenshots/09-k8s-verification-output.png` — `kubectl` status (`bookstore` and `monitoring` namespaces) and live API verification (`/health`, `/api/books`, `POST /api/orders`)
- `screenshots/10-backend-metrics-endpoint.png` — Live backend Prometheus `/metrics` endpoint output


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

# Implementation & Submission Documentation

> **Note:** Kubernetes image downloads/cluster deployment have not yet been executed in this environment. Replace registry placeholders or load images locally into Minikube once your cluster is ready, then fill in the verification evidence and screenshots below.

## 1. Repository Architecture

- `backend/` — Node.js/Express REST API (`server.js`) with PostgreSQL (`pg`), `/health` database readiness/liveness probe, and Prometheus instrumentation (`/metrics` via `prom-client`).
- `frontend/` — React + Vite UI served via Nginx (`nginx.conf`) in a multi-stage Docker build, proxying `/api/` and `/metrics` to `http://backend:3000`.
- `k8s/` — Standard Kubernetes manifests for the `bookstore` Namespace:
  - `00-namespace.yaml` — `bookstore` Namespace
  - `01-configmap.yaml` — Non-sensitive configuration (`PORT`, `DB_HOST`, `DB_PORT`, `POSTGRES_DB`)
  - `02-secret.yaml` — PostgreSQL credentials (`POSTGRES_USER`, `POSTGRES_PASSWORD`)
  - `03-database-pvc.yaml` — 1Gi `ReadWriteOnce` PersistentVolumeClaim (`postgres-pvc`)
  - `04-database.yaml` — PostgreSQL 16 Deployment (`Recreate` strategy, `PGDATA` subpath, probes) and `ClusterIP` Service (`postgres`)
  - `05-backend.yaml` — Backend Deployment (ConfigMap/Secret env interpolation for `DATABASE_URL`, `/health` probes, resource requests/limits, Prometheus annotations) and `ClusterIP` Service (`backend`)
  - `06-frontend.yaml` — Frontend Deployment (resource requests/limits, HTTP probes) and `NodePort` Service (`frontend` on port `30080`)
  - `07-ingress.yaml` — Ingress (`bookstore.local` -> `frontend:80`)
  - `08-hpa.yaml` — `HorizontalPodAutoscaler` (`backend-hpa`, CPU 70%, 1–4 replicas)
  - `monitoring/prometheus.yaml` & `monitoring/grafana.yaml` — Optional Kubernetes deployment manifests for Prometheus (`NodePort 30090`) and Grafana (`NodePort 30300`)
- `prometheus/` — `prometheus.yml` (Kubernetes scrape config targeting `backend.bookstore.svc.cluster.local:3000`) and `prometheus.docker.yml` (Docker Compose scrape config targeting `backend:3000`).
- `grafana/` — `online-bookstore-dashboard.json` (**Online Bookstore Monitoring** dashboard export), datasource/dashboard provisioning files, and `provisioning/alerting/high-5xx-error-rate.yaml` (alert rule for HTTP 5xx > 5% for 2m).
- `docker-compose.yml` — Local full-stack composition (`db`, `backend`, `frontend`, `prometheus`, `grafana`).

---

## 2. Q1 Setup & Deployment Steps

### Part A — Build & Push Docker Images

```bash
# Build backend and frontend images
docker build -t shriyans3000/bookstore-backend:1.0.0 ./backend
docker build -t shriyans3000/bookstore-frontend:1.0.0 ./frontend

# Optional: push to Docker Hub (requires docker login)
docker push shriyans3000/bookstore-backend:1.0.0
docker push shriyans3000/bookstore-frontend:1.0.0

# Or load directly into Minikube without pulling from Docker Hub
minikube image load shriyans3000/bookstore-backend:1.0.0
minikube image load shriyans3000/bookstore-frontend:1.0.0
```

- **Docker Hub / Registry Images (configured in manifests):**
  - Backend: `shriyans3000/bookstore-backend:1.0.0` (verify/push pending)
  - Frontend: `shriyans3000/bookstore-frontend:1.0.0` (verify/push pending)

### Local Verification with Docker Compose

```bash
docker compose up --build -d
```

- Frontend: `http://localhost:8080`
- Backend API / Health / Metrics: `http://localhost:3000/api/books`, `http://localhost:3000/health`, `http://localhost:3000/metrics`
- Prometheus: `http://localhost:9090`
- Grafana: `http://localhost:3001` (default credentials: `admin` / `admin`)

### Part B — Deploy to Kubernetes

```bash
kubectl apply -f k8s/00-namespace.yaml
kubectl apply -f k8s/01-configmap.yaml
kubectl apply -f k8s/02-secret.yaml
kubectl apply -f k8s/03-database-pvc.yaml
kubectl apply -f k8s/04-database.yaml
kubectl apply -f k8s/05-backend.yaml
kubectl apply -f k8s/06-frontend.yaml
# Optional: Ingress requires an Ingress controller (e.g., `minikube addons enable ingress`);
# NodePort (port 30080 on Service `frontend`) works without Ingress.
kubectl apply -f k8s/07-ingress.yaml
# HPA requires metrics-server (`minikube addons enable metrics-server`)
kubectl apply -f k8s/08-hpa.yaml
```

Enable `metrics-server` in Minikube (required for `backend-hpa` in `08-hpa.yaml`):

```bash
minikube addons enable metrics-server
kubectl get pods -n kube-system -l k8s-app=metrics-server
```

Verify Q1 resources:

```bash
kubectl get pods -n bookstore
kubectl get svc -n bookstore
kubectl get pvc -n bookstore
kubectl get hpa -n bookstore
kubectl top pods -n bookstore
kubectl get ingress -n bookstore
```

Access the application:

```bash
# Option 1: Minikube NodePort service URL
minikube service frontend -n bookstore --url

# Option 2: Port-forward
kubectl port-forward -n bookstore svc/frontend 8080:80

# Option 3: Ingress (after `minikube addons enable ingress` and mapping `bookstore.local` to Minikube IP)
curl -H "Host: bookstore.local" http://<MINIKUBE_IP>/api/books
```

Test listing books and placing a demo order:

```bash
curl http://localhost:8080/api/books
curl -X POST http://localhost:8080/api/orders \
  -H "Content-Type: application/json" \
  -d '{"bookIds":[1]}'
```

---

## 3. Q2 Monitoring, Dashboarding & Alerting Setup

### Deploy Prometheus and Grafana on Kubernetes

```bash
kubectl create configmap grafana-dashboard-json \
  --from-file=online-bookstore-dashboard.json=grafana/online-bookstore-dashboard.json \
  -n bookstore --dry-run=client -o yaml | kubectl apply -f -

kubectl create configmap grafana-alerting-rules \
  --from-file=high-5xx-error-rate.yaml=grafana/provisioning/alerting/high-5xx-error-rate.yaml \
  -n bookstore --dry-run=client -o yaml | kubectl apply -f -

kubectl apply -f k8s/monitoring/prometheus.yaml
kubectl apply -f k8s/monitoring/grafana.yaml
```

Access Prometheus (`30090`) and Grafana (`30300`):

```bash
kubectl port-forward -n bookstore svc/prometheus 9090:9090
kubectl port-forward -n bookstore svc/grafana 3001:3000
```

### PromQL Queries & Interpretation

1. **HTTP request rate (5m rolling average):**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   Measures total requests per second across all routes and status codes in the backend.

2. **HTTP requests grouped by status code:**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   Displays cumulative request counts broken down by HTTP status code (`200`, `201`, `400`, `500`, etc.) to identify success vs. client/server error trends.

3. **CPU usage for containers in the `bookstore` namespace:**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   Calculates total CPU cores consumed by application containers in the `bookstore` namespace (requires cAdvisor/kubelet metrics; `rate(process_cpu_seconds_total{job="bookstore-backend"}[5m])` is also included as a fallback in the dashboard).

### Grafana Dashboard & Alert Rule

- **Dashboard:** [grafana/online-bookstore-dashboard.json](grafana/online-bookstore-dashboard.json) (**Online Bookstore Monitoring**)
  1. *HTTP Request Rate Over Time* (`sum(rate(http_requests_total[5m]))`)
  2. *HTTP Requests Grouped by Status Code* (`sum by (status_code) (http_requests_total)`)
  3. *Backend CPU Usage* (`container_cpu_usage_seconds_total` + `process_cpu_seconds_total` fallback)
  4. *Backend Pod Availability & Readiness* (`kube_pod_status_ready` + `up{job="bookstore-backend"}` fallback)
  5. *HTTP 5xx Error Rate (%)* (visualizes the 5% threshold)
- **Alert Rule:** [grafana/provisioning/alerting/high-5xx-error-rate.yaml](grafana/provisioning/alerting/high-5xx-error-rate.yaml)
  - **Rule Name:** `High HTTP 5xx Error Rate (> 5%)`
  - **Evaluation Interval:** `1m`, **Pending Period (`for`):** `2m`
  - **Expression:**
    - `A`: `((sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100`
    - `B`: `sum(rate(http_requests_total[5m])) or vector(0)`
    - `C` (condition): `$A > 5 && $B >= 0.01`
  - **False-Alert Prevention:** Combining `clamp_min(..., 0.001)` with the minimum-traffic guard `$B >= 0.01` (at least 3 requests over a 5m window) and `noDataState: OK` ensures that zero-traffic periods or a single isolated error do not cause division-by-zero or false-positive alerts.

### Controlled Alert Verification Procedure

Once deployed, generate a brief mix of normal requests and invalid requests that trigger `500` responses (e.g., non-numeric `price` on `POST /api/books`):

```bash
# Generate baseline 200 traffic + controlled 500 error traffic (> 5% error ratio)
for i in {1..10}; do curl -s http://localhost:8080/api/books >/dev/null; done
for i in {1..5}; do
  curl -s -X POST http://localhost:8080/api/books \
    -H "Content-Type: application/json" \
    -d '{"title":"Alert Test","author":"Test","price":"invalid-number"}' >/dev/null
done
```

---

## 4. Submission Checklist (To Complete After Cluster Deployment)

- **Student Name:** _[Enter Name]_
- **University Roll Number:** _[Enter Roll Number]_
- **Forked GitHub Repository:** `https://github.com/Shriyans3000/SSED-ESE-Set-A`
- **Pull Request URL:** _[Pending — create after pushing]_
- **Application URL:** _[Pending live Minikube/Ingress verification]_
- **Screenshots / Evidence:** _[Pending — capture `kubectl get pods/svc/pvc`, bookstore UI, `/metrics`, Prometheus Targets `UP`, PromQL outputs, Grafana panels, and Alert rule Firing/Pending state]_

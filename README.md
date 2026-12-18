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

# Solution & Verification Documentation

## 1. Container Images (Docker Hub)

| Component | Dockerfile | Image Tag | Docker Hub URL |
|---|---|---|---|
| Backend (Node.js/Express) | `backend/Dockerfile` | `arnav9023/bookstore-backend:1.0.0` | https://hub.docker.com/r/arnav9023/bookstore-backend |
| Frontend (React/Vite + Nginx) | `frontend/Dockerfile` | `arnav9023/bookstore-frontend:1.0.0` | https://hub.docker.com/r/arnav9023/bookstore-frontend |

Build and push commands:
```bash
docker build -t arnav9023/bookstore-backend:1.0.0 ./backend
docker build -t arnav9023/bookstore-frontend:1.0.0 ./frontend
docker push arnav9023/bookstore-backend:1.0.0
docker push arnav9023/bookstore-frontend:1.0.0
```

## 2. Kubernetes Deployment (`bookstore` Namespace)

Manifests in `k8s/`:
- `k8s/00-namespace.yaml`: `bookstore` Namespace
- `k8s/01-configmap.yaml`: `bookstore-config` (`PORT`, `DB_HOST=postgres.bookstore.svc.cluster.local`, `DB_PORT=5432`, `POSTGRES_DB=bookstore`)
- `k8s/02-secret.yaml`: `bookstore-secret` (`POSTGRES_USER`, `POSTGRES_PASSWORD`)
- `k8s/03-database-pvc.yaml`: `postgres-pvc` (`1Gi`, `ReadWriteOnce`)
- `k8s/04-database.yaml`: PostgreSQL 16 Deployment & `ClusterIP` Service (`postgres:5432`)
- `k8s/05-backend.yaml`: Backend Deployment (`DATABASE_URL` assembled from ConfigMap/Secret, resource requests/limits, `/health` liveness & readiness probes, Prometheus annotations) & `ClusterIP` Service (`backend:3000`)
- `k8s/06-frontend.yaml`: Frontend Deployment (resource requests/limits, `/` probes) & `NodePort` Service (`frontend:80` -> `30080`)
- `k8s/07-ingress.yaml`: NGINX Ingress (`bookstore-ingress`) routing `/` to `frontend:80`
- `k8s/08-hpa.yaml`: HorizontalPodAutoscaler (`backend-hpa`, 1–3 replicas at 70% CPU)

Apply & verify:
```bash
minikube addons enable ingress
minikube addons enable metrics-server
kubectl apply -f k8s/
kubectl get pods,svc,pvc,ingress,hpa -n bookstore
```

## 3. Application & Monitoring URLs (Minikube)

- **Frontend (Ingress):** `http://192.168.49.2/` (or `kubectl port-forward -n bookstore svc/frontend 8080:80` -> `http://localhost:8080/`)
- **Frontend (NodePort):** `http://192.168.49.2:30080/`
- **Backend Health / API (via Ingress proxy):** `http://192.168.49.2/health`, `http://192.168.49.2/api/books`, `http://192.168.49.2/api/orders`, `http://192.168.49.2/metrics`
- **Prometheus UI:** `http://192.168.49.2:30090/` (or `kubectl port-forward -n monitoring svc/monitoring-kube-prometheus-prometheus 9090:9090`)
- **Grafana UI:** `http://192.168.49.2:30300/` (credentials: `admin` / `admin`, or `kubectl port-forward -n monitoring svc/monitoring-grafana 3000:80`)

Verify catalogue & demo order via CLI:
```bash
curl -s http://192.168.49.2/api/books
curl -s -X POST http://192.168.49.2/api/orders -H "Content-Type: application/json" -d '{"bookIds":[1]}'
```

## 4. Monitoring, PromQL Queries & Grafana Setup

Prometheus & Grafana stack installed in the `monitoring` Namespace using `monitoring/prometheus-stack-values.yaml` (and standalone scrape reference in `prometheus/prometheus.yml`):
```bash
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm repo update
helm upgrade --install monitoring prometheus-community/kube-prometheus-stack \
  -n monitoring --create-namespace -f monitoring/prometheus-stack-values.yaml
```

### PromQL Queries & Interpretations
1. **HTTP Request Rate:**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   Computes the aggregate per-second rate of HTTP requests across all routes, methods, and status codes over a 5-minute sliding window (observed: `0.908 req/s`).
2. **HTTP Requests Grouped by Status Code:**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   Aggregates cumulative HTTP request counts grouped by HTTP response status code (observed: `200: 361`, `201: 6`, `500: 66`).
3. **CPU Usage for Containers in `bookstore` Namespace:**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   Sums CPU core utilization across all application containers in `bookstore`, excluding empty/pause (`POD`) cgroup entries (observed: `0.031 cores`).

### Grafana Dashboard & Alerting
- **Dashboard JSON:** `monitoring/grafana-dashboard.json` (**Online Bookstore Monitoring**, 4 panels: HTTP Request Rate Over Time, HTTP Requests Grouped by Status Code, Backend & Bookstore CPU Usage, Backend Pod Readiness & Availability via `kube-state-metrics`).
- **Alert Rule JSON:** `monitoring/alert-rule.json` (**Bookstore High 5xx Error Rate**).
  - **5xx Percentage (`A` -> `C`):** `((sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100`
  - **Minimum-Traffic Guard (`B` -> `D`):** `sum(rate(http_requests_total[5m]))`
  - **Condition (`E`):** `$C > 5 && $D > 0.1` with evaluation interval `30s` and `for: 2m`. Requiring `total_rate > 0.1 req/s` prevents false positives during idle periods when only 15s Prometheus `/metrics` scrapes (`~0.067 req/s`) occur, while `or vector(0)` prevents `NoData` when zero 5xx responses have occurred.
  - **Controlled Test:** Triggered `GET /api/simulate-error` alongside `GET /api/books` for ~165s; rule progressed `Normal` -> `Pending` (`12.4%`–`22.2%`) -> `Alerting` (`24.34%` 5xx at `0.85 req/s`).

Full recorded CLI & API verification outputs are stored in `evidence/verification-outputs.txt`.


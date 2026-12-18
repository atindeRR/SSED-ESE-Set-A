# SET A â€” ESE Question Paper SSED (AI316B)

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

### Part A â€” Docker Containerization (10 Marks)

1. Review the supplied frontend and backend source code.
2. Create or optimize Dockerfiles for the React frontend and Node.js backend.
3. Use a multi-stage build for the frontend and an appropriately optimized backend image.
4. Build and tag both images.
5. Push both images to Docker Hub or another accessible registry.
6. Ensure the backend receives its PostgreSQL connection string through environment variables.

### Part B â€” Kubernetes Deployment (30 Marks)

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

### Part A â€” Application Metrics and Prometheus (20 Marks)

1. Verify that the backend exposes Prometheus-compatible metrics at `/metrics`.
2. If required, instrument the backend using a Prometheus client library.
3. Ensure that the metrics include HTTP request counts and process/container metrics where available.
4. Configure Prometheus to scrape the backend Service in the `bookstore` Namespace.
5. Verify that the backend scrape target is `UP`.
6. Execute and explain these PromQL queries. Adjust label names only when your instrumentation uses different names.

**Query 1 â€” HTTP request rate**
```promql
sum(rate(http_requests_total[5m]))
```

**Query 2 â€” HTTP requests grouped by status code**
```promql
sum by (status_code) (http_requests_total)
```

**Query 3 â€” CPU usage for containers in the bookstore namespace**
```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```

### Part B â€” Grafana Dashboard (15 Marks)

Connect Grafana to Prometheus and create a dashboard named **Online Bookstore Monitoring**.

Include the following panels:

1. HTTP request rate over time.
2. HTTP requests grouped by status code.
3. Backend CPU usage.
4. Backend Pod availability or readiness, if kube-state-metrics is available.

For each panel, provide a meaningful title, correct query, and suitable visualization.

### Part C â€” Alerting (10 Marks)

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

### Part D â€” Verification and Documentation (5 Marks)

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

# Solution & Deployment Documentation

## 1. Container Images (Docker Hub)

- **Backend Image:** `nucklehead0907/bookstore-backend:1.0` (`nucklehead0907/bookstore-backend:latest`)  
  - Registry URL: https://hub.docker.com/r/nucklehead0907/bookstore-backend
  - Dockerfile: [`backend/Dockerfile`](backend/Dockerfile) (`node:20-alpine`, non-root `node` user, connects to PostgreSQL via `DATABASE_URL` or `DB_HOST`/`DB_PORT`/`DB_NAME`/`POSTGRES_USER`/`POSTGRES_PASSWORD` environment variables)
- **Frontend Image:** `nucklehead0907/bookstore-frontend:1.0` (`nucklehead0907/bookstore-frontend:latest`)  
  - Registry URL: https://hub.docker.com/r/nucklehead0907/bookstore-frontend
  - Dockerfile: [`frontend/Dockerfile`](frontend/Dockerfile) (multi-stage build: `node:20-alpine` Vite builder -> `nginx:1.27-alpine` serving static bundle and reverse-proxying `/api/`, `/health`, and `/metrics` to `http://backend:3000`)

### Build & Push Commands
```bash
docker build -t nucklehead0907/bookstore-backend:1.0 -t nucklehead0907/bookstore-backend:latest ./backend
docker build -t nucklehead0907/bookstore-frontend:1.0 -t nucklehead0907/bookstore-frontend:latest ./frontend

docker push nucklehead0907/bookstore-backend:1.0
docker push nucklehead0907/bookstore-backend:latest
docker push nucklehead0907/bookstore-frontend:1.0
docker push nucklehead0907/bookstore-frontend:latest
```

---

## 2. Kubernetes Deployment (Q1)

### Manifests Overview (`k8s/`)
| File | Resource(s) | Purpose |
|---|---|---|
| [`k8s/00-namespace.yaml`](k8s/00-namespace.yaml) | `Namespace/bookstore` | Dedicated namespace for the Online Bookstore |
| [`k8s/01-configmap.yaml`](k8s/01-configmap.yaml) | `ConfigMap/bookstore-config` | `DB_HOST` (`postgres.bookstore.svc.cluster.local`), `DB_PORT` (`5432`), `POSTGRES_DB` (`bookstore`), `PORT` (`3000`) |
| [`k8s/02-secret.yaml`](k8s/02-secret.yaml) | `Secret/bookstore-secret` | PostgreSQL credentials (`POSTGRES_USER`, `POSTGRES_PASSWORD`) |
| [`k8s/03-database-pvc.yaml`](k8s/03-database-pvc.yaml) | `PersistentVolumeClaim/postgres-pvc` | `1Gi` `ReadWriteOnce` persistent storage for PostgreSQL |
| [`k8s/04-database.yaml`](k8s/04-database.yaml) | `Deployment/postgres`, `Service/postgres` | PostgreSQL 16 (`ClusterIP` on port `5432`) with PVC mount & `pg_isready` probes |
| [`k8s/05-backend.yaml`](k8s/05-backend.yaml) | `Deployment/backend`, `Service/backend` | Node.js API (`ClusterIP` on port `3000`), `/health` liveness & readiness probes, CPU/memory requests & limits, Prometheus scrape annotations |
| [`k8s/06-frontend.yaml`](k8s/06-frontend.yaml) | `Deployment/frontend`, `Service/frontend` | React/Nginx frontend (`NodePort` `30081`), CPU/memory requests & limits |
| [`k8s/07-ingress.yaml`](k8s/07-ingress.yaml) | `Ingress/bookstore-ingress` | Standard `nginx` Ingress routing `/` -> `frontend:80`, `/api` & `/health` & `/metrics` -> `backend:3000` |
| [`k8s/08-hpa.yaml`](k8s/08-hpa.yaml) | `HorizontalPodAutoscaler/backend-hpa` | Autoscaling `backend` from 1 to 3 replicas at 70% CPU |

### Deploy & Verify Q1
```bash
kubectl apply -f k8s/00-namespace.yaml -f k8s/01-configmap.yaml -f k8s/02-secret.yaml \
  -f k8s/03-database-pvc.yaml -f k8s/04-database.yaml -f k8s/05-backend.yaml \
  -f k8s/06-frontend.yaml -f k8s/08-hpa.yaml

# Verify pods, services, and PVC
kubectl get pods -n bookstore
kubectl get svc -n bookstore
kubectl get pvc -n bookstore

# Expose frontend locally (or access Minikube NodePort 30081)
kubectl port-forward -n bookstore svc/frontend 8081:80
```

- **Frontend URL:** `http://localhost:8081` (or `http://<minikube-ip>:30081`)
- **API Verification:**
  ```bash
  curl http://localhost:8081/api/books
  curl -X POST http://localhost:8081/api/orders -H "Content-Type: application/json" -d '{"bookIds":[1]}'
  curl http://localhost:8081/health
  curl http://localhost:8081/metrics
  ```

---

## 3. Monitoring, Dashboarding & Alerting (Q2)

### Monitoring Stack Manifests (`k8s/monitoring/` & `prometheus/prometheus.yml`)
- [`prometheus/prometheus.yml`](prometheus/prometheus.yml): Scrape configuration for `prometheus`, `bookstore-backend` (`backend.bookstore.svc.cluster.local:3000/metrics`), `kube-state-metrics` (`kube-state-metrics.monitoring.svc.cluster.local:8080`), and `kubernetes-cadvisor` (kubelet cAdvisor metrics).
- [`k8s/monitoring/00-monitoring-namespace.yaml`](k8s/monitoring/00-monitoring-namespace.yaml): `Namespace/monitoring`
- [`k8s/monitoring/01-prometheus.yaml`](k8s/monitoring/01-prometheus.yaml): Prometheus `v2.54.1` with RBAC `ClusterRole` & `NodePort` `30090`
- [`k8s/monitoring/02-kube-state-metrics.yaml`](k8s/monitoring/02-kube-state-metrics.yaml): `kube-state-metrics` `v2.13.0` with RBAC
- [`k8s/monitoring/03-grafana.yaml`](k8s/monitoring/03-grafana.yaml): Grafana `11.2.2` with provisioned Prometheus datasource (`NodePort` `30300`, default login `admin`/`admin`)

### Deploy & Access Monitoring
```bash
kubectl apply -f k8s/monitoring/
kubectl get pods -n monitoring

kubectl port-forward -n monitoring svc/prometheus 9091:9090
kubectl port-forward -n monitoring svc/grafana 3001:3000
```
- **Prometheus UI:** `http://localhost:9091` (Targets page: `http://localhost:9091/targets`)
- **Grafana UI:** `http://localhost:3001` (Username: `admin`, Password: `admin`)

### PromQL Queries & Explanations
1. **HTTP Request Rate:**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   Computes the aggregate per-second rate of HTTP requests across all routes and status codes over a 5-minute rolling window.

2. **HTTP Requests Grouped by Status Code:**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   Aggregates total HTTP request counts grouped by HTTP response `status_code` (`200`, `201`, `500`, etc.) to monitor normal vs. error traffic.

3. **CPU Usage for Containers in `bookstore` Namespace:**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   Measures total CPU cores consumed by all workload containers in the `bookstore` namespace (filtering out empty container labels and `POD` pause containers) using cAdvisor metrics.

### Grafana Dashboard (`grafana/online-bookstore-dashboard.json`)
Dashboard Name: **Online Bookstore Monitoring**
1. **HTTP Request Rate Over Time** (`timeseries`) â€” `sum(rate(http_requests_total[5m]))`
2. **HTTP Requests Grouped by Status Code** (`timeseries`) â€” `sum by (status_code) (http_requests_total)`
3. **Backend CPU Usage** (`timeseries`) â€” cAdvisor `container_cpu_usage_seconds_total{namespace="bookstore", container="backend"}` and Node.js `process_cpu_seconds_total`
4. **Backend Pod Readiness** (`stat`) â€” `sum(kube_pod_status_ready{namespace="bookstore", pod=~"backend-.*", condition="true"})`
5. **HTTP 5xx Error Rate (%)** (`timeseries`) â€” 5xx error percentage with 5% threshold line

### Alert Rule Configuration (`grafana/alert-rule.json`)
- **Rule Name:** `High HTTP 5xx Error Rate (>5%)`
- **Folder / Group:** `Bookstore Alerts` / `bookstore-http-alerts`
- **Evaluation Interval:** `30s` | **Pending Period (`for`):** `2m`
- **Condition PromQL:**
  ```promql
  ((sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100 and (sum(rate(http_requests_total[5m])) > 0.01)
  ```
- **False-Alert Prevention:**
  - `and (sum(rate(http_requests_total[5m])) > 0.01)` requires a minimum traffic rate (`> 0.01 req/s`) before evaluating the error percentage.
  - `noDataState: OK` keeps the rule in `Normal` state during idle/zero-traffic periods.
  - `or vector(0)` ensures that when traffic is active with zero 5xx responses, the expression evaluates cleanly to `0%` instead of `NoData`.
- **Controlled Test Procedure:**
  Generate normal requests and simulated HTTP 500 errors via `/api/error-test`:
  ```bash
  for i in $(seq 1 25); do curl -s http://localhost:8081/api/error-test > /dev/null; done
  ```
  The 5xx error ratio exceeds 5%, transitioning the alert from `Normal` -> `Pending` -> `Firing` after 2 consecutive minutes.


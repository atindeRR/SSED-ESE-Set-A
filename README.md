# Online Bookstore — Kubernetes Deployment & Monitoring (SSED ESE Set A)

- **Student Name:** Yatharth
- **Registration Number:** `202401100300287`
- **Branch:** CSE AI D
- **Forked Repository:** https://github.com/01-YATHARTH/SSED-ESE-Set-A
- **Pull Request:** https://github.com/atindeRR/SSED-ESE-Set-A/pull/31
- **Docker Hub Images (Permanent Public Registry):**
  - Backend: `06yatharth/bookstore-backend:1.0.0` (also tagged `latest` — https://hub.docker.com/r/06yatharth/bookstore-backend)
  - Frontend: `06yatharth/bookstore-frontend:1.0.0` (also tagged `latest` — https://hub.docker.com/r/06yatharth/bookstore-frontend)
  - Database: `postgres:16-alpine` (configured in `k8s/04-database.yaml`)

## Application & Monitoring URLs (Local Kind Cluster `kind-ssed-lab`)

| Component | Service / Access Method | URL |
|---|---|---|
| Frontend (React + Nginx) | `svc/frontend` (NodePort `30085` / port-forward) | `http://localhost:8085` (`kubectl port-forward -n bookstore svc/frontend 8085:80`) |
| Backend API (`/api/books`, `/api/orders`, `/health`, `/metrics`) | `svc/backend` (ClusterIP `3000`, proxied via Nginx `/api/`) | `http://localhost:8085/api/books` |
| Prometheus UI & Targets | `svc/monitoring-kube-prometheus-prometheus` | `http://localhost:9090` (`kubectl port-forward -n monitoring svc/monitoring-kube-prometheus-prometheus 9090:9090`) |
| Grafana Dashboard (`Online Bookstore Monitoring`) | `svc/monitoring-grafana` (Secret-managed credentials) | `http://localhost:3001/d/bookstore-monitoring` (`kubectl port-forward -n monitoring svc/monitoring-grafana 3001:80`) |

## Setup & Deployment Instructions

### 1. Build and Push Container Images (Docker Hub)
- `backend/Dockerfile`: `node:20-alpine`, production dependencies (`npm install --omit=dev`), non-root `node` user, port `3000`.
- `frontend/Dockerfile`: Multi-stage build (`node:20-alpine` Vite build → `nginx:1.27-alpine`), port `80`, Nginx reverse-proxy for `/api/` and `/metrics`.

```bash
docker build -t 06yatharth/bookstore-backend:1.0.0 -t 06yatharth/bookstore-backend:latest ./backend
docker build -t 06yatharth/bookstore-frontend:1.0.0 -t 06yatharth/bookstore-frontend:latest ./frontend

docker push 06yatharth/bookstore-backend:1.0.0
docker push 06yatharth/bookstore-backend:latest
docker push 06yatharth/bookstore-frontend:1.0.0
docker push 06yatharth/bookstore-frontend:latest
```

### 2. Create Database Secret & Deploy Online Bookstore (`bookstore` namespace)
`k8s/05-backend.yaml` deploys `06yatharth/bookstore-backend:1.0.0` and `k8s/06-frontend.yaml` deploys `06yatharth/bookstore-frontend:1.0.0`. `k8s/02-secret.yaml` is kept as a sanitized placeholder template; create the live Secret out-of-band before applying workloads:

```bash
kubectl apply -f k8s/00-namespace.yaml
kubectl create secret generic bookstore-secret -n bookstore \
  --from-literal=POSTGRES_USER=bookstore \
  --from-literal=POSTGRES_PASSWORD='<YOUR_DB_PASSWORD>' \
  --from-literal=DATABASE_URL='postgresql://bookstore:<YOUR_DB_PASSWORD>@postgres:5432/bookstore'

kubectl apply -f k8s/01-configmap.yaml -f k8s/03-database-pvc.yaml -f k8s/04-database.yaml -f k8s/05-backend.yaml -f k8s/06-frontend.yaml -f k8s/07-ingress.yaml -f k8s/08-hpa.yaml
kubectl rollout status deployment/backend -n bookstore
kubectl rollout status deployment/frontend -n bookstore
kubectl get pods,svc,pvc,ingress -n bookstore
```

### 3. Deploy Monitoring Stack (Prometheus, Grafana, `kube-state-metrics`)
```bash
kubectl create namespace monitoring --dry-run=client -o yaml | kubectl apply -f -
kubectl create secret generic grafana-admin-secret -n monitoring \
  --from-literal=admin-user=admin \
  --from-literal=admin-password='<STRONG_GRAFANA_PASSWORD>'

helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm repo update
helm upgrade --install monitoring prometheus-community/kube-prometheus-stack \
  --namespace monitoring \
  --set grafana.admin.existingSecret=grafana-admin-secret \
  --set prometheus.prometheusSpec.serviceMonitorSelectorNilUsesHelmValues=false
kubectl apply -f prometheus/servicemonitor.yaml
```

## Verification Steps

1. **Pods, Services, and PVC:**
   ```bash
   kubectl get pods -n bookstore
   kubectl get svc -n bookstore
   kubectl get pvc -n bookstore
   ```
2. **Test Catalogue & Demo Order:**
   ```bash
   kubectl port-forward -n bookstore svc/frontend 8085:80
   curl http://localhost:8085/api/books
   curl -X POST http://localhost:8085/api/orders -H "Content-Type: application/json" -d '{"bookIds":[1]}'
   curl http://localhost:8085/metrics
   ```
3. **PromQL Queries Executed:**
   - **Query 1 (HTTP request rate):** `sum(rate(http_requests_total[5m]))` — Measures total HTTP requests per second across all backend pods.
   - **Query 2 (Requests by status code):** `sum by (status_code) (http_requests_total)` — Breaks down cumulative HTTP responses (`200`, `201`, `400`, `500`) to track success vs. error counts.
   - **Query 3 (Bookstore CPU usage):** `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))` — Measures total CPU cores consumed by application containers in the `bookstore` namespace.
4. **Grafana Dashboard & Alert Rule:**
   - Exported dashboard: [`grafana/online-bookstore-dashboard.json`](grafana/online-bookstore-dashboard.json)
   - Alert rule (`High HTTP 5xx Error Rate - Online Bookstore`): Fires when `(sum(rate(http_requests_total{status_code=~"5.."}[5m])) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100 > 5` **AND** `sum(rate(http_requests_total[5m])) > 0.05` (minimum-traffic guard preventing false alerts during idle periods) for `2m` consecutive minutes.
   - Evidence screenshots are saved in [`screenshots/`](screenshots/).

---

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

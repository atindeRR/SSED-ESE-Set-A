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

# Deployment & Monitoring Solution Guide

## 1. Docker Images & Containerization (Q1 Part A)

- **Backend Image:** [`raamanjal/bookstore-backend:v1`](https://hub.docker.com/r/raamanjal/bookstore-backend) ([`backend/Dockerfile`](backend/Dockerfile))
  - Uses `node:20-alpine`, installs production dependencies (`npm install --omit=dev`), and starts `node src/server.js` using `DATABASE_URL` / `PORT` environment variables.
- **Frontend Image:** [`raamanjal/bookstore-frontend:v1`](https://hub.docker.com/r/raamanjal/bookstore-frontend) ([`frontend/Dockerfile`](frontend/Dockerfile))
  - Multi-stage build: Stage 1 builds the React + Vite app with `node:20-alpine`; Stage 2 serves static assets with `nginx:1.27-alpine` and [`frontend/nginx.conf`](frontend/nginx.conf), which proxies `/api/` and `/metrics` to `http://backend:3000`.
- **Local Compose (Optional):** [`docker-compose.yml`](docker-compose.yml)

```bash
# Build & push images
docker build -t raamanjal/bookstore-backend:v1 ./backend
docker build -t raamanjal/bookstore-frontend:v1 ./frontend
docker push raamanjal/bookstore-backend:v1
docker push raamanjal/bookstore-frontend:v1
```

## 2. Kubernetes Deployment (Q1 Part B)

All manifests reside in [`k8s/`](k8s):

- [`k8s/00-namespace.yaml`](k8s/00-namespace.yaml) — `bookstore` Namespace
- [`k8s/01-configmap.yaml`](k8s/01-configmap.yaml) — `bookstore-config` (`POSTGRES_HOST=postgres`, `POSTGRES_PORT=5432`, `POSTGRES_DB=bookstore`, `PORT=3000`)
- [`k8s/02-secret.yaml`](k8s/02-secret.yaml) — `bookstore-secret` (`POSTGRES_USER`, `POSTGRES_PASSWORD`)
- [`k8s/03-database-pvc.yaml`](k8s/03-database-pvc.yaml) — `postgres-pvc` (`1Gi`, `ReadWriteOnce`)
- [`k8s/04-database.yaml`](k8s/04-database.yaml) — PostgreSQL 16 Deployment + `ClusterIP` Service (`postgres:5432`)
- [`k8s/05-backend.yaml`](k8s/05-backend.yaml) — Backend Deployment (CPU/memory requests & limits, `/health` readiness & liveness probes, `DATABASE_URL` built from ConfigMap/Secret) + `ClusterIP` Service (`backend:3000`)
- [`k8s/06-frontend.yaml`](k8s/06-frontend.yaml) — Frontend Deployment (requests & limits, `/` probes) + `NodePort` Service (`frontend:80`, NodePort `30080`)
- [`k8s/07-ingress.yaml`](k8s/07-ingress.yaml) — Ingress (`bookstore.local` routing `/api` and `/`)
- [`k8s/08-hpa.yaml`](k8s/08-hpa.yaml) — HorizontalPodAutoscaler for `backend`

### Deploy & Verify (WSL / Bash)

```bash
kubectl apply -f k8s/
kubectl get pods,svc,pvc -n bookstore
kubectl port-forward -n bookstore svc/frontend 8080:80
```

- **Application URL:** `http://localhost:8080` (via `kubectl port-forward`) or NodePort `30080`
- **API & Metrics Verification:**
  - `curl -s http://localhost:8080/api/books`
  - `curl -s -X POST http://localhost:8080/api/orders -H "Content-Type: application/json" -d '{"bookIds":[1]}'`
  - `curl -s http://localhost:8080/metrics | grep http_requests_total`

## 3. Monitoring, Dashboarding & Alerting (Q2)

### Setup & Reproduction

Monitoring manifests and exports live in [`prometheus/`](prometheus) and [`monitoring/`](monitoring):

- [`prometheus/prometheus.yml`](prometheus/prometheus.yml) — Scrapes `backend.bookstore.svc.cluster.local:3000/metrics` (`job="bookstore-backend"`) and Kubernetes node cAdvisor (`job="kubernetes-cadvisor"`) for `container_cpu_usage_seconds_total`.
- [`monitoring/k8s-monitoring.yaml`](monitoring/k8s-monitoring.yaml) — Deploys `prom/prometheus:v2.55.1`, `grafana/grafana:11.3.0`, RBAC (`ServiceAccount`/`ClusterRole`), and auto-provisions the Prometheus datasource and dashboard.
- [`monitoring/bookstore-dashboard.json`](monitoring/bookstore-dashboard.json) — Exported Grafana dashboard (**Online Bookstore Monitoring**).
- [`monitoring/grafana-alert-rule.json`](monitoring/grafana-alert-rule.json) — Exported Grafana alert rule (**High HTTP 5xx Error Rate - Bookstore**).

```bash
kubectl create namespace monitoring
kubectl create configmap prometheus-config -n monitoring --from-file=prometheus.yml=prometheus/prometheus.yml
kubectl create configmap grafana-bookstore-dashboard -n monitoring --from-file=bookstore-dashboard.json=monitoring/bookstore-dashboard.json
kubectl apply -f monitoring/k8s-monitoring.yaml
kubectl get pods,svc -n monitoring
```

### Access URLs

```bash
# Prometheus UI -> http://localhost:9090
kubectl port-forward -n monitoring svc/prometheus 9090:9090

# Grafana UI -> http://localhost:3000 (admin / admin)
kubectl port-forward -n monitoring svc/grafana 3000:3000
```

### PromQL Queries & Explanations

1. **HTTP Request Rate (`sum(rate(http_requests_total[5m]))`):** Computes the total per-second rate of HTTP requests handled by the Bookstore backend over a 5-minute sliding window.
2. **HTTP Requests by Status Code (`sum by (status_code) (http_requests_total)`):** Aggregates cumulative HTTP requests grouped by `status_code` (`200`, `201`, `304`, `500`, etc.) to track success vs. error counts.
3. **Bookstore Namespace Container CPU Usage (`sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))`):** Measures total CPU cores consumed by application containers in the `bookstore` namespace (excluding pause `POD` sandboxes).

### Grafana Alert Rule & Controlled 5xx Test

- **Rule Name:** `High HTTP 5xx Error Rate - Bookstore`
- **Expression:**
  - Error rate (%): `(sum(rate(http_requests_total{status_code=~"5.."}[5m])) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100`
  - Traffic guard: `sum(rate(http_requests_total[5m])) > 0.05` (with `clamp_min(..., 0.001)` prevents division by zero and avoids false alerts when the bookstore has no traffic).
- **Threshold & Timing:** Fires when 5xx error rate `> 5%` AND request rate `> 0.05 req/s` for `2m` consecutive minutes (`30s` evaluation interval).
- **Controlled 5xx Trigger:**

```bash
for i in $(seq 1 35); do
  curl -s -o /dev/null -X POST http://localhost:8080/api/books \
    -H "Content-Type: application/json" \
    -d '{"title":"err","author":"test","price":"invalid"}'
  sleep 4
done
```


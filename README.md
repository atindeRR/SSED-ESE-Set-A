# Online Bookstore — Fullstack Kubernetes Deployment & Monitoring Solution

## Student Submission Details

| Field | Value |
|---|---|
| Student Name | Ayush Goyal (`AyushGoyal_202401100300083`) |
| University Roll Number | `202401100300083` |
| GitHub Username | `Ayushgit28` |
| Forked Repository URL | `https://github.com/Ayushgit28/SSED-ESE-Set-A` |
| Upstream Repository URL | `https://github.com/atindeRR/SSED-ESE-Set-A` |

## Project Overview & Repository Structure

This repository implements the complete containerization, Kubernetes deployment (**Q1**), and Prometheus + Grafana monitoring, dashboarding, and alerting (**Q2**) for the **Online Bookstore** application.

- `backend/` — Node.js/Express REST API (`/api/books`, `/api/books/:id`, `/api/orders`, `/api/simulate-error`, `/health`, `/metrics`) with `prom-client` instrumentation and PostgreSQL persistence (`Dockerfile` + `.dockerignore`).
- `frontend/` — React + Vite UI served by Nginx (`Dockerfile` multi-stage build, `nginx.conf` reverse-proxying `/api/`, `/health`, and `/metrics` to `http://backend:3000`).
- `docker-compose.yml` — Local multi-container stack (`db`, `backend`, `frontend`).
- `k8s/` — Standard Kubernetes manifests (`00-namespace.yaml` through `08-hpa.yaml`) deploying into the `bookstore` Namespace.
- `k8s/monitoring/` — Kubernetes manifests deploying Prometheus, `kube-state-metrics`, and Grafana into the `monitoring` Namespace.
- `prometheus/prometheus.yml` — Prometheus scrape configuration for `bookstore-backend`, `kube-state-metrics`, `kubernetes-cadvisor`, and `prometheus`.
- `monitoring/` — Grafana dashboard JSON export (`grafana-dashboard.json`), Grafana Unified Alerting rule (`grafana-alert-rule.yaml`), and monitoring setup guide (`monitoring/README.md`).
- `docs/screenshots/` — Captured verification screenshots of the UI, Prometheus targets, PromQL queries, Grafana dashboard, and firing alert.

## Application & Monitoring URLs

When running on the `kind-ssed` Kubernetes cluster:

| Service | Kubernetes Endpoint | Local Access (`kubectl port-forward`) |
|---|---|---|
| Frontend (Campus Bookstore) | `frontend.bookstore.svc.cluster.local:80` (NodePort `30088`, Ingress host `bookstore.local`) | `kubectl port-forward -n bookstore svc/frontend 8080:80` -> `http://localhost:8080/` |
| Backend API & Metrics | `backend.bookstore.svc.cluster.local:3000` | `http://localhost:8080/api/books`, `http://localhost:8080/health`, `http://localhost:8080/metrics` |
| PostgreSQL | `postgres.bookstore.svc.cluster.local:5432` | ClusterIP internal only |
| Prometheus | `prometheus.monitoring.svc.cluster.local:9090` (NodePort `30090`) | `kubectl port-forward -n monitoring svc/prometheus 9090:9090` -> `http://localhost:9090` |
| Grafana | `grafana.monitoring.svc.cluster.local:3000` (NodePort `30300`) | `kubectl port-forward -n monitoring svc/grafana 3000:3000` -> `http://localhost:3000` (`admin` / `admin`) |

## Q1 — Containerization & Kubernetes Setup

### 1. Build & Push Container Images

```bash
docker build -t localhost:5000/bookstore-backend:1.0.0 ./backend
docker build -t localhost:5000/bookstore-frontend:1.0.0 ./frontend
docker push localhost:5000/bookstore-backend:1.0.0
docker push localhost:5000/bookstore-frontend:1.0.0

# Load images into the Kind cluster (if using Kind without containerd registry mirror)
kind load docker-image localhost:5000/bookstore-backend:1.0.0 localhost:5000/bookstore-frontend:1.0.0 --name ssed
```

*(To push to Docker Hub instead, re-tag with `<dockerhub-username>/bookstore-backend:1.0.0` and `<dockerhub-username>/bookstore-frontend:1.0.0`, update `k8s/05-backend.yaml` / `k8s/06-frontend.yaml`, and run `docker push`.)*

### 2. Deploy to Kubernetes (`bookstore` Namespace)

```bash
kubectl apply -f k8s/
kubectl rollout status deployment/postgres deployment/backend deployment/frontend -n bookstore
kubectl get pods,svc,pvc,ingress,hpa -n bookstore
```

### 3. Verified Q1 Output

- `kubectl get pods -n bookstore`: `postgres`, `backend`, and `frontend` Pods all `1/1 Running` (`0` restarts).
- `kubectl get pvc -n bookstore`: `postgres-pvc` is `Bound` (`1Gi`, `RWO`, `standard`).
- `GET /health` -> `{"status":"ok","database":"connected"}`
- `GET /api/books` -> returns seeded books from PostgreSQL.
- `POST /api/orders` -> `{"message":"Demo order accepted","bookIds":[1],"orderId":"ORD-..."}`
- Frontend UI screenshot: [01-bookstore-frontend.png](docs/screenshots/01-bookstore-frontend.png)

## Q2 — Prometheus, Grafana Dashboard & Alerting

### 1. Deploy Monitoring Stack (`monitoring` Namespace)

```bash
kubectl apply -f k8s/monitoring/00-monitoring-namespace-rbac.yaml
kubectl create configmap prometheus-config -n monitoring --from-file=prometheus.yml=prometheus/prometheus.yml --dry-run=client -o yaml | kubectl apply -f -
kubectl create configmap grafana-dashboard -n monitoring --from-file=bookstore.json=monitoring/grafana-dashboard.json --dry-run=client -o yaml | kubectl apply -f -
kubectl create configmap grafana-alerting -n monitoring --from-file=alert-rules.yaml=monitoring/grafana-alert-rule.yaml --dry-run=client -o yaml | kubectl apply -f -
kubectl apply -f k8s/monitoring/
```

See [monitoring/README.md](monitoring/README.md) for detailed configuration and PromQL explanations.

### 2. Verified PromQL Queries & Evidence

| Query | PromQL | Verified Result | Screenshot |
|---|---|---|---|
| HTTP request rate | `sum(rate(http_requests_total[5m]))` | `0.217` req/s (ramping to `~0.48` req/s under test load) | [03-prometheus-promql-rate.png](docs/screenshots/03-prometheus-promql-rate.png) |
| HTTP requests by status code | `sum by (status_code) (http_requests_total)` | `200: 232`, `201: 6`, `500: 51` | [04-prometheus-promql-status.png](docs/screenshots/04-prometheus-promql-status.png) |
| Namespace CPU usage | `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))` | `0.0156` cores (up to `~0.03` cores) | [05-prometheus-promql-cpu.png](docs/screenshots/05-prometheus-promql-cpu.png) |
| Backend Pod readiness | `sum(kube_pod_status_ready{namespace="bookstore", pod=~"backend-.*", condition="true"})` | `1` ready Pod | [06-grafana-dashboard.png](docs/screenshots/06-grafana-dashboard.png) |

- Prometheus Targets (`bookstore-backend`, `kube-state-metrics`, `kubernetes-cadvisor`, `prometheus` all `UP`): [02-prometheus-targets.png](docs/screenshots/02-prometheus-targets.png)
- Grafana Dashboard (`Online Bookstore Monitoring`): [06-grafana-dashboard.png](docs/screenshots/06-grafana-dashboard.png)
- Grafana Alert (`High HTTP 5xx Error Rate (>5%)` verified `Normal` -> `Pending` -> `Firing` via `/api/simulate-error`): [07-grafana-alert-firing.png](docs/screenshots/07-grafana-alert-firing.png)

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

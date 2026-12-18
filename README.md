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

## Implementation, Setup & Verification Guide

### 1. Docker Images (Apple Silicon / ARM64 Compatible)

- **Backend Dockerfile:** [backend/Dockerfile](backend/Dockerfile) (`node:20-alpine`, non-root `node` user, production-only dependencies, `PORT=3000`).
- **Frontend Dockerfile:** [frontend/Dockerfile](frontend/Dockerfile) (multi-stage build: `node:20-alpine` Vite build → `nginx:1.27-alpine` static serving + `/api/` & `/metrics` reverse proxy via [frontend/nginx.conf](frontend/nginx.conf)).
- **Docker Hub Registry:**
  - Backend: `swayam1703/bookstore-backend:latest` (`:v1.0`) — https://hub.docker.com/r/swayam1703/bookstore-backend
  - Frontend: `swayam1703/bookstore-frontend:latest` (`:v1.0`) — https://hub.docker.com/r/swayam1703/bookstore-frontend

Build & push commands:
```bash
docker build -t swayam1703/bookstore-backend:latest -t swayam1703/bookstore-backend:v1.0 ./backend
docker build -t swayam1703/bookstore-frontend:latest -t swayam1703/bookstore-frontend:v1.0 ./frontend
docker push swayam1703/bookstore-backend:latest
docker push swayam1703/bookstore-backend:v1.0
docker push swayam1703/bookstore-frontend:latest
docker push swayam1703/bookstore-frontend:v1.0
```

### 2. Kubernetes Deployment (`bookstore` Namespace)

Manifests in [k8s/](k8s/):
- [k8s/kind-config.yaml](k8s/kind-config.yaml): Kind single-node cluster with port mappings (`80`, `443`, `30080`, `30090`, `30300`).
- [k8s/00-namespace.yaml](k8s/00-namespace.yaml): `bookstore` Namespace.
- [k8s/01-configmap.yaml](k8s/01-configmap.yaml): Non-sensitive configuration (`POSTGRES_HOST=postgres.bookstore.svc.cluster.local`, `POSTGRES_PORT=5432`, `POSTGRES_DB=bookstore`, `PORT=3000`).
- [k8s/02-secret.yaml](k8s/02-secret.yaml): Template Secret manifest (`POSTGRES_USER`, `POSTGRES_PASSWORD` — override at deploy time, never commit real credentials).
- [k8s/03-database-pvc.yaml](k8s/03-database-pvc.yaml): `postgres-pvc` (`1Gi`, `ReadWriteOnce`).
- [k8s/04-database.yaml](k8s/04-database.yaml): PostgreSQL `16-alpine` Deployment + `ClusterIP` Service (`postgres:5432`), `pg_isready` probes, resource requests/limits.
- [k8s/05-backend.yaml](k8s/05-backend.yaml): Backend Deployment (with `wait-for-postgres` initContainer, `/health` liveness & readiness probes, CPU/memory requests & limits, Prometheus annotations) + `ClusterIP` Service (`backend:3000`).
- [k8s/06-frontend.yaml](k8s/06-frontend.yaml): Frontend Deployment (`/` health probes, resource requests & limits) + `NodePort` Service (`30080`).
- [k8s/07-ingress.yaml](k8s/07-ingress.yaml): NGINX Ingress routing `/api` and `/metrics` → `backend:3000`, `/` → `frontend:80`.
- [k8s/08-hpa.yaml](k8s/08-hpa.yaml): HorizontalPodAutoscaler targeting `backend` (`1–3` replicas at 75% CPU).

Deploy steps:
```bash
kind create cluster --config k8s/kind-config.yaml
kubectl apply -f https://raw.githubusercontent.com/kubernetes/ingress-nginx/main/deploy/static/provider/kind/deploy.yaml
kubectl wait --namespace ingress-nginx --for=condition=ready pod --selector=app.kubernetes.io/component=controller --timeout=180s

kubectl apply -f k8s/00-namespace.yaml -f k8s/01-configmap.yaml
kubectl create secret generic bookstore-secret -n bookstore \
  --from-literal=POSTGRES_USER=bookstore \
  --from-literal=POSTGRES_PASSWORD="$(openssl rand -hex 16)" \
  --dry-run=client -o yaml | kubectl apply -f -
kubectl apply -f k8s/03-database-pvc.yaml -f k8s/04-database.yaml -f k8s/05-backend.yaml -f k8s/06-frontend.yaml -f k8s/07-ingress.yaml -f k8s/08-hpa.yaml
```

Verify Q1:
```bash
kubectl get pods,svc,pvc,ingress -n bookstore
curl -i http://localhost/api/books
curl -X POST http://localhost/api/orders -H "Content-Type: application/json" -d '{"bookIds":[1]}'
```

### 3. Monitoring & Alerting Setup (`monitoring` Namespace)

Configuration files:
- [prometheus/prometheus.yml](prometheus/prometheus.yml): Scrapes `bookstore-backend` (`backend.bookstore.svc.cluster.local:3000/metrics`), `kube-state-metrics` (`kube-state-metrics.monitoring.svc.cluster.local:8080`), and `kubernetes-cadvisor` (`/api/v1/nodes/<node>/proxy/metrics/cadvisor`).
- [monitoring/01-prometheus.yaml](monitoring/01-prometheus.yaml): Prometheus Deployment, ClusterRole/Binding, and `NodePort` Service (`30090`).
- [monitoring/02-kube-state-metrics.yaml](monitoring/02-kube-state-metrics.yaml): `kube-state-metrics` Deployment, RBAC, and `ClusterIP` Service (`8080`).
- [monitoring/03-grafana.yaml](monitoring/03-grafana.yaml): Grafana Deployment with provisioned Prometheus datasource (`uid: prometheus`), dashboard provider, and `NodePort` Service (`30300`).
- [monitoring/grafana-dashboard-bookstore.json](monitoring/grafana-dashboard-bookstore.json): Exported **Online Bookstore Monitoring** dashboard JSON.
- [monitoring/grafana-alert-rule.json](monitoring/grafana-alert-rule.json): Exported **High HTTP 5xx Error Rate (>5%)** Grafana alert rule.

Deploy monitoring:
```bash
kubectl create namespace monitoring --dry-run=client -o yaml | kubectl apply -f -
kubectl create secret generic grafana-admin-secret -n monitoring \
  --from-literal=admin-user=admin \
  --from-literal=admin-password="$(openssl rand -hex 12)" \
  --dry-run=client -o yaml | kubectl apply -f -
kubectl create configmap prometheus-config -n monitoring --from-file=prometheus.yml=prometheus/prometheus.yml --dry-run=client -o yaml | kubectl apply -f -
kubectl create configmap bookstore-grafana-dashboard -n monitoring --from-file=online-bookstore-monitoring.json=monitoring/grafana-dashboard-bookstore.json --dry-run=client -o yaml | kubectl apply -f -
kubectl apply -f monitoring/01-prometheus.yaml -f monitoring/02-kube-state-metrics.yaml -f monitoring/03-grafana.yaml
```

Retrieve Grafana admin password:
```bash
kubectl get secret grafana-admin-secret -n monitoring -o jsonpath="{.data.admin-password}" | base64 -d && echo
```

### 4. PromQL Queries & Interpretation

1. **HTTP Request Rate:**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   Calculates the per-second HTTP request rate across all routes and status codes of the `bookstore-backend` over a 5-minute rolling window.

2. **HTTP Requests Grouped by Status Code:**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   Aggregates cumulative HTTP responses by `status_code` (`200`, `201`, `400`, `500`, etc.) to identify traffic health vs. error distribution.

3. **Container CPU Usage in `bookstore` Namespace:**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   Measures total CPU cores/second consumed by application containers (`backend`, `frontend`, `postgres`) in the `bookstore` namespace while excluding pause (`POD`) and empty cgroup entries.

4. **Backend Pod Readiness (`kube-state-metrics`):**
   ```promql
   sum(kube_pod_status_ready{namespace="bookstore", pod=~"backend-.*", condition="true"})
   ```
   Reports the count of Ready backend Pods in the `bookstore` namespace.

### 5. Alert Rule Configuration (`High HTTP 5xx Error Rate (>5%)`)

- **Evaluation Group / Interval:** `bookstore-5xx-alerts` (`30s`)
- **Pending Duration (`for`):** `2m` (2 consecutive minutes)
- **Error Rate Expression (`A`):**
  ```promql
  (sum(rate(http_requests_total{status_code=~"5.."}[5m])) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100
  ```
- **Minimum Traffic Expression (`B`):**
  ```promql
  sum(rate(http_requests_total[5m]))
  ```
- **Condition (`C`):** `$A > 5 && $B > 0.05` with `noDataState: OK`.
- **False-Alert Prevention:** Requiring `$B > 0.05` req/s prevents small denominators or isolated test probes during idle periods from triggering false alarms, `clamp_min(..., 0.001)` prevents division by zero, and `noDataState: OK` keeps the alert inactive when no `5xx` series exists.

### 6. Application & Monitoring URLs

| Service | URL | Notes |
|---|---|---|
| Online Bookstore (Ingress) | http://localhost | Primary application URL via NGINX Ingress |
| Online Bookstore (NodePort) | http://localhost:30080 | Direct Kubernetes NodePort (`frontend` Service) |
| Backend Metrics | http://localhost/metrics | Proxied to `backend:3000/metrics` |
| Prometheus UI | http://localhost:30090 | Targets, Graph & PromQL verification |
| Grafana UI | http://localhost:30300 | Dashboard: **Online Bookstore Monitoring** |


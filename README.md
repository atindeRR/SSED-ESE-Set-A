# Online Bookstore — Kubernetes Deployment & Monitoring Solution (Set A)

- **Student Name:** Tushar Sharma
- **University Roll Number:** `2400291520265`
- **Forked Repository:** https://github.com/Tusharsharma692/SSED-ESE-Set-A
- **Cluster:** Kind (`ssed-lab`) with NGINX Ingress Controller & `kube-prometheus-stack`

---

## Application URLs & Container Images

| Component | URL / Image |
|---|---|
| **Frontend (Ingress)** | `http://localhost/` |
| **Frontend (NodePort)** | `http://localhost:30080/` |
| **Backend API (`/api/books`, `/api/orders`, `/health`, `/metrics`)** | `http://localhost/api/books`, `http://localhost/metrics` (proxied via Nginx/Ingress to `backend.bookstore.svc.cluster.local:3000`) |
| **Prometheus UI** | `http://localhost:9090` (`kubectl port-forward -n monitoring svc/monitoring-kube-prometheus-prometheus 9090:9090`) |
| **Grafana UI** | `http://localhost:3001` (`kubectl port-forward -n monitoring svc/monitoring-grafana 3001:80`, credentials: `admin` / `admin`) |
| **Backend Docker Image** | `tusharsharma0091/bookstore-backend:1.0.0` ([Docker Hub](https://hub.docker.com/r/tusharsharma0091/bookstore-backend)) |
| **Frontend Docker Image** | `tusharsharma0091/bookstore-frontend:1.0.0` ([Docker Hub](https://hub.docker.com/r/tusharsharma0091/bookstore-frontend)) |

---

## Q1. Containerization & Kubernetes Deployment

### 1. Dockerfiles & Image Build / Push
- **Backend (`backend/Dockerfile`):** Uses `node:20-alpine`, installs production dependencies (`npm install --omit=dev`), runs as non-root `node` user, exposes port `3000`, and reads `DATABASE_URL` and `PORT` from environment variables.
- **Frontend (`frontend/Dockerfile`):** Multi-stage build — Stage 1 (`node:20-alpine`) builds the Vite React bundle with relative API base path (`VITE_API_URL=""` via `frontend/src/main.jsx`), and Stage 2 (`nginx:1.27-alpine`) serves static assets and proxies `/api/` and `/metrics` to `backend:3000` (`frontend/nginx.conf`).
- **Docker Compose (`docker-compose.yml`):** Provided for local multi-container verification (`db`, `backend`, `frontend`).

```powershell
docker build -t tusharsharma0091/bookstore-backend:1.0.0 -t tusharsharma0091/bookstore-backend:latest ./backend
docker build -t tusharsharma0091/bookstore-frontend:1.0.0 -t tusharsharma0091/bookstore-frontend:latest ./frontend
docker push tusharsharma0091/bookstore-backend:1.0.0
docker push tusharsharma0091/bookstore-backend:latest
docker push tusharsharma0091/bookstore-frontend:1.0.0
docker push tusharsharma0091/bookstore-frontend:latest
```

### 2. Kubernetes Manifests (`k8s/`)
| File | Resource(s) | Key Configuration |
|---|---|---|
| `k8s/00-namespace.yaml` | `Namespace/bookstore` | Dedicated namespace for all bookstore workloads |
| `k8s/01-configmap.yaml` | `ConfigMap/bookstore-config` | `DB_HOST=postgres.bookstore.svc.cluster.local`, `DB_PORT=5432`, `POSTGRES_DB=bookstore`, `PORT=3000` |
| `k8s/02-secret.yaml` | `Secret/bookstore-secret` | `POSTGRES_USER` and `POSTGRES_PASSWORD` |
| `k8s/03-database-pvc.yaml` | `PersistentVolumeClaim/postgres-pvc` | `1Gi` `ReadWriteOnce` persistent storage |
| `k8s/04-database.yaml` | `Deployment/postgres`, `Service/postgres` | `postgres:16-alpine` mounted on `postgres-pvc`, `pg_isready` probes, `ClusterIP` on `5432` |
| `k8s/05-backend.yaml` | `Deployment/backend`, `Service/backend` | `DATABASE_URL` built from ConfigMap + Secret using K8s Service DNS, CPU/memory requests & limits, `/health` liveness & readiness probes, Prometheus scrape annotations, `ClusterIP` on `3000` |
| `k8s/06-frontend.yaml` | `Deployment/frontend`, `Service/frontend` | CPU/memory requests & limits, HTTP probes, `NodePort` (`80:30080`) |
| `k8s/07-ingress.yaml` | `Ingress/bookstore-ingress` | `ingressClassName: nginx` routing `/` to `frontend:80` |
| `k8s/08-hpa.yaml` | `HorizontalPodAutoscaler/backend-hpa` | Scales `backend` between `1` and `3` replicas at `70%` CPU |

### 3. Deployment Verification
```text
$ kubectl get pods,svc,pvc,ingress,hpa -n bookstore
NAME                            READY   STATUS    RESTARTS      AGE
pod/backend-767dcc9796-ms996    1/1     Running   6 (18m ago)   21m
pod/frontend-674db646d4-pc9v8   1/1     Running   0             21m
pod/postgres-658bd5f469-dkzns   1/1     Running   0             21m

NAME               TYPE        CLUSTER-IP      EXTERNAL-IP   PORT(S)        AGE
service/backend    ClusterIP   10.96.252.45    <none>        3000/TCP       21m
service/frontend   NodePort    10.96.187.108   <none>        80:30080/TCP   21m
service/postgres   ClusterIP   10.96.168.122   <none>        5432/TCP       21m

NAME                                 STATUS   VOLUME                                     CAPACITY   ACCESS MODES   STORAGECLASS
persistentvolumeclaim/postgres-pvc   Bound    pvc-ed4d771c-a233-470e-b4d3-4ecb61ea5f2a   1Gi        RWO            standard

NAME                                          CLASS   HOSTS   ADDRESS     PORTS   AGE
ingress.networking.k8s.io/bookstore-ingress   nginx   *       localhost   80      16m
```

- **Books API (`GET http://localhost/api/books`):** Returns seeded books (`The Kubernetes Book`, `Designing Data-Intensive Applications`) from PostgreSQL.
- **Orders API (`POST http://localhost/api/orders`):** Returns `{"message":"Demo order accepted","bookIds":[1],"orderId":"ORD-..."}`.

| Bookstore Catalogue | Demo Order Confirmation |
|---|---|
| ![Bookstore Catalogue](screenshots/01-bookstore-catalogue.png) | ![Demo Order](screenshots/02-bookstore-order.png) |

---

## Q2. Monitoring, Dashboarding & Alerting

### 1. Backend Metrics & Prometheus Scrape Setup
The backend (`backend/src/server.js`) uses `prom-client` to expose Node.js/process metrics and `http_requests_total{method, route, status_code}` at `/metrics`:
```text
# HELP http_requests_total Total HTTP requests
# TYPE http_requests_total counter
http_requests_total{method="GET",route="/health",status_code="200"} 279
http_requests_total{method="GET",route="/api/books",status_code="200"} 43
http_requests_total{method="POST",route="/api/orders",status_code="201"} 12
http_requests_total{method="GET",route="/metrics",status_code="200"} 40
http_requests_total{method="POST",route="/api/books",status_code="500"} 155
```

- **Prometheus Configuration (`prometheus/prometheus.yml`):** Configures `job_name: bookstore-backend` scraping `backend.bookstore.svc.cluster.local:3000/metrics`.
- **Cluster Monitoring Stack:** Deployed `prometheus-community/kube-prometheus-stack` in the `monitoring` namespace (Prometheus, `kube-state-metrics`, cAdvisor kubelet scraping, and Grafana) with `additionalScrapeConfigs` matching `prometheus/prometheus.yml`.

```powershell
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm repo update
helm upgrade --install monitoring prometheus-community/kube-prometheus-stack `
  --namespace monitoring --create-namespace `
  --set prometheus.prometheusSpec.scrapeInterval=15s `
  --set grafana.adminPassword=admin
```

![Prometheus Target UP](screenshots/03-prometheus-targets.png)

### 2. PromQL Queries & Interpretation

1. **HTTP Request Rate:**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   Computes the per-second rate of change of `http_requests_total` over a 5-minute sliding window across all routes/status codes and sums them to give overall backend throughput (requests/second).
   ![Query 1](screenshots/04-promql-query1-http-rate.png)

2. **HTTP Requests Grouped by Status Code:**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   Aggregates total cumulative requests by the `status_code` label (`200`, `201`, `500`), enabling immediate visibility into successful responses vs. client/server errors.
   ![Query 2](screenshots/05-promql-query2-status-code.png)

3. **Container CPU Usage in `bookstore` Namespace:**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   Calculates total CPU cores consumed by application containers in the `bookstore` namespace (excluding empty and pause `POD` cgroups) using cAdvisor metrics over a 5-minute window.
   ![Query 3](screenshots/06-promql-query3-container-cpu.png)

### 3. Grafana Dashboard (`grafana/online-bookstore-monitoring.json`)
Imported dashboard **Online Bookstore Monitoring** connected to the Prometheus datasource with 5 panels:
1. **HTTP Request Rate Over Time** (`sum(rate(http_requests_total[5m]))`) — Time series (`req/s`).
2. **HTTP Requests by Status Code** (`sum by (status_code) (http_requests_total)`) — Time series with status code breakdown table.
3. **Backend CPU Usage** (`container_cpu_usage_seconds_total` for `container="backend"` & total `bookstore` namespace) — Time series (cores).
4. **Backend Pod Availability / Readiness** (`sum(kube_pod_status_ready{namespace="bookstore", pod=~"backend-.*", condition="true"})`) — Stat panel powered by `kube-state-metrics`.
5. **HTTP 5xx Error Rate (%)** — Time series with a `5%` threshold indicator.

![Grafana Dashboard](screenshots/07-grafana-dashboard.png)

### 4. Grafana Alert Rule (`grafana/alert-rule.json`)
- **Rule Name:** `High HTTP 5xx Error Rate - Online Bookstore` (Folder: `Bookstore Alerts`, Group: `bookstore-alerts`)
- **Evaluation Interval / Pending Period:** Evaluated every `30s`, fires after `for: 2m` (2 consecutive minutes).
- **Queries & Minimum-Traffic Guard:**
  - **Query A (5xx %):** `((sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100`
  - **Query B (Total Traffic req/s):** `sum(rate(http_requests_total[5m]))`
  - **Condition C:** `$A > 5 && $B >= 0.05`
  - **Why this avoids false alerts:** `clamp_min(..., 0.001)` prevents division by zero, `or vector(0)` prevents `NoData` when zero 5xx errors exist, and `$B >= 0.05` ensures the alert never fires during idle/low-traffic periods (e.g., if only 1–2 stray failed requests happen when no users are active).
- **Controlled Test Demonstration:** Sustained HTTP `500` responses were triggered via invalid numeric payload requests to `POST /api/books`, pushing the 5xx rate above `50%` at `>0.5 req/s` for over 2 minutes and transitioning the alert rule to **`Firing`**.

![Grafana Alert Firing](screenshots/08-grafana-alert-rule.png)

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

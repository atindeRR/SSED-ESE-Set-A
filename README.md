# Online Bookstore - Kubernetes Deployment & Monitoring (SSED-ESE Set A)

## 1. Project Overview & Architecture

This repository implements, containerizes, deploys, and monitors the **Online Bookstore** full-stack application on Kubernetes (Minikube):

 ```mermaid
flowchart TD
    B["Browser<br/>localhost:8088"]
    F["Frontend<br/>React + Vite + Nginx"]
    API["Backend API<br/>Node.js + Express :3000"]
    DB[("PostgreSQL :5432<br/>1Gi PersistentVolumeClaim")]
    M["Backend Metrics<br/>/metrics"]
    P["Prometheus :9090"]
    K["cAdvisor + kube-state-metrics"]
    G["Grafana :3000"]
    D["Online Bookstore Monitoring<br/>4 Dashboard Panels"]
    A["High HTTP 5xx Error Rate (>5%)<br/>Alert Rule"]

    B -->|"Port-forward / NodePort 30088"| F
    F -->|"/api/*"| API
    API --> DB
    API --> M
    M -->|Scrape| P
    K -->|Scrape| P
    P --> G
    G --> D
    G --> A

```

---

## 2. Prerequisites

- Docker Desktop (with WSL2 integration on Windows)
- `kubectl` and `minikube` (or Kind/another Kubernetes cluster)
- `git` and `gh` CLI (optional, for PR creation)

---

## 3. Local Setup (Docker Compose)

1. Copy `.env.example` to `.env` and adjust values if needed.
2. Start all services locally:
   ```bash
   docker compose up --build
   ```
3. Access the frontend at `http://localhost:8080` and backend API at `http://localhost:3000/api/books`.

---

## 4. Docker Build & Run Instructions

```bash
# Build backend image
docker build -t 4furged/bookstore-backend:1.0.0 ./backend

# Build multi-stage frontend image
docker build -t 4furged/bookstore-frontend:1.0.0 ./frontend
```

---

## 5. Docker Images & Registry Details

| Component | Image Name | Registry Link |
|---|---|---|
| Backend | `4furged/bookstore-backend:1.0.0` (`:latest`) | https://hub.docker.com/r/4furged/bookstore-backend |
| Frontend | `4furged/bookstore-frontend:1.0.0` (`:latest`) | https://hub.docker.com/r/4furged/bookstore-frontend |

---

## 6. Environment Variables & Configuration

- **ConfigMap (`bookstore-config`):** `POSTGRES_DB=bookstore`, `POSTGRES_HOST=postgres`, `POSTGRES_PORT=5432`, `PORT=3000`, `NODE_ENV=production`.
- **Secret (`bookstore-secret`):** `POSTGRES_USER`, `POSTGRES_PASSWORD`, `DATABASE_URL` (`postgresql://bookstore:<password>@postgres:5432/bookstore`).
- **Frontend API Routing:** `frontend/src/main.jsx` uses relative `/api/...` paths so `frontend/nginx.conf` proxies `/api/` and `/metrics` to `http://backend:3000`.

---

## 7. Kubernetes Deployment Instructions

### Q1 - Application (`bookstore` namespace)
```bash
kubectl apply -f k8s/
kubectl wait --for=condition=ready pod --all -n bookstore --timeout=120s
```

### Q2 - Monitoring Stack (`monitoring` namespace)
```bash
kubectl apply -f k8s/monitoring/
kubectl wait --for=condition=ready pod --all -n monitoring --timeout=180s
```

---

## 8. Frontend Application URL

In Minikube (Docker driver on WSL2), expose the frontend to your browser with:
```bash
kubectl port-forward -n bookstore svc/frontend 8088:80
```
- **Frontend URL:** `http://localhost:8088` (NodePort `30088` is also configured on `svc/frontend`, and `k8s/07-ingress.yaml` defines `bookstore.local`).

---

## 9. Prometheus Access & Scrape Configuration

- **Configuration:** [`prometheus/prometheus.yml`](prometheus/prometheus.yml) and [`k8s/monitoring/02-prometheus-config.yaml`](k8s/monitoring/02-prometheus-config.yaml)
- **Scrape Targets:**
  - `bookstore-backend`: `backend.bookstore.svc.cluster.local:3000/metrics`
  - `kube-state-metrics`: `kube-state-metrics.monitoring.svc.cluster.local:8080`
  - `kubernetes-cadvisor`: Kubelet `/metrics/cadvisor` via Kubernetes API server proxy
  - `prometheus`: `localhost:9090`
- **Access Prometheus UI:**
  ```bash
  kubectl port-forward -n monitoring svc/prometheus 9090:9090
  ```
  Open `http://localhost:9090`.

---

## 10. PromQL Queries & Explanations

1. **HTTP Request Rate (req/s)**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   *Measures:* Total per-second rate of HTTP requests handled by the backend averaged over a 5-minute sliding window. *Interpretation:* Higher values indicate increased API traffic; `0` means no recent requests.

2. **HTTP Requests Grouped by Status Code**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   *Measures:* Cumulative count of HTTP responses broken down by HTTP status code (`200`, `201`, `400`, `500`, etc.). *Interpretation:* Helps distinguish healthy `2xx` responses from `4xx` client errors or `5xx` server failures.

3. **Backend / Bookstore Namespace CPU Usage (cores)**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   *Measures:* Total CPU cores consumed by containers in the `bookstore` namespace (excluding pause `POD` containers), averaged over 5 minutes. *Interpretation:* `0.01` means 1% of one CPU core.

---

## 11. Grafana Data Source Setup

- Automatically provisioned via [`grafana/provisioning/datasources/prometheus.yaml`](grafana/provisioning/datasources/prometheus.yaml):
  - **Name:** `Prometheus` (`uid: prometheus`)
  - **URL:** `http://prometheus.monitoring.svc.cluster.local:9090`
- **Access Grafana UI:**
  ```bash
  kubectl port-forward -n monitoring svc/grafana 3001:3000
  ```
  Open `http://localhost:3001` (credentials: `admin` / `admin`).

---

## 12. Grafana Dashboard Details

- **Dashboard Name:** `Online Bookstore Monitoring`
- **Provisioned JSON:** [`grafana/dashboards/online-bookstore-monitoring.json`](grafana/dashboards/online-bookstore-monitoring.json)
- **Panels:**
  1. **HTTP Request Rate Over Time** (`timeseries`, unit: `reqps`) — `sum(rate(http_requests_total[5m]))`
  2. **HTTP Requests by Status Code** (`timeseries`) — `sum by (status_code) (http_requests_total)`
  3. **Backend CPU Usage** (`timeseries`, unit: `short` cores) — `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))`
  4. **Backend Pod Availability / Readiness** (`stat`) — `sum(kube_pod_status_ready{namespace="bookstore", pod=~"backend-.*", condition="true"})`

---

## 13. Grafana Alert Rule Details

- **Provisioned Rule:** [`grafana/provisioning/alerting/bookstore-alerts.yaml`](grafana/provisioning/alerting/bookstore-alerts.yaml)
- **Rule Name:** `High HTTP 5xx Error Rate (>5%)` (Folder: `Bookstore`, Evaluation Interval: `1m`, Pending Duration `for`: `2m`)
- **Condition (`$A > 5 && $B > 0.01`):**
  - `$A` (5xx Error Percentage):
    ```promql
    ((sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100
    ```
  - `$B` (Minimum-Traffic Guard): `sum(rate(http_requests_total[5m])) > 0.01` — prevents false alerts when the service is idle.

---

## 14. Verification Commands

```bash
kubectl get pods,svc,pvc,configmap,secrets,ingress -n bookstore
kubectl get pods,svc -n monitoring
kubectl logs -n bookstore deploy/backend
```

---

## 15. Screenshots / Evidence List

- **Q1:** `q1-docker-images.png`, `q1-kubernetes-pods.png`, `q1-kubernetes-services.png`, `q1-pvc-status.png`, `q1-book-catalogue.png`, `q1-demo-order.png`
- **Q2:** `q2-prometheus-targets.png`, `q2-promql-request-rate.png`, `q2-promql-status-codes.png`, `q2-promql-cpu.png`, `q2-grafana-datasource.png`, `q2-grafana-dashboard.png`, `q2-grafana-alert.png`

---

## 16. Known Limitations

- In Minikube using the Docker driver on Windows/WSL2, NodePort IPs (`minikube ip`) are inside the Docker VM network, so `kubectl port-forward` is used to expose services to `localhost` in the Windows browser.
- `backend-hpa` targets CPU utilization (`80%`), which requires the `metrics-server` Minikube addon (`minikube addons enable metrics-server`) to display live percentage in `kubectl get hpa`.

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

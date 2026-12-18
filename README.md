# Online Bookstore — Kubernetes Deployment & Monitoring (AI316B Set A)

- **Student Name:** Nikhil Kumar
- **University Roll Number:** 2400291520159
- **GitHub Repository (Fork):** https://github.com/Nikhijais/SSED-ESE-Set-A
- **Submission Branch:** `2400291520159-Nikhil-Kumar`

## Prerequisites

- WSL2 Ubuntu with Docker Engine, `kubectl`, and Minikube (`v1.39.0`, Kubernetes `v1.37.0`)
- Docker Hub account (`nikhil00038`)

## Docker Images

| Component | Image Tag | Registry Link |
|---|---|---|
| Frontend | `nikhil00038/bookstore-frontend:1.0.0` | https://hub.docker.com/r/nikhil00038/bookstore-frontend |
| Backend | `nikhil00038/bookstore-backend:1.0.0` | https://hub.docker.com/r/nikhil00038/bookstore-backend |

### Build and Push Commands

```bash
docker build -t nikhil00038/bookstore-frontend:1.0.0 ./frontend
docker build -t nikhil00038/bookstore-backend:1.0.0 ./backend
docker push nikhil00038/bookstore-frontend:1.0.0
docker push nikhil00038/bookstore-backend:1.0.0
```

## Q1: Kubernetes Deployment (`bookstore` Namespace)

1. Create the `bookstore` namespace:
   ```bash
   kubectl apply -f k8s/00-namespace.yaml
   ```
2. Create the PostgreSQL credentials Secret (never commit actual credentials to Git; see template in [k8s/02-secret.yaml](k8s/02-secret.yaml)):
   ```bash
   kubectl create secret generic bookstore-db-secret -n bookstore \
     --from-literal=POSTGRES_USER=bookstore \
     --from-literal=POSTGRES_PASSWORD='<STRONG_PASSWORD>' \
     --dry-run=client -o yaml | kubectl apply -f -
   ```
3. Deploy ConfigMap, PVC, PostgreSQL, Backend, and Frontend:
   ```bash
   kubectl apply -f k8s/01-configmap.yaml \
     -f k8s/03-database-pvc.yaml \
     -f k8s/04-database.yaml \
     -f k8s/05-backend.yaml \
     -f k8s/06-frontend.yaml
   ```

### Application URL

- **Minikube NodePort URL:** `http://192.168.49.2:30088`
- **Local Port-Forward URL:** `http://localhost:8088`
  ```bash
  kubectl port-forward -n bookstore svc/frontend 8088:80
  ```

### Q1 Verification Commands

```bash
kubectl get pods -n bookstore
kubectl get deploy -n bookstore
kubectl get svc -n bookstore
kubectl get pvc -n bookstore
kubectl get configmap -n bookstore
kubectl get secrets -n bookstore
curl -s http://localhost:8088/api/books
curl -i -X POST http://localhost:8088/api/orders -H "Content-Type: application/json" -d '{"bookIds":[1]}'
```

### Q1 Screenshots

- Pods & Deployments: `screenshots/q1/01-pods.png`
- Services, ConfigMap & Secret: `screenshots/q1/02-services.png`
- Bound PVC: `screenshots/q1/03-pvc.png`
- Docker Hub Registry Images: `screenshots/q1/04-registry-images.png`
- Bookstore Catalogue: `screenshots/q1/05-bookstore-catalogue.png`
- Demo Order Confirmation: `screenshots/q1/06-demo-order.png`
- API Response (`GET /api/books`, `POST /api/orders`): `screenshots/q1/07-api-response.png`

---

## Q2: Monitoring, Dashboarding, and Alerting (`monitoring` Namespace)

### Monitoring Setup

Prometheus, `kube-state-metrics`, and Grafana are deployed in the isolated `monitoring` namespace so bookstore metrics are separated from any other workloads on the cluster:

1. Create the `monitoring` namespace and Grafana admin Secret (do not commit credentials to Git):
   ```bash
   kubectl apply -f k8s/monitoring/00-namespace.yaml
   kubectl create secret generic grafana-admin-secret -n monitoring \
     --from-literal=GF_SECURITY_ADMIN_USER=admin \
     --from-literal=GF_SECURITY_ADMIN_PASSWORD='<STRONG_PASSWORD>' \
     --dry-run=client -o yaml | kubectl apply -f -
   ```
2. Deploy `kube-state-metrics` (scoped to `--namespaces=bookstore`), Prometheus ([prometheus/prometheus.yml](prometheus/prometheus.yml)), and Grafana:
   ```bash
   kubectl apply -f k8s/monitoring/01-kube-state-metrics.yaml \
     -f k8s/monitoring/02-prometheus.yaml \
     -f k8s/monitoring/03-grafana.yaml
   ```

### Monitoring URLs

- **Prometheus NodePort URL:** `http://192.168.49.2:30090`
- **Prometheus Local Port-Forward URL:** `http://localhost:9091`
  ```bash
  kubectl port-forward -n monitoring svc/prometheus 9091:9090
  ```
- **Grafana NodePort URL:** `http://192.168.49.2:30300`
- **Grafana Local Port-Forward URL:** `http://localhost:3001`
  ```bash
  kubectl port-forward -n monitoring svc/grafana 3001:3000
  ```

### Required PromQL Queries and Interpretations

1. **HTTP Request Rate**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   Computes the aggregate per-second rate of HTTP requests handled by the `bookstore` backend across all routes and status codes over a 5-minute sliding window.

2. **Requests by Status Code**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   Sums cumulative `http_requests_total` counters grouped by `status_code` (`200`, `201`, etc.) to show the total response breakdown across HTTP status classes.

3. **Bookstore Container CPU Usage**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   Measures total Kubernetes container CPU usage (in CPU cores/second) across application containers inside the `bookstore` namespace using kubelet/cAdvisor metrics, excluding pause (`POD`) and cgroup parent entries.

### Grafana Dashboard

- **Dashboard Name:** `Online Bookstore Monitoring`
- **Export File:** [grafana/online-bookstore-dashboard.json](grafana/online-bookstore-dashboard.json)
- **Panels:**
  1. **HTTP Request Rate** (`timeseries`, req/s)
  2. **HTTP Requests by Status Code** (`timeseries`, grouped by `status_code`)
  3. **Backend CPU Usage** (`timeseries`, cAdvisor container CPU filtered to `namespace="bookstore", pod=~"backend-.*"`)
  4. **Backend Pod Readiness** (`stat`, `kube_pod_status_ready{namespace="bookstore", pod=~"backend-.*", condition="true"}` from `kube-state-metrics`)

### Grafana Alert Rule

- **Rule Name:** `Bookstore High HTTP 5xx Error Rate`
- **Export File:** [grafana/alert-rule-5xx.json](grafana/alert-rule-5xx.json)
- **Evaluation Interval:** `30s`
- **Pending Duration (`for`):** `2m`
- **Threshold & Minimum Traffic Guard:**
  - Query `A` (Error %):
    ```promql
    (
      (sum(rate(http_requests_total{job="bookstore-backend", status_code=~"5.."}[5m])) or vector(0))
      /
      clamp_min((sum(rate(http_requests_total{job="bookstore-backend"}[5m])) or vector(0)), 0.001)
    ) * 100
    ```
    Missing `5..` time series are coerced to `0` via `or vector(0)`.
  - Query `B` (Total Request Rate): `sum(rate(http_requests_total{job="bookstore-backend"}[5m])) or vector(0)`
  - Condition `C`: `$A > 5 && $B >= 0.05` with `noDataState: OK`, preventing false alerts during zero or very low traffic.
- **Controlled Demonstration:** Triggered non-destructive HTTP `500` responses using invalid numeric prices on `POST /api/books` (rejected by PostgreSQL without modifying table rows). The alert transitioned `Normal -> Pending -> Firing` after 2 minutes, and returned to `Normal` once normal `200` traffic diluted the 5xx rate below 5%.

### Q2 Verification Commands

```bash
kubectl get pods,svc -n monitoring
curl -s http://localhost:8088/metrics | grep http_requests_total
curl -s http://localhost:9091/api/v1/targets
```

### Q2 Screenshots

- Backend `/metrics`: `screenshots/q2/01-backend-metrics.png`
- Prometheus UP Targets: `screenshots/q2/02-prometheus-targets.png`
- PromQL Query 1 (Request Rate): `screenshots/q2/03-promql-query1-rate.png`
- PromQL Query 2 (Status Code Breakdown): `screenshots/q2/04-promql-query2-status.png`
- PromQL Query 3 (Container CPU Usage): `screenshots/q2/05-promql-query3-cpu.png`
- Grafana Dashboard (`Online Bookstore Monitoring`): `screenshots/q2/06-grafana-dashboard.png`
- Grafana Alert Configuration: `screenshots/q2/07-grafana-alert-config.png` and `screenshots/q2/07b-grafana-alert-threshold-pending.png`
- Grafana Alert Pending State: `screenshots/q2/08-grafana-alert-pending.png`
- Grafana Alert Firing State: `screenshots/q2/09-grafana-alert-firing.png` and `screenshots/q2/10-grafana-alert-firing-details.png`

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

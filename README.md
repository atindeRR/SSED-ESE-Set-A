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

# Actual Implementation — Online Bookstore

## 1. Project Overview

The Online Bookstore was containerized using Docker and deployed on a Kubernetes cluster using Kind.

The application consists of:

- **Frontend:** React + Vite, served using Nginx.
- **Backend:** Node.js + Express REST API.
- **Database:** PostgreSQL.
- **Monitoring:** Prometheus and Grafana.
- **Container metrics:** cAdvisor and Kubernetes kubelet metrics.

## 2. Docker Images and Registry

Both application images have been successfully pushed to Docker Hub.

| Component | Docker Hub Image |
|---|---|
| Backend | `ananya081/bookstore-backend:v1` |
| Frontend | `ananya081/bookstore-frontend:v2` |

Docker Hub repositories:

- [Backend Image](https://hub.docker.com/r/ananya081/bookstore-backend)
- [Frontend Image](https://hub.docker.com/r/ananya081/bookstore-frontend)

The frontend uses a multi-stage Docker build: Node.js builds the React application, and Nginx serves the production build.

## 3. Kubernetes Deployment

**Cluster:** Kind  
**Cluster name:** `bookstore`  
**Namespace:** `bookstore`

Kubernetes manifests are stored in the `k8s/` directory.

| File | Purpose |
|---|---|
| `00-namespace.yaml` | Creates bookstore namespace |
| `01-configmap.yaml` | Non-sensitive application configuration |
| `02-secret.yaml` | PostgreSQL credentials |
| `03-database-pvc.yaml` | Persistent storage claim |
| `04-database.yaml` | PostgreSQL Deployment and Service |
| `05-backend.yaml` | Backend Deployment and ClusterIP Service |
| `06-frontend.yaml` | Frontend Deployment and NodePort Service |
| `09-prometheus.yaml` | Prometheus Deployment and Service |
| `10-cadvisor.yaml` | cAdvisor monitoring deployment |
| `11-grafana.yaml` | Grafana Deployment and Service |

### Deployment Commands

```powershell
kubectl apply -f k8s/00-namespace.yaml
kubectl apply -f k8s/01-configmap.yaml
kubectl apply -f k8s/02-secret.yaml
kubectl apply -f k8s/03-database-pvc.yaml
kubectl apply -f k8s/04-database.yaml
kubectl apply -f k8s/05-backend.yaml
kubectl apply -f k8s/06-frontend.yaml
kubectl apply -f k8s/09-prometheus.yaml
kubectl apply -f k8s/10-cadvisor.yaml
kubectl apply -f k8s/11-grafana.yaml
```

The Prometheus service account also requires permission to access Kubernetes node metrics. The corresponding ClusterRole and ClusterRoleBinding were configured in the cluster.

### Resource Verification

```powershell
kubectl get pods -n bookstore
kubectl get services -n bookstore
kubectl get pvc -n bookstore
```

The application and monitoring pods were verified as Running and Ready.

The PostgreSQL PVC was verified as Bound with 1 GiB of storage.

## 4. Application Access and Testing

The frontend is exposed through a NodePort Service on port `30080`.

For local access, use:

```powershell
kubectl port-forward svc/frontend 8080:80 -n bookstore
```

**Application URL:** http://localhost:8080

The following application functionality was tested:

- Book catalogue retrieval through the backend API.
- Successful demo order submission.
- Backend health endpoint at `/health`.

The frontend communicates with the backend through the `/api/` route, which is reverse-proxied by Nginx.

## 5. Prometheus Monitoring

Prometheus is configured using:

`prometheus/prometheus.yml`

It scrapes the backend metrics endpoint and Kubernetes container metrics.

### Access Prometheus

```powershell
kubectl port-forward svc/prometheus 9090:9090 -n bookstore
```

**Prometheus URL:** http://localhost:9090

The backend scrape target was verified as UP.

### PromQL Queries

**Query 1 — HTTP Request Rate**

```promql
sum(rate(http_requests_total[5m]))
```

Calculates the total HTTP requests per second over a five-minute window.

**Query 2 — HTTP Requests by Status Code**

```promql
sum by (status_code) (http_requests_total)
```

Groups HTTP request counts by HTTP response status code.

**Query 3 — Container CPU Usage**

```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```

Calculates the CPU usage rate of containers in the bookstore namespace.

All three queries were executed successfully in Prometheus.

## 6. Grafana Dashboard

Grafana is connected to Prometheus as its data source.

### Access Grafana

```powershell
kubectl port-forward svc/grafana 3000:3000 -n bookstore
```

**Grafana URL:** http://localhost:3000

Prometheus data source URL:

`http://prometheus.bookstore.svc.cluster.local:9090`

### Dashboard

**Dashboard Name:** Online Bookstore Monitoring

The dashboard contains:

1. HTTP Request Rate — Time series.
2. HTTP Requests by Status Code — Bar chart.
3. Backend CPU Usage — Time series.
4. Backend Availability — Stat panel showing Prometheus scrape status.

Dashboard export:

`grafana/online-bookstore-dashboard.json`

## 7. Grafana Alerting

**Alert Rule:** `BookstoreHigh5xxErrorRate`

The alert monitors the percentage of HTTP 5xx responses.

### Alert Expression

```promql
(
  100 * sum(rate(http_requests_total{status_code=~"5.."}[5m]))
  / clamp_min(sum(rate(http_requests_total[5m])), 0.001)
) > 5
and
sum(rate(http_requests_total[5m])) > 0.05
```

Configuration:

- Error-rate threshold: Greater than 5%.
- Minimum traffic threshold: Greater than 0.05 requests/second.
- Pending period: 2 minutes.
- Evaluation interval: 30 seconds.
- Evaluation group: `bookstore-alerts`.

The rule was created successfully and its evaluation status was verified in Grafana.

## 8. Project Verification

Useful verification commands:

```powershell
kubectl get pods -n bookstore
kubectl get services -n bookstore
kubectl get pvc -n bookstore
kubectl get deployments -n bookstore
kubectl get configmaps -n bookstore
kubectl get secrets -n bookstore
```

## 9. Evidence and Screenshots

The following evidence should be included in the repository under `evidence/`:

| Evidence | Description |
|---|---|
| Q1-01 | Kubernetes cluster and namespace |
| Q1-02 | Application pods running |
| Q1-03 | Kubernetes Services and PVC |
| Q1-04 | Book catalogue displayed |
| Q1-05 | Successful demo order |
| Q1-06 | Docker Hub frontend and backend images |
| Q2-01 | Backend `/metrics` endpoint |
| Q2-02 | Prometheus targets showing UP |
| Q2-03 | HTTP request rate query |
| Q2-04 | HTTP status-code query |
| Q2-05 | Container CPU query |
| Q2-06 | Grafana dashboard with all panels |
| Q2-07 | Grafana alert rule configuration and evaluation status |

**Note:** The URLs above use local port-forwarding and are accessible while the Kubernetes cluster and port-forward sessions are running. They are not public deployment URLs.

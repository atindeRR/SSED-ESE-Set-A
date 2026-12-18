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

# Implementation and Deployment Documentation

## Project: Online Bookstore

Implemented using React, Node.js, PostgreSQL, Docker, Kubernetes,
Prometheus and Grafana.

## Docker Hub Images

- Backend: satyamtyagi1/bookstore-backend:1.0.0
- Frontend: satyamtyagi1/bookstore-frontend:1.0.0

Registry links:
- https://hub.docker.com/r/satyamtyagi1/bookstore-backend
- https://hub.docker.com/r/satyamtyagi1/bookstore-frontend

## Q1 - Kubernetes Deployment

Namespace: bookstore

Components:
- React frontend served through Nginx.
- Node.js backend with REST APIs.
- PostgreSQL database with persistent storage.
- ConfigMap for non-sensitive configuration.
- Secret for database credentials and DATABASE_URL.
- 1Gi PersistentVolumeClaim.
- CPU and memory requests and limits.
- Backend liveness and readiness probes.
- ClusterIP services for backend and database.
- NodePort service for frontend on port 30081.

### Deployment Commands

```bash
minikube start --driver=docker --cpus=2 --memory=3072

kubectl apply -f k8s/00-namespace.yaml
kubectl apply -f k8s/01-configmap.yaml
kubectl apply -f k8s/02-secret.yaml
kubectl apply -f k8s/03-database-pvc.yaml
kubectl apply -f k8s/04-database.yaml
kubectl rollout status deployment/db -n bookstore
kubectl apply -f k8s/05-backend.yaml
kubectl rollout status deployment/backend -n bookstore
kubectl apply -f k8s/06-frontend.yaml
```

### Application Access

Run in a separate terminal:

```bash
kubectl port-forward -n bookstore svc/frontend 8092:80
```

Application URL: http://localhost:8092

API endpoints:
- GET /health
- GET /api/books
- POST /api/books
- POST /api/orders
- GET /metrics

### Verification

```bash
kubectl get all -n bookstore
kubectl get pvc -n bookstore
curl http://localhost:8092/health
curl http://localhost:8092/api/books
```

The application supports book catalogue browsing and demo order placement.

## Q2 - Monitoring and Alerting

The backend exposes Prometheus metrics using prom-client.
Prometheus scrapes backend HTTP metrics and Kubernetes cAdvisor
container metrics.

### Deploy Prometheus

```bash
kubectl apply -f prometheus/configmap.yaml
kubectl apply -f prometheus/rbac.yaml
kubectl apply -f prometheus/deployment.yaml
kubectl port-forward -n bookstore svc/prometheus 9090:9090
```

Prometheus URL: http://localhost:9090

Target verification: http://localhost:9090/targets

### Required PromQL Queries

1. HTTP request rate:

```promql
sum(rate(http_requests_total[5m]))
```

Calculates average HTTP requests per second over five minutes.

2. Requests grouped by status code:

```promql
sum by (status_code) (http_requests_total)
```

Displays cumulative request counts grouped by HTTP response status.

3. Bookstore container CPU usage:

```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```

Calculates total container CPU consumption in CPU cores.

### Deploy Grafana

```bash
kubectl apply -f grafana/deployment.yaml
kubectl apply -f grafana/service.yaml
kubectl port-forward -n bookstore svc/grafana 3000:3000
```

Grafana URL: http://localhost:3000

Prometheus data source:
http://prometheus.bookstore.svc.cluster.local:9090

Dashboard: Online Bookstore Monitoring

Dashboard panels:
- HTTP Request Rate
- HTTP Requests by Status Code
- Backend CPU Usage
- Backend Availability

Backend availability uses Prometheus scrape status because
kube-state-metrics is not installed.

### Restore Grafana Configuration

The grafana directory contains:
- dashboard.json
- alert-rules.yaml
- datasources.json
- deployment.yaml
- service.yaml

Recreate the Prometheus data source using the exported configuration,
preserving its UID, then import dashboard.json through Grafana.
The exported alert YAML can be used for Grafana alert provisioning.

### Alert Rule

Name: Bookstore High HTTP 5xx Error Rate

Condition: HTTP 5xx error percentage exceeds 5%.

Evaluation interval: 30 seconds.
Pending period: 2 minutes.

```promql
100 *
(sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0))
/
clamp_min(sum(rate(http_requests_total[5m])), 0.001)
*
(sum(rate(http_requests_total[5m])) > bool 0.01)
```

The minimum traffic condition avoids triggering the threshold
when request traffic is insufficient.

### Alert Demonstration

Controlled HTTP 500 responses were generated by submitting an
invalid numeric price to POST /api/books.

The Grafana alert transitioned from Normal to Pending to Firing.

### Final Verification Results

- All five Kubernetes deployments available.
- All five pods Running and Ready.
- Zero pod restarts during final verification.
- PostgreSQL PVC Bound.
- Backend health endpoint returned status ok.
- Both Docker Hub image manifests verified.
- Grafana alert Firing state demonstrated.

### Evidence

Screenshots are available in the screenshots directory.

### Deployment Notes

All localhost URLs require the corresponding port-forward
commands to remain running.

Database and Grafana credentials are for local examination
demonstration only and must be replaced for production use.

Grafana and Prometheus use non-persistent monitoring storage
in this demonstration deployment.


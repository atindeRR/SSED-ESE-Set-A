> **Note:** The complete project implementation and documentation for Q1 and Q2 are provided below the original question paper in this README.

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

# Online Bookstore - Implementation Documentation

## Student Details
- Name: Roushan Kumar
- GitHub: Roushan74
- Docker Hub: kumarroushan18
- Kubernetes namespace: bookstore

## Application URLs
- Repository: https://github.com/Roushan74/SSED-ESE-Set-A
- Frontend: http://localhost:8085
- Books API: http://localhost:8085/api/books
- Orders API: http://localhost:8085/api/orders
- Metrics: http://localhost:8085/metrics
- Prometheus: http://localhost:9090
- Grafana: http://localhost:3005
- Dashboard: http://localhost:3005/d/bookstore-monitoring/online-bookstore-monitoring

Local URLs require active port-forward sessions.

## Docker Images
- https://hub.docker.com/r/kumarroushan18/bookstore-frontend
- https://hub.docker.com/r/kumarroushan18/bookstore-backend

Image version: 1.0.0

## Q1: Docker and Kubernetes Deployment

Architecture: React/Nginx -> Express Backend -> PostgreSQL.

Build commands:

    docker build -t bookstore-frontend:1.0.0 ./frontend
    docker build -t bookstore-backend:1.0.0 ./backend

Deployment commands:

    minikube start --driver=docker --cpus=2 --memory=3000
    kubectl apply -f k8s/00-namespace.yaml
    kubectl apply -f k8s/01-configmap.yaml
    kubectl apply -f k8s/02-secret.yaml
    kubectl apply -f k8s/03-database-pvc.yaml
    kubectl apply -f k8s/04-database.yaml
    kubectl rollout status deployment/postgres -n bookstore
    kubectl apply -f k8s/05-backend.yaml
    kubectl rollout status deployment/backend -n bookstore
    kubectl apply -f k8s/06-frontend.yaml

If Docker Hub rate limiting occurs, load locally available
tagged images using minikube image load.

The deployment includes ConfigMap, Secret, ClusterIP Services,
NodePort, 1Gi PostgreSQL PVC, resource limits and health probes.
Unnecessary service account token mounting is disabled.
Database credentials are for local demonstration only.

Verification:

    kubectl get pods,svc,pvc -n bookstore
    kubectl port-forward -n bookstore svc/frontend 8085:80

Open the application URL, check the catalogue and place a demo order.

## Q2: Prometheus and Grafana Monitoring

Setup:

    kubectl apply -f prometheus/rbac.yaml
    kubectl apply -f prometheus/kube-state-metrics.yaml
    kubectl create configmap prometheus-config -n bookstore --from-file=prometheus/prometheus.yml --dry-run=client -o yaml | kubectl apply -f -
    kubectl apply -f prometheus/deployment.yaml
    kubectl create secret generic grafana-secret -n bookstore --from-literal=password="$(openssl rand -hex 12)"
    kubectl apply -f grafana/deployment.yaml

Run port-forward commands in separate terminals:

    kubectl port-forward -n bookstore svc/prometheus 9090:9090
    kubectl port-forward -n bookstore svc/grafana 3005:3000

Grafana username: admin. Retrieve its generated password
from grafana-secret locally.

Grafana Prometheus data source:
http://prometheus.bookstore.svc.cluster.local:9090

Import grafana/dashboard.json and select Prometheus.

## PromQL Queries

1. HTTP request rate:

    sum(rate(http_requests_total[5m]))

Shows average HTTP requests per second.

2. Requests by status code:

    sum by (status_code) (http_requests_total)

Shows total requests grouped by HTTP status code.

3. Container CPU usage:

    sum(rate(container_cpu_usage_seconds_total{namespace="bookstore",container!="",container!="POD"}[5m]))

Shows combined container CPU usage in CPU cores.

## Grafana Dashboard

Dashboard: Online Bookstore Monitoring

- HTTP Request Rate
- HTTP Requests by Status Code
- Backend CPU Usage
- Backend Ready Pods

Dashboard export: grafana/dashboard-export.json

## Grafana Alert Rule

Name: Bookstore High HTTP 5xx Error Rate

- Threshold: Above 5 percent
- Pending period: 2 minutes
- Evaluation interval: 1 minute
- Minimum traffic: 0.1 requests per second

The minimum traffic condition reduces false alerts at low traffic.

Alert configuration: grafana/alert-rules.yaml

For a new Grafana instance, update the exported data source UID
or recreate the rule with the exported query and settings.

Controlled testing uses invalid prices in POST /api/books,
which produces HTTP 500 errors without inserting invalid books.

## Limitations

This is a local Minikube demonstration.
PostgreSQL uses persistent storage.
Prometheus and Grafana use temporary container storage.
Their exported configurations allow the monitoring setup
to be recreated.


## Student Identification

- Name: Roushan Kumar
- Registration Number: 202401100300204
- University Roll Number: 2400291520203
- GitHub Username: Roushan74
- Examination: SSED ESE - Set A

## Submission Pull Request

https://github.com/atindeRR/SSED-ESE-Set-A/pull/152

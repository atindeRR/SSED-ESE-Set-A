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

## 1. Project Overview

The Online Bookstore application has been containerized,
deployed on Kubernetes, and monitored using Prometheus
and Grafana.

## 2. Architecture

Browser -> Nginx Frontend -> Express Backend -> PostgreSQL

Backend Metrics -> Prometheus -> Grafana Dashboard and Alerts

## 3. Technology Stack

- Frontend: React, Vite, Nginx
- Backend: Node.js, Express
- Database: PostgreSQL
- Containerization: Docker
- Orchestration: Kubernetes (Minikube)
- Monitoring: Prometheus
- Dashboarding and Alerting: Grafana

## 4. Docker Hub Images

- Backend: rashika367/bookstore-backend:1.0.0
- Frontend: rashika367/bookstore-frontend:1.0.0

Registry links:

- https://hub.docker.com/r/rashika367/bookstore-backend
- https://hub.docker.com/r/rashika367/bookstore-frontend

## 5. Kubernetes Deployment

Start Minikube:

```bash
minikube start --driver=docker --cpus=2 --memory=3072
```

Deploy the application:

```bash
kubectl apply -f k8s/00-namespace.yaml
kubectl apply -f k8s/01-configmap.yaml
kubectl apply -f k8s/02-secret.yaml
kubectl apply -f k8s/03-database-pvc.yaml
kubectl apply -f k8s/04-database.yaml
kubectl rollout status deployment/bookstore-db -n bookstore
kubectl apply -f k8s/05-backend.yaml
kubectl apply -f k8s/06-frontend.yaml
```

The application uses:

- Namespace: bookstore
- PostgreSQL persistent storage: 1Gi PVC
- ConfigMap for non-sensitive configuration
- Secret for database credentials
- ClusterIP services for backend and database
- NodePort service for frontend
- CPU and memory requests and limits
- Backend liveness and readiness probes
- Kubernetes Service DNS for database connectivity

The NodePort implementation is used instead of Ingress.
The optional starter Ingress and HPA manifests are not
required for this deployment.

## 6. Application Access

Run in a separate terminal:

```bash
kubectl port-forward -n bookstore svc/frontend 8080:80
```

Application URLs:

- Frontend: http://localhost:8080
- Health: http://localhost:8080/health
- Books: http://localhost:8080/api/books
- Orders: http://localhost:8080/api/orders
- Metrics: http://localhost:8080/metrics

These URLs are local and require active port-forwarding.

## 7. Application Verification

```bash
kubectl get nodes
kubectl get all -n bookstore
kubectl get pvc -n bookstore
curl http://localhost:8080/health
curl http://localhost:8080/api/books
curl -X POST http://localhost:8080/api/orders \
  -H "Content-Type: application/json" \
  -d '{"bookIds":[1]}'
```

Verified results:

- All five application and monitoring pods Running.
- All five deployments Ready.
- PostgreSQL PVC Bound.
- Health endpoint returns status ok.
- Book catalogue returns two seeded books.
- Demo order returns a successful response.

## 8. Prometheus and Grafana Deployment

```bash
kubectl apply -f monitoring/01-prometheus-rbac.yaml
kubectl apply -f monitoring/02-prometheus-config.yaml
kubectl apply -f monitoring/03-prometheus.yaml
kubectl apply -f monitoring/04-grafana-datasources.yaml
kubectl apply -f monitoring/05-grafana-provider.yaml
kubectl apply -f monitoring/06-grafana-dashboards.yaml
kubectl apply -f monitoring/08-grafana-alerting.yaml
kubectl apply -f monitoring/07-grafana.yaml
```

Run the following port-forward commands in separate terminals:

```bash
kubectl port-forward -n bookstore svc/prometheus 9090:9090
kubectl port-forward -n bookstore svc/grafana 3000:3000
```

Monitoring URLs:

- Prometheus: http://localhost:9090
- Prometheus Targets: http://localhost:9090/targets
- Grafana: http://localhost:3000
- Dashboard: http://localhost:3000/d/online-bookstore
- Alert Rules: http://localhost:3000/alerting/list

Grafana local demonstration credentials: admin/admin.
These credentials are intended only for local demonstration.

Prometheus scrapes the backend metrics endpoint and
Kubernetes cAdvisor metrics. Both targets were verified UP.

The cAdvisor configuration is specific to the Minikube
node named minikube.

## 9. PromQL Queries

### HTTP Request Rate

```promql
sum(rate(http_requests_total[5m]))
```

Measures average HTTP requests per second over five minutes.

### HTTP Requests by Status Code

```promql
sum by (status_code) (http_requests_total)
```

Displays cumulative HTTP request counts grouped by status code.

### Container CPU Usage

```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```

Measures CPU consumption in cores for bookstore containers.

### Backend CPU Usage

```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore",container="backend"}[5m]))
```

### Backend Availability

```promql
up{job="bookstore-backend"}
```

A value of 1 indicates a successful Prometheus scrape.
This is a scrape availability indicator, not a Kubernetes
pod readiness metric. Kube-state-metrics is not installed.

## 10. Grafana Dashboard

Dashboard Name: Online Bookstore Monitoring

Panels:

1. HTTP Request Rate
2. HTTP Requests by Status Code
3. Backend CPU Usage
4. Backend Availability

Dashboard export:

grafana/exports/online-bookstore-monitoring.json

## 11. Grafana Alerting

Alert Name: Bookstore High HTTP 5xx Error Rate

- Threshold: HTTP 5xx error percentage greater than 5%
- Pending period: 2 minutes
- Evaluation interval: 30 seconds
- Minimum traffic: 0.1 requests per second
- Severity: Critical

Alert expression:

```promql
100 * ((sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])) or vector(0), 0.001)) * ((sum(rate(http_requests_total[5m])) or vector(0)) >= bool 0.1)
```

The minimum traffic condition prevents alerts during
insufficient traffic. The denominator is clamped to
avoid division by zero.

## 12. Controlled Alert Testing

The existing backend error handler was tested using an
invalid numeric book price. PostgreSQL rejects the invalid
value and the backend returns HTTP 500.

```bash
for i in {1..210}; do
  curl -s -o /dev/null -w "HTTP %{http_code}\n" \
    -X POST http://localhost:8080/api/books \
    -H "Content-Type: application/json" \
    -d '{"title":"Alert Test","author":"Test","price":"invalid"}'
  sleep 1
done
```

Observed results:

- HTTP 500 responses generated successfully.
- Prometheus recorded HTTP 5xx metrics.
- Error percentage reached approximately 54.54%.
- Grafana alert successfully reached Firing state.
- Application health, catalogue and demo order were
  verified successfully after alert testing.

## 13. Configuration Files

- backend/Dockerfile
- frontend/Dockerfile
- k8s/
- monitoring/
- prometheus/prometheus.yml
- grafana/provisioning/
- grafana/dashboards/
- grafana/exports/

## 14. Deployment Limitations

This is a local Minikube demonstration deployment.
Prometheus and Grafana runtime data use ephemeral storage.
PostgreSQL application data uses persistent storage.

## 15. Repository

https://github.com/Rashikachoudhary/SSED-ESE-Set-A

Branch: devops-implementation

## Conclusion

The Online Bookstore application has been successfully
containerized and deployed on Kubernetes. Prometheus
collects application and container metrics, Grafana
visualizes monitoring data, and the HTTP 5xx alert has
been demonstrated using controlled error traffic.


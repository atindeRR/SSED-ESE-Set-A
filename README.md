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

# Implementation and Reproduction Guide

## 1. Prerequisites

Install Docker, `kubectl`, and one local cluster: Minikube, Kind, or Docker Desktop Kubernetes.

Example with Minikube:

```bash
minikube start
minikube addons enable ingress
kubectl get nodes
```

## 2. Local Docker Compose verification

```bash
docker compose up --build
curl http://localhost:3000/health
curl http://localhost:3000/api/books
curl http://localhost:3000/metrics
```

Open `http://localhost:8080`. The compose setup uses PostgreSQL, the backend on port 3000, and the Nginx frontend on port 8080.

## 3. Build and publish images

Replace `YOUR_DOCKERHUB_USER` and push the two images:

```bash
docker build -t YOUR_DOCKERHUB_USER/bookstore-backend:1.0 ./backend
docker build -t YOUR_DOCKERHUB_USER/bookstore-frontend:1.0 ./frontend
docker push YOUR_DOCKERHUB_USER/bookstore-backend:1.0
docker push YOUR_DOCKERHUB_USER/bookstore-frontend:1.0
```

Update `k8s/05-backend.yaml` and `k8s/06-frontend.yaml` with the pushed image names. For a local-only cluster, load images instead:

```bash
minikube image load YOUR_DOCKERHUB_USER/bookstore-backend:1.0
minikube image load YOUR_DOCKERHUB_USER/bookstore-frontend:1.0
```

## 4. Deploy to Kubernetes

The supplied secret is suitable for demonstration only. Before real use, replace `Y2hhbmdlLW1l` with a base64-encoded password and `Ym9va3N0b3Jl` with a base64-encoded username.

```bash
kubectl apply -k k8s/
kubectl get pods,svc,pvc -n bookstore
kubectl rollout status deployment/backend -n bookstore
kubectl rollout status deployment/frontend -n bookstore
```

The optional `k8s/08-hpa.yaml` requires a Kubernetes Metrics API (metrics-server), which is not enabled by default in Docker Desktop; it is intentionally excluded from the default Kustomize deployment.

If Ingress is unavailable, use NodePort:

- Frontend: `http://<node-ip>:30080`
- Prometheus: `http://<node-ip>:30900`
- Grafana: `http://<node-ip>:30300`

For a local port-forward:

```bash
kubectl port-forward -n bookstore svc/frontend 8080:80
kubectl port-forward -n bookstore svc/prometheus 9090:9090
kubectl port-forward -n bookstore svc/grafana 3000:3000
```

Open `http://localhost:8080`.

## 5. Application verification

```bash
kubectl port-forward -n bookstore svc/backend 3000:3000
curl http://localhost:3000/health
curl http://localhost:3000/api/books
curl -X POST http://localhost:3000/api/orders \
  -H "Content-Type: application/json" \
  -d '{"bookIds":[1]}'
curl http://localhost:3000/metrics
kubectl get pods -n bookstore
kubectl get pvc -n bookstore
```

Create enough traffic to populate dashboards:

```bash
for i in $(seq 1 100); do curl -s http://localhost:8080/api/books >/dev/null; done
```

## 6. Prometheus verification

Open Prometheus and inspect **Status > Targets**. The `bookstore-backend` target must be `UP`. Run:

```promql
sum(rate(http_requests_total[5m]))
```

This returns the total backend HTTP request rate across all Pods.

```promql
sum by (status_code) (http_requests_total)
```

This groups completed requests by HTTP status code.

```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```

This sums CPU usage in all non-POD containers in the `bookstore` namespace when the cluster exposes `container` labels. Docker Desktop's cAdvisor metrics expose per-Pod CPU but omit that label, so use this equivalent Pod-scoped query there:

```promql
sum by (pod) (rate(container_cpu_usage_seconds_total{namespace="bookstore", pod=~"backend.*", container!="POD"}[5m]))
```

The Grafana CPU panel displays this per-backend-Pod result as a percentage of one CPU core. The Kubernetes deployment also scrapes kube-state-metrics to populate the Pod readiness panel.

## 7. Grafana setup

Grafana is provisioned with a Prometheus datasource at `http://prometheus.bookstore.svc.cluster.local:9090`. The login is `admin` / `admin` for a local demonstration deployment.

The dashboard export is at [`grafana/online-bookstore-dashboard.json`](grafana/online-bookstore-dashboard.json). Import it if it is not displayed automatically:

1. Open Grafana.
2. Choose **Dashboards > New > Import**.
3. Upload the dashboard JSON.
4. Select the **Prometheus** datasource.

Required panels:

- HTTP Request Rate
- HTTP Requests by Status Code
- Backend CPU Usage
- Backend Pod Availability

## 8. Alert rule

The alert source is [`grafana/alert-rule.yaml`](grafana/alert-rule.yaml). It evaluates the 5xx percentage from HTTP request counters every minute and fires after 2 consecutive minutes above 5%. The minimum traffic denominator is protected with `clamp_min(..., 0.001)`, preventing no-request periods from producing a misleading 5xx percentage.

Demonstrate it by generating controlled 500 responses only if an endpoint causing a 500 is temporarily added or a test counter is manipulated; otherwise Grafana will remain in the normal state because the application has no ordinary 5xx traffic.

## 9. Evidence to retain

- Screenshot of `kubectl get pods,svc,pvc -n bookstore`
- Frontend catalogue and demo-order result
- `/health`, `/api/books`, `/api/orders`, and `/metrics`
- Prometheus target `UP`
- Output of all three PromQL queries
- Four Grafana panels
- Grafana alert rule and evaluation status

## Student deployment report and screenshots

See [`REPORT.md`](REPORT.md) for the Q1/Q2 deliverable and marking-scheme alignment, observed verification results, and screenshots extracted from the student-provided DOCX.

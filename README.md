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

# Implementation & Verification Guide (Set A Solution)

## 1. Container Images (Docker Hub)

| Component | Image Name & Tag | Registry Link |
|---|---|---|
| Backend API | `harshvardhanshukla/bookstore-backend:1.0.0` (`:latest`) | https://hub.docker.com/r/harshvardhanshukla/bookstore-backend |
| Frontend UI | `harshvardhanshukla/bookstore-frontend:1.0.0` (`:latest`) | https://hub.docker.com/r/harshvardhanshukla/bookstore-frontend |

Build and push commands:
```bash
docker build -t harshvardhanshukla/bookstore-backend:1.0.0 -t harshvardhanshukla/bookstore-backend:latest ./backend
docker build -t harshvardhanshukla/bookstore-frontend:1.0.0 -t harshvardhanshukla/bookstore-frontend:latest ./frontend
docker push harshvardhanshukla/bookstore-backend:1.0.0
docker push harshvardhanshukla/bookstore-frontend:1.0.0
```

## 2. Q1 — Kubernetes Deployment Setup

Apply all manifests in the `bookstore` namespace:
```bash
kubectl apply -f k8s/00-namespace.yaml
kubectl apply -f k8s/01-configmap.yaml
kubectl apply -f k8s/02-secret.yaml
kubectl apply -f k8s/03-database-pvc.yaml
kubectl apply -f k8s/04-database.yaml
kubectl apply -f k8s/05-backend.yaml
kubectl apply -f k8s/06-frontend.yaml
kubectl apply -f k8s/07-ingress.yaml
kubectl apply -f k8s/08-hpa.yaml
```

Verify resources and access the application:
```bash
kubectl get all,cm,secret,pvc,ingress -n bookstore -o wide
kubectl port-forward -n bookstore svc/frontend 8080:80 --address 0.0.0.0
```
* **Application URL (Port-Forward):** `http://localhost:8080`
* **NodePort Service:** port `30081` (`frontend`)
* **Backend Health & Metrics:** `GET /health`, `GET /metrics` (via ClusterIP `backend.bookstore.svc.cluster.local:3000`)

## 3. Q2 — Monitoring, Dashboarding & Alerting Setup

Monitoring components deployed in the `monitoring` namespace:
* **Prometheus (`quay.io/prometheus/prometheus:v2.55.1`):** Scrapes `bookstore-backend` (`/metrics`), `kube-state-metrics` (`:8080/metrics`), and `kubernetes-cadvisor` (kubelet `/metrics/cadvisor` via API server proxy) using `prometheus/prometheus.yml`.
* **kube-state-metrics (`v2.13.0`):** Exposes pod readiness and deployment replica availability metrics (`kube_pod_status_ready`, `kube_deployment_status_replicas_available`).
* **Grafana (`grafana/grafana:11.3.0`):** Provisioned with Prometheus datasource, **Online Bookstore Monitoring** dashboard (`grafana/online-bookstore-monitoring.json`), and alert rule (`grafana/alert-rules.yaml`).

Deploy monitoring stack:
```bash
kubectl apply -f k8s/monitoring/00-namespace.yaml
kubectl create configmap prometheus-config --from-file=prometheus.yml=prometheus/prometheus.yml -n monitoring --dry-run=client -o yaml | kubectl apply -f -
kubectl create configmap grafana-dashboards --from-file=online-bookstore-monitoring.json=grafana/online-bookstore-monitoring.json -n monitoring --dry-run=client -o yaml | kubectl apply -f -
kubectl create configmap grafana-alerting --from-file=alert-rules.yaml=grafana/alert-rules.yaml -n monitoring --dry-run=client -o yaml | kubectl apply -f -
kubectl apply -f k8s/monitoring/01-prometheus-rbac.yaml -f k8s/monitoring/02-prometheus.yaml -f k8s/monitoring/03-kube-state-metrics.yaml -f k8s/monitoring/04-grafana.yaml
```

Port-forward Prometheus and Grafana UIs:
```bash
kubectl port-forward -n monitoring svc/prometheus 9090:9090 --address 0.0.0.0
kubectl port-forward -n monitoring svc/grafana 3001:3000 --address 0.0.0.0
```
* **Prometheus URL:** `http://localhost:9090` (`/targets`, `/graph`)
* **Grafana URL:** `http://localhost:3001` (login: `admin` / `admin`)

### PromQL Queries & Explanations

1. **HTTP Request Rate (`sum(rate(http_requests_total[5m]))`)**
   * Computes the per-second rate of all HTTP requests averaged over a 5-minute sliding window across all backend routes and status codes.
2. **HTTP Requests Grouped by Status Code (`sum by (status_code) (http_requests_total)`)**
   * Aggregates cumulative HTTP request counts grouped by HTTP response status code (`200`, `201`, `400`, `500`), making error spikes immediately visible.
3. **Container CPU Usage (`sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))`)**
   * Measures total CPU core seconds consumed per second by application containers inside the `bookstore` namespace (excluding pause `POD` sandboxes).

### Alert Rule Configuration & False-Alert Protection

* **Rule Name:** `High HTTP 5xx Error Rate (> 5%)` (Folder: `Bookstore Alerts`, Evaluation interval: `30s`, Pending period: `2m`)
* **Query A (5xx Percentage):**
  `(sum(rate(http_requests_total{status_code=~"5.."}[5m])) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100`
* **Query B (Minimum Traffic Guard):**
  `sum(rate(http_requests_total[5m]))`
* **Condition (`C`):** `$A > 5 && $B > 0.05`
* **Avoiding False Alerts:** `clamp_min(..., 0.001)` prevents division-by-zero (`NaN`) when traffic is zero, and requiring `$B > 0.05` ensures the alert only fires when meaningful traffic is being served (preventing a single stray 5xx during near-zero traffic from triggering a false alarm), combined with `for: 2m` so transient blips do not page.
* **Controlled Trigger Test:** Run `./scripts/trigger-5xx-alert.sh http://127.0.0.1:8080` to generate sustained HTTP 500 responses (`>5%` error rate for >2 minutes).

## 4. End-to-End Verification

Run the strict verification suite in WSL2:
```bash
./verify.sh all --strict
```


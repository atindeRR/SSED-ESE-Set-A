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

# Deployment guide

This repository deploys the Online Bookstore (React, Node.js/Express, PostgreSQL) on Kubernetes and monitors it with Prometheus and Grafana.

Images:

| Image | Tag |
|---|---|
| `abhishek24288/bookstore-backend` | `1.0` |
| `abhishek24288/bookstore-frontend` | `1.0` |

### Registry submission status

The image repositories could not be verified as public/present on Docker Hub (Docker Hub returned `404` for both names), and a registry push in this environment was rejected with insufficient authorization. Replace `abhishek24288` with the Docker Hub namespace you are authorized to publish to, create/authorize the repositories, run `docker login`, and push both tags. Record the final public repository links here before submission.

Lab database password (also stored in `k8s/02-secret.yaml`): `bookstore-pass`. Grafana login: `admin` / `admin`.

## Application URLs (Kind cluster `bookstore`)

| Surface | URL |
|---|---|
| Bookstore UI | http://localhost:30080 |
| Backend health | `kubectl port-forward -n bookstore svc/backend 3000:3000` then http://localhost:3000/health |
| Books API | http://localhost:30080/api/books |
| Demo order | `POST` http://localhost:30080/api/orders |
| Prometheus | http://localhost:30090 |
| Grafana dashboard | http://localhost:30030/d/online-bookstore |
| Ingress host (after an ingress controller is installed) | http://bookstore.local |

The frontend nginx container proxies `/api/` to the backend Service DNS name `backend.bookstore.svc.cluster.local:3000`. The backend reads `DATABASE_URL` from the Secret, which points at `postgres.bookstore.svc.cluster.local` via the short name `postgres`.

## 1. Build the images

```powershell
docker build -t abhishek24288/bookstore-backend:1.0 ./backend
docker build -t abhishek24288/bookstore-frontend:1.0 ./frontend
```

The frontend Dockerfile is a multi-stage build (Node compile, then nginx). The production bundle calls the API on the same origin, so nginx can proxy `/api`. Local `npm run dev` still uses `http://localhost:3000`.

Push after `docker login` (registry push needs your Docker Hub credentials):

```powershell
docker push abhishek24288/bookstore-backend:1.0
docker push abhishek24288/bookstore-frontend:1.0
```

## 2. Create a cluster and load the images

Kind config: `k8s/kind-config.yaml` (host ports 30080, 30090, and 30030).

```powershell
kind create cluster --config k8s/kind-config.yaml
kind load docker-image abhishek24288/bookstore-backend:1.0 --name bookstore
kind load docker-image abhishek24288/bookstore-frontend:1.0 --name bookstore
```

Minikube equivalent: `minikube start`, then `minikube image load` for both images. With a remote registry and `imagePullPolicy: IfNotPresent`, a pushed image is used when it is not already present on the node.

## 3. Deploy the bookstore

```powershell
kubectl apply -k .
kubectl rollout status deployment/postgres -n bookstore
kubectl rollout status deployment/backend -n bookstore
kubectl rollout status deployment/frontend -n bookstore
kubectl rollout status deployment/prometheus -n monitoring
kubectl rollout status deployment/grafana -n monitoring
```

What this creates:

- Namespace `bookstore`.
- ConfigMap `bookstore-config` for database name, host, port, and API port.
- Secret `bookstore-secret` for the PostgreSQL user, password, and `DATABASE_URL`.
- PersistentVolumeClaim `postgres-pvc` (1Gi) mounted by PostgreSQL.
- Deployments and Services for PostgreSQL (ClusterIP), backend (ClusterIP), and frontend (NodePort 30080).
- CPU and memory requests and limits on the frontend and backend.
- Backend startup, readiness, and liveness probes on `/health`.
- Ingress `bookstore` for host `bookstore.local` (use NodePort when no ingress controller is installed).
- HorizontalPodAutoscaler for the backend (needs metrics-server before it can scale).
- Prometheus, Grafana, and kube-state-metrics in namespace `monitoring`.

## 4. Verify the bookstore

```powershell
kubectl get pods,svc,pvc -n bookstore
curl http://localhost:30080/api/books
curl -X POST http://localhost:30080/api/orders -H "Content-Type: application/json" -d "{\"bookIds\":[1]}"
```

Open http://localhost:30080, confirm the catalogue, and place a demo order.

Backend metrics:

```powershell
kubectl port-forward -n bookstore svc/backend 3000:3000
curl http://localhost:3000/metrics
```

`http_requests_total` is counted by `prom-client` with labels `method`, `route`, and `status_code`. Default process metrics are collected as well.

## 5. Prometheus

Scrape config: `prometheus/prometheus.yml`.

- Job `bookstore-backend` scrapes `backend.bookstore.svc.cluster.local:3000/metrics`.
- Job `kube-state-metrics` scrapes pod and deployment availability.
- Job `kubernetes-cadvisor` scrapes container CPU through the Kubernetes API.

Open http://localhost:30090/targets and confirm `bookstore-backend` is UP.

PromQL:

| Query | Meaning |
|---|---|
| `sum(rate(http_requests_total[5m]))` | Total HTTP request rate over 5 minutes, in requests per second. |
| `sum by (status_code) (http_requests_total)` | Cumulative requests split by status code. |
| `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))` | CPU cores used by containers in the bookstore namespace. |

Run them at http://localhost:30090/graph.

## 6. Grafana

Dashboard export: `grafana/dashboards/online-bookstore-monitoring.json`.

Name: **Online Bookstore Monitoring**. Panels:

1. HTTP request rate over time — `sum(rate(http_requests_total[5m]))`.
2. HTTP requests grouped by status code — `sum by (status_code) (http_requests_total)`.
3. Backend CPU usage — container CPU for the backend container, plus process CPU from the application metrics.
4. Backend Pod availability — available Deployment replicas and ready Pods from kube-state-metrics.

Open http://localhost:30030 (admin / admin) and the dashboard **Online Bookstore Monitoring**.

## 7. Alert rule

Provisioned rule: `grafana/provisioning/alerting/rules.yaml`.

- Name: **HTTP 5xx error rate exceeds 5 percent**.
- Evaluation interval: 1 minute.
- Pending period: 2 minutes (`for: 2m`), so the condition must hold for two consecutive minutes.
- Expression: 5xx rate divided by total rate, multiplied by 100. `clamp_min(..., 0.001)` prevents division by zero.
- Minimum traffic: the ratio is kept only when `sum(rate(http_requests_total[5m])) > 0.05`. Below that, Prometheus returns no series and the rule's no-data state is OK, so an idle site does not page.

Generate HTTP 500s (the UI keeps serving 200s as well; call the test route directly for a high error ratio):

```powershell
1..40 | ForEach-Object { curl -s -o NUL -w "%{http_code}`n" http://localhost:30080/api/error-test }
```

In Grafana, open Alerting → Alert rules. The rule stays Normal until the 5xx percentage is above 5 for 2 minutes, then it becomes Firing. No email contact point is configured.

## Local Docker Compose (optional)

```powershell
docker compose up --build
```

UI: http://localhost:8080. API: http://localhost:3000.

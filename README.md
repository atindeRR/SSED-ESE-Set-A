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

# Implementation, Deployment & Monitoring Solution

## 1. Architecture & Deliverables Summary

| Deliverable | Path / Reference |
|---|---|
| Backend API (Express + PostgreSQL + `prom-client`) | [backend/src/server.js](backend/src/server.js), [backend/Dockerfile](backend/Dockerfile) |
| Frontend UI (React + Vite + Nginx reverse proxy) | [frontend/src/main.jsx](frontend/src/main.jsx), [frontend/nginx.conf](frontend/nginx.conf), [frontend/Dockerfile](frontend/Dockerfile) |
| Local Multi-Container Stack | [docker-compose.yml](docker-compose.yml) |
| Kubernetes Application Manifests (`bookstore` namespace) | [k8s/](k8s/) (`00-namespace.yaml` – `08-hpa.yaml`) |
| Prometheus Configuration | [prometheus/prometheus.yml](prometheus/prometheus.yml) |
| Grafana Dashboard JSON Export | [grafana/online-bookstore-monitoring.json](grafana/online-bookstore-monitoring.json) |
| Grafana Provisioning & Alert Rule | [grafana/provisioning/](grafana/provisioning/) |
| Kubernetes Monitoring Manifests (`monitoring` namespace) | [k8s/monitoring/](k8s/monitoring/) (`00-namespace.yaml` – `03a-grafana-dashboard-cm.yaml`) |
| Verification Screenshots | [screenshots/](screenshots/) |

### Docker Hub Images

- **Backend:** `sidhdocker123/bookstore-backend:1.0.0` (`:latest`) — https://hub.docker.com/r/sidhdocker123/bookstore-backend
- **Frontend:** `sidhdocker123/bookstore-frontend:1.0.0` (`:latest`) — https://hub.docker.com/r/sidhdocker123/bookstore-frontend

---

## 2. How to Build and Run

### Option A: Docker Compose (Local Verification)

```bash
docker compose up -d --build
# Frontend: http://localhost:8080
# Backend API / Health / Metrics: http://localhost:3000/health, http://localhost:3000/metrics
```

### Option B: Kubernetes Deployment (Minikube)

1. **Build and push images:**
   ```bash
   docker build -t sidhdocker123/bookstore-backend:1.0.0 -t sidhdocker123/bookstore-backend:latest ./backend
   docker build -t sidhdocker123/bookstore-frontend:1.0.0 -t sidhdocker123/bookstore-frontend:latest ./frontend
   docker push sidhdocker123/bookstore-backend:1.0.0
   docker push sidhdocker123/bookstore-backend:latest
   docker push sidhdocker123/bookstore-frontend:1.0.0
   docker push sidhdocker123/bookstore-frontend:latest
   ```

2. **Start Minikube with Ingress & Metrics Server:**
   ```bash
   minikube start --driver=docker --addons=ingress,metrics-server
   ```

3. **Deploy the Online Bookstore (`bookstore` namespace):**
   ```bash
   kubectl apply -f k8s/
   kubectl get all,pvc,ingress -n bookstore
   ```

4. **Deploy Monitoring Stack (`monitoring` namespace — kube-state-metrics, Prometheus, Grafana):**
   ```bash
   kubectl apply -f k8s/monitoring/
   kubectl get pods,svc -n monitoring
   ```

5. **Access Application & Monitoring UIs (via `kubectl port-forward`):**
   ```bash
   kubectl port-forward -n bookstore svc/frontend 18080:80
   kubectl port-forward -n monitoring svc/prometheus 19090:9090
   kubectl port-forward -n monitoring svc/grafana 13000:3000
   ```

### Service & Application URLs

| Service | Cluster DNS / Service | NodePort | Local Port-Forward URL |
|---|---|---|---|
| Online Bookstore Frontend | `frontend.bookstore.svc.cluster.local:80` | `30080` | http://localhost:18080 |
| Bookstore Backend API | `backend.bookstore.svc.cluster.local:3000` | ClusterIP | http://localhost:18080/api/books |
| Bookstore Backend Health | `backend.bookstore.svc.cluster.local:3000/health` | ClusterIP | http://localhost:18080/health |
| Bookstore Backend Metrics | `backend.bookstore.svc.cluster.local:3000/metrics` | ClusterIP | http://localhost:18080/metrics |
| PostgreSQL Database | `postgres.bookstore.svc.cluster.local:5432` | ClusterIP | — |
| Prometheus UI | `prometheus.monitoring.svc.cluster.local:9090` | `30090` | http://localhost:19090 |
| Grafana UI (`admin` / `admin`) | `grafana.monitoring.svc.cluster.local:3000` | `30300` | http://localhost:13000 |

---

## 3. PromQL Queries & Interpretation

1. **HTTP Request Rate (`sum(rate(http_requests_total[5m]))`):**
   Computes the per-second rate of HTTP requests handled across all backend pods averaged over a 5-minute sliding window. Observed value during testing: `4.44 req/s`.

2. **HTTP Requests Grouped by Status Code (`sum by (status_code) (http_requests_total)`):**
   Aggregates total cumulative requests by HTTP response status code (`200`, `201`, `500`), enabling immediate visibility into successful traffic versus server errors. Observed values: `200` (`1383`), `201` (`3`), `500` (`316`).

3. **CPU Usage in `bookstore` Namespace (`sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))`):**
   Measures total CPU cores consumed per second by active containers in the `bookstore` namespace (excluding empty and Kubernetes pause `POD` containers), scraped from kubelet cAdvisor. Observed value: `0.0369` cores.

---

## 4. Grafana Dashboard & Alerting

### Dashboard: **Online Bookstore Monitoring**
- Exported JSON: [grafana/online-bookstore-monitoring.json](grafana/online-bookstore-monitoring.json)
- Panels:
  1. **HTTP Request Rate Over Time** (`sum(rate(http_requests_total[5m]))`)
  2. **HTTP Requests Grouped by Status Code** (`sum by (status_code) (http_requests_total)`)
  3. **Backend CPU Usage** (`sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))`)
  4. **Backend Pod Availability / Readiness** (`sum(kube_pod_status_ready{namespace="bookstore", pod=~"backend-.*", condition="true"})`)

### Alert Rule: **Bookstore High HTTP 5xx Error Rate**
- Provisioned in [grafana/provisioning/alerting/alert-rules.yaml](grafana/provisioning/alerting/alert-rules.yaml)
- **Evaluation interval:** `30s` | **Pending period (`for`):** `2m`
- **Expressions:**
  - `A` (5xx error %): `((sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100`
  - `B` (Total traffic rate): `sum(rate(http_requests_total[5m])) or vector(0)`
  - `E` (Condition): `($C > 5) && ($D >= 0.05)`
- **False-Alert Prevention:** `or vector(0)` prevents `NoData` when zero 5xx errors exist, `clamp_min(..., 0.001)` prevents division by zero, and the minimum-traffic guard (`$D >= 0.05` req/s) ensures the alert does not fire when the service has zero or negligible traffic.
- **Controlled Alert Test:** Sending controlled requests to `/api/simulate-error` raised the 5xx rate above 5% (`~30.15%` at `3.82 req/s`) and transitioned the rule from `Normal` -> `Pending` -> `Firing` after 2 consecutive minutes.

---

## 5. Verification Evidence

### Cluster Output (`bookstore` & `monitoring`)

```text
NAME                            READY   STATUS    RESTARTS   AGE
pod/backend-5f884d4999-4hpps    1/1     Running   0          22m
pod/backend-5f884d4999-rxt98    1/1     Running   0          26m
pod/frontend-68c6fd49c7-6q7k2   1/1     Running   0          33m
pod/frontend-68c6fd49c7-dwtnn   1/1     Running   0          33m
pod/postgres-7cd5b776b5-kxs9v   1/1     Running   0          33m

NAME               TYPE        CLUSTER-IP       EXTERNAL-IP   PORT(S)        AGE
service/backend    ClusterIP   10.98.74.255     <none>        3000/TCP       33m
service/frontend   NodePort    10.97.166.204    <none>        80:30080/TCP   33m
service/postgres   ClusterIP   10.110.197.238   <none>        5432/TCP       33m

NAME                                 STATUS   VOLUME                                     CAPACITY   ACCESS MODES   STORAGECLASS
persistentvolumeclaim/postgres-pvc   Bound    pvc-9c660b88-77ec-482a-af51-105f445ff387   1Gi        RWO            standard

NAME                                          CLASS   HOSTS   ADDRESS        PORTS   AGE
ingress.networking.k8s.io/bookstore-ingress   nginx   *       192.168.49.2   80      32m
```

### Screenshots

- **Online Bookstore UI (Catalogue, Book Details & Demo Order):** ![Bookstore UI](screenshots/01-bookstore-ui.png)
- **Prometheus Scrape Targets (`6/6 UP`):** ![Prometheus Targets](screenshots/02-prometheus-targets.png)
- **Prometheus PromQL Queries (`Query 1`, `Query 2`, `Query 3`):** ![PromQL Queries](screenshots/03-prometheus-promql-queries.png)
- **Grafana Dashboard (`Online Bookstore Monitoring`):** ![Grafana Dashboard](screenshots/04-grafana-dashboard.png)
- **Grafana Alert Rule (`Bookstore High HTTP 5xx Error Rate — Firing`):** ![Grafana Alert Rule](screenshots/05-grafana-alert-rule.png)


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

# Complete Implementation, Deployment & Monitoring Documentation

## 1. Project Overview & Architecture

This repository implements the containerized **Online Bookstore** full-stack application (`React + Vite` frontend served by `Nginx`, `Node.js/Express` REST API backend instrumented with `prom-client`, and `PostgreSQL 16` persisted via Kubernetes `PersistentVolumeClaim`) along with full observability (`Prometheus`, `kube-state-metrics`, Kubernetes kubelet/cAdvisor metrics, and `Grafana` dashboarding & alerting).

```text
Browser / Client (http://localhost:8080)
        │
        ▼
[NodePort 30080] Frontend Service (bookstore/frontend:80)
        │  Nginx serves React SPA (/) & proxies /api/, /health, /metrics
        ▼
[ClusterIP 3000] Backend Service (bookstore/backend:3000)
        │  Express REST API + prom-client (/metrics)
        ├────────────────────────────────────┐
        ▼                                    ▼
[ClusterIP 5432] PostgreSQL Service     Prometheus (monitoring/prometheus:9090 -> localhost:9090)
(postgres.bookstore.svc.cluster.local)    ├─ scrapes backend.bookstore.svc.cluster.local:3000/metrics
        │                                 ├─ scrapes kube-state-metrics.monitoring.svc.cluster.local:8080
        ▼                                 └─ scrapes kubernetes-cadvisor (/api/v1/nodes/.../proxy/metrics/cadvisor)
PVC: postgres-pvc (1Gi, standard)            │
                                             ▼
                                        Grafana (monitoring/grafana:3000 -> localhost:3000)
                                          ├─ Dashboard: "Online Bookstore Monitoring" (4 panels)
                                          └─ Alert Rule: "High HTTP 5xx Error Rate (>5%)" (2m pending)
```

## 2. Technology Stack

- **Frontend:** React 18, Vite 5, Nginx `1.27-alpine` (multi-stage Docker build)
- **Backend:** Node.js `20-alpine`, Express 4, `pg`, `cors`, `prom-client`
- **Database:** PostgreSQL `16-alpine` with `ReadWriteOnce` PVC (`standard` / `rancher.io/local-path`)
- **Orchestration:** Kubernetes (`kind` cluster `bookstore`, namespaces `bookstore` and `monitoring`)
- **Monitoring & Alerting:** Prometheus `v2.54.1`, `kube-state-metrics` `v2.13.0`, Kubernetes cAdvisor, Grafana `11.2.2`

## 3. Prerequisites

- Docker Engine / Docker Desktop (authenticated to Docker Hub as `adityamishra1612`)
- `kubectl` CLI
- Local Kubernetes cluster (`kind`, `minikube`, or Docker Desktop Kubernetes) with a default `StorageClass`

## 4. Docker Containerization & Registry Images

### Build, Tag & Push Commands

```powershell
# Build backend image
docker build -t online-bookstore-backend:1.0.0 -t adityamishra1612/online-bookstore-backend:1.0.0 ./backend

# Build multi-stage frontend image
docker build -t online-bookstore-frontend:1.0.0 -t adityamishra1612/online-bookstore-frontend:1.0.0 ./frontend

# Push images to Docker Hub (requires prior `docker login`)
docker push adityamishra1612/online-bookstore-backend:1.0.0
docker push adityamishra1612/online-bookstore-frontend:1.0.0
```

### Published Docker Images

- **Backend Image:** `adityamishra1612/online-bookstore-backend:1.0.0` (https://hub.docker.com/r/adityamishra1612/online-bookstore-backend)
- **Frontend Image:** `adityamishra1612/online-bookstore-frontend:1.0.0` (https://hub.docker.com/r/adityamishra1612/online-bookstore-frontend)

## 5. Kubernetes Deployment (`bookstore` Namespace)

### ConfigMap & Secret Setup

Non-sensitive configuration lives in `k8s/01-configmap.yaml` (`bookstore-config`):
- `DATABASE_HOST`: `postgres.bookstore.svc.cluster.local`
- `DATABASE_PORT`: `5432`
- `DATABASE_NAME`: `bookstore`
- `APPLICATION_PORT`: `3000`

Database credentials are stored in a Kubernetes `Secret` (`bookstore-secret`) and **never committed to Git**. Create the Secret imperatively before deploying (see `k8s/02-secret.yaml.example`):

```powershell
kubectl apply -f k8s/00-namespace.yaml
kubectl create secret generic bookstore-secret `
  --namespace bookstore `
  --from-literal=POSTGRES_USER=bookstore `
  --from-literal=POSTGRES_PASSWORD='<disposable-exam-password>'
```

### Deploy All Bookstore Manifests

```powershell
kubectl apply -f k8s/
kubectl get pods,svc,pvc,deployments -n bookstore
```

### PostgreSQL PVC Details

- **PVC Name:** `postgres-pvc` (namespace `bookstore`)
- **Access Mode:** `ReadWriteOnce`
- **Requested Storage:** `1Gi`
- **StorageClass:** `standard` (`rancher.io/local-path` dynamic provisioner)
- **Mount Path:** `/var/lib/postgresql/data` (`subPath: pgdata`)

## 6. Application & Monitoring Endpoints

| Service / Endpoint | URL |
|---|---|
| **Bookstore Frontend UI** | http://localhost:8080 |
| **Book Catalogue API (`GET /api/books`)** | http://localhost:8080/api/books |
| **Demo Orders API (`POST /api/orders`, `GET /api/orders`)** | http://localhost:8080/api/orders |
| **Backend Health Probe (`GET /health`)** | http://localhost:8080/health |
| **Backend Prometheus Metrics (`GET /metrics`)** | http://localhost:8080/metrics |
| **Prometheus UI** | http://localhost:9090 |
| **Grafana UI** | http://localhost:3000 |

## 7. Prometheus & Grafana Setup (`monitoring` Namespace)

Deploy Prometheus, `kube-state-metrics`, and Grafana (with auto-provisioned Prometheus datasource, dashboard, and alert rule):

```powershell
kubectl create namespace monitoring --dry-run=client -o yaml | kubectl apply -f -
kubectl create configmap prometheus-config -n monitoring --from-file=prometheus.yml=prometheus/prometheus.yml --dry-run=client -o yaml | kubectl apply -f -
kubectl create configmap grafana-dashboard-bookstore -n monitoring --from-file=online-bookstore-monitoring.json=prometheus/grafana-dashboard.json --dry-run=client -o yaml | kubectl apply -f -
kubectl apply -f prometheus/k8s-monitoring.yaml
kubectl get pods,svc -n monitoring
```

### Required PromQL Queries (see `prometheus/promql-queries.md`)

1. **HTTP Request Rate:**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
2. **HTTP Requests Grouped by Status Code:**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
3. **CPU Usage (`bookstore` Namespace):**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```

### Grafana Dashboard & Alert Rule

- **Dashboard Title:** `Online Bookstore Monitoring` (`prometheus/grafana-dashboard.json`)
  - Panel 1: HTTP Request Rate Over Time (`reqps`)
  - Panel 2: HTTP Requests Grouped by Status Code (`short`)
  - Panel 3: Backend CPU Usage (`cores`)
  - Panel 4: Backend Pod Availability / Readiness (`kube-state-metrics`)
- **Alert Rule:** `High HTTP 5xx Error Rate (>5%)` (`prometheus/alert-documentation.md`)
  - Evaluates every `30s` with a `2m` consecutive pending period (`for: 2m`)
  - Threshold: `> 5%` HTTP 5xx error rate with minimum traffic guard `sum(rate(http_requests_total[5m])) > 0.05`

## 8. Testing & Verification Results

### Verification Commands

```powershell
# Kubernetes state
kubectl get namespace bookstore
kubectl get pods,svc,pvc,deployments -n bookstore
kubectl get pods,svc -n monitoring

# Application & API checks
Invoke-RestMethod http://localhost:8080/health
Invoke-RestMethod http://localhost:8080/api/books
Invoke-RestMethod http://localhost:8080/api/orders -Method Post -ContentType 'application/json' -Body '{"bookIds":[1,2]}'

# PVC persistence test
kubectl delete pod -n bookstore -l app=postgres
kubectl wait --for=condition=available deployment/postgres -n bookstore --timeout=90s
Invoke-RestMethod http://localhost:8080/api/orders

# Controlled HTTP 500 alert verification
curl.exe -s -o NUL -w "%{http_code}\n" http://localhost:8080/api/error-test
```

### Observed Verification Summary

- All Pods in `bookstore` (`backend`, `frontend`, `postgres`) and `monitoring` (`prometheus`, `kube-state-metrics`, `grafana`) reached `1/1 Running`.
- `postgres-pvc` reached `Bound` (`1Gi`, `RWO`, `standard`) and persisted order `ORD-1797568802884` across multiple `postgres` Pod deletions with `0` backend restarts.
- All 4 Prometheus targets (`bookstore-backend`, `kube-state-metrics`, `kubernetes-cadvisor`, `prometheus`) reported `UP`.
- All 3 required PromQL queries and all 4 Grafana dashboard panels returned live non-empty data.
- Grafana alert rule `High HTTP 5xx Error Rate (>5%)` transitioned from `Normal` -> `Pending` (`04:46:30Z`) -> `Alerting` / `Firing` (`04:47:30Z`) during the controlled `/api/error-test` test.

## 9. Evidence Screenshots (`screenshots/`)

- [03-registry-images.png](screenshots/03-registry-images.png)
- [07-bookstore-homepage.png](screenshots/07-bookstore-homepage.png)
- [08-book-catalogue.png](screenshots/08-book-catalogue.png)
- [09-demo-order-success.png](screenshots/09-demo-order-success.png)
- [10-prometheus-targets.png](screenshots/10-prometheus-targets.png)
- [11-promql-request-rate.png](screenshots/11-promql-request-rate.png)
- [12-promql-status-codes.png](screenshots/12-promql-status-codes.png)
- [13-promql-cpu.png](screenshots/13-promql-cpu.png)
- [14-grafana-dashboard.png](screenshots/14-grafana-dashboard.png)
- [15-grafana-alert-rule.png](screenshots/15-grafana-alert-rule.png)

*(Terminal screenshots `01-frontend-docker-build.png`, `02-backend-docker-build.png`, `04-bookstore-pods.png`, `05-bookstore-services.png`, and `06-postgres-pvc-bound.png` are captured directly on the local terminal via Windows Snipping Tool.)*

## 10. Repository & Pull Request Links

- **Forked Repository:** https://github.com/aditya-mishra-007/SSED-ESE-Set-A
- **Original Instructor Repository:** https://github.com/atindeRR/SSED-ESE-Set-A
- **Pull Request:** Pending student roll number confirmation & GitHub PR submission (`https://github.com/atindeRR/SSED-ESE-Set-A/compare/main...aditya-mishra-007:SSED-ESE-Set-A:main`)

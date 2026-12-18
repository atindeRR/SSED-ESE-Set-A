# Online Bookstore — Fullstack Kubernetes Deployment & Monitoring Solution (SSED ESE Set A)

Complete implementation and live verification of **Q1 (Containerization & Kubernetes Deployment)** and **Q2 (Prometheus, Grafana Dashboard & Alerting)** for the Online Bookstore application.

| Submission Field | Details |
|---|---|
| **Student Name** | Anushka Rajput |
| **University Roll Number** | `2400291520059` |
| **Forked GitHub Repository** | `https://github.com/AnaaOps/SSED-ESE-Set-A` |
| **Pull Request URL** | `https://github.com/atindeRR/SSED-ESE-Set-A/pull/82` |
| **Upstream Repository** | `https://github.com/atindeRR/SSED-ESE-Set-A` |
| **Docker Hub Backend Image** | `anushkaa30/bookstore-backend:1.0.0` (`https://hub.docker.com/r/anushkaa30/bookstore-backend`) |
| **Docker Hub Frontend Image** | `anushkaa30/bookstore-frontend:1.0.0` (`https://hub.docker.com/r/anushkaa30/bookstore-frontend`) |

---

## Live Application & Monitoring URLs

When running on the local `kind` cluster (`bookstore-cluster` via [`k8s/kind-config.yaml`](k8s/kind-config.yaml)):

| Service | Access URL | Credentials / Notes |
|---|---|---|
| **Bookstore Frontend (React + Nginx)** | `http://localhost:30080` | NodePort `30080` -> `frontend:80` (also Ingress host `bookstore.local`) |
| **Bookstore Books API** | `http://localhost:30080/api/books` | Proxied by Nginx to `backend:3000` (`GET`, `POST`, `GET /:id`) |
| **Bookstore Orders API** | `http://localhost:30080/api/orders` | Proxied by Nginx to `backend:3000` (`GET`, `POST`) |
| **Backend Metrics Endpoint** | `http://localhost:30080/metrics` | Prometheus `prom-client` metrics (`http_requests_total`, `http_request_duration_seconds`, Node.js runtime) |
| **Prometheus UI & Targets** | `http://localhost:30090` | NodePort `30090` -> `prometheus:9090` (`/targets`, `/graph`) |
| **Grafana Dashboard & Alerting** | `http://localhost:30300` | NodePort `30300` -> `grafana:3000` · Login: `admin` / `admin123` |
| **Grafana Dashboard Direct Link** | `http://localhost:30300/d/online-bookstore-monitoring/online-bookstore-monitoring` | Provisioned dashboard: **Online Bookstore Monitoring** |

---

## Repository Deliverables Overview

- **Application Code:**
  - [`backend/src/server.js`](backend/src/server.js): Express REST API (`/health`, `/api/books`, `/api/books/:id`, `/api/orders`, `/api/simulate-error`, `/metrics`), PostgreSQL pool initialization with startup retries + idle client error handling, `DATABASE_URL` or ConfigMap/Secret env assembly, and `prom-client` instrumentation.
  - [`frontend/src/main.jsx`](frontend/src/main.jsx), [`frontend/index.html`](frontend/index.html), [`frontend/src/style.css`](frontend/src/style.css), [`frontend/nginx.conf`](frontend/nginx.conf), [`frontend/vite.config.js`](frontend/vite.config.js): Upgraded React UI featuring live API/PostgreSQL health indicator, catalogue stats, search & sorting, book cover cards, Book Details modal, Add Book modal (`POST /api/books`), Shopping Cart drawer with quantity/checkout controls, Recent Orders history (`GET /api/orders`), and Nginx `/health`, `/api/`, and `/metrics` reverse proxying.
- **Containerization & Compose:**
  - [`backend/Dockerfile`](backend/Dockerfile): Optimized two-stage `node:20-alpine` image running as non-root `node` user with `/health` `HEALTHCHECK`.
  - [`frontend/Dockerfile`](frontend/Dockerfile): Multi-stage build (`node:20-alpine` Vite builder -> `nginx:alpine` static + reverse-proxy runtime) with `/healthz` `HEALTHCHECK`.
  - [`docker-compose.yml`](docker-compose.yml) & [`docker-compose.monitoring.yml`](docker-compose.monitoring.yml): Local Docker Compose stack (PostgreSQL 16, Backend, Frontend, plus optional Prometheus & Grafana).
- **Kubernetes Manifests (`bookstore` Namespace):**
  - [`k8s/00-namespace.yaml`](k8s/00-namespace.yaml) — `bookstore` Namespace
  - [`k8s/01-configmap.yaml`](k8s/01-configmap.yaml) — `bookstore-config` ConfigMap (`POSTGRES_HOST=postgres.bookstore.svc.cluster.local`, `POSTGRES_PORT=5432`, `POSTGRES_DB=bookstore`, `PORT=3000`)
  - [`k8s/02-secret.yaml`](k8s/02-secret.yaml) — `bookstore-secret` Secret (`POSTGRES_USER`, `POSTGRES_PASSWORD`)
  - [`k8s/03-database-pvc.yaml`](k8s/03-database-pvc.yaml) — `postgres-pvc` PVC (`1Gi`, `ReadWriteOnce`)
  - [`k8s/04-database.yaml`](k8s/04-database.yaml) — `postgres` Deployment (`postgres:16-alpine`, `pg_isready` probes, PVC mount) & ClusterIP Service
  - [`k8s/05-backend.yaml`](k8s/05-backend.yaml) — `backend` Deployment (2 replicas, `DATABASE_URL` built from ConfigMap/Secret, `/health` liveness/readiness probes, CPU/memory requests & limits, Prometheus annotations) & ClusterIP Service
  - [`k8s/06-frontend.yaml`](k8s/06-frontend.yaml) — `frontend` Deployment (2 replicas, `/healthz` probes, CPU/memory requests & limits) & NodePort Service (`30080`)
  - [`k8s/07-ingress.yaml`](k8s/07-ingress.yaml) — `bookstore-ingress` (`networking.k8s.io/v1`, host `bookstore.local`)
  - [`k8s/08-hpa.yaml`](k8s/08-hpa.yaml) — `backend-hpa` (`autoscaling/v2`, min 2 / max 5 replicas at 70% CPU)
- **Monitoring Stack (`prometheus/`, `grafana/`, `k8s/monitoring/`, [`MONITORING.md`](MONITORING.md)):**
  - [`prometheus/prometheus.yml`](prometheus/prometheus.yml) — Prometheus scrape configuration for `bookstore-backend` endpoints in `bookstore`, `kubernetes-cadvisor`, and `kube-state-metrics`
  - [`grafana/dashboards/online-bookstore-monitoring.json`](grafana/dashboards/online-bookstore-monitoring.json) — Exported Grafana dashboard JSON (**Online Bookstore Monitoring**)
  - [`grafana/provisioning/alerting/bookstore-alerts.yaml`](grafana/provisioning/alerting/bookstore-alerts.yaml) — Grafana alert rule (**Bookstore High HTTP 5xx Error Rate**)
  - [`k8s/monitoring/`](k8s/monitoring/) — Complete Kubernetes manifests for `monitoring` Namespace (`Prometheus`, `kube-state-metrics`, `Grafana`, RBAC, ConfigMaps)
- **Verification Evidence (`screenshots/`):**
  - [`screenshots/01-bookstore-ui.png`](screenshots/01-bookstore-ui.png) — Live Campus Bookstore UI with 4 seeded books & demo order confirmation banner
  - [`screenshots/02-prometheus-targets.png`](screenshots/02-prometheus-targets.png) — Prometheus `/targets` showing all 5 targets across 4 jobs `UP`
  - [`screenshots/03-promql-queries.png`](screenshots/03-promql-queries.png) — Prometheus `/graph` executing all 3 required PromQL queries
  - [`screenshots/04-grafana-dashboard.png`](screenshots/04-grafana-dashboard.png) — Grafana **Online Bookstore Monitoring** dashboard with all panels populated
  - [`screenshots/05-grafana-alert-details.png`](screenshots/05-grafana-alert-details.png) — Grafana alert rule configuration (`Every 30s`, `2m` pending period, annotations)
  - [`screenshots/06-grafana-alert-history.png`](screenshots/06-grafana-alert-history.png) — Alert state history (`Pending` -> `Alerting` -> `Normal`)

---

## Setup & Reproduction Commands

### 1. Build, Tag & Push Docker Images (`anushkaa30`)

```bash
docker build -t anushkaa30/bookstore-backend:1.0.0 -t anushkaa30/bookstore-backend:latest ./backend
docker build -t anushkaa30/bookstore-frontend:1.0.0 -t anushkaa30/bookstore-frontend:latest ./frontend

docker login -u anushkaa30
docker push anushkaa30/bookstore-backend:1.0.0
docker push anushkaa30/bookstore-backend:latest
docker push anushkaa30/bookstore-frontend:1.0.0
docker push anushkaa30/bookstore-frontend:latest
```

- **Backend Docker Hub Repository:** `https://hub.docker.com/r/anushkaa30/bookstore-backend` (`anushkaa30/bookstore-backend:1.0.0`, `:latest` — `sha256:d97ac7082beb5a0e557966dc02d26108cc10b74275a34b11f324d6e1f573d50c`)
- **Frontend Docker Hub Repository:** `https://hub.docker.com/r/anushkaa30/bookstore-frontend` (`anushkaa30/bookstore-frontend:1.0.0`, `:latest` — `sha256:e6403e095d3e3cba365967c5d694b85261a9de8b4d36fc643636e03a6f03fd29`)

### 2. Optional: Verify with Docker Compose

```bash
docker compose up -d --build
curl -s http://localhost:3000/health
curl -s http://localhost:8080/api/books
```
*(Smoke-tested locally on non-conflicting ports `13000`/`18080`, returning `{"status":"ok","database":"connected"}` and the seeded book catalogue.)*

### 3. Deploy to Kubernetes (`kind`)

```bash
# Create cluster with NodePort mappings (30080, 30090, 30300)
kind create cluster --config ./k8s/kind-config.yaml --image mirror.gcr.io/kindest/node:v1.31.2

# Load locally built images into kind
kind load docker-image --name bookstore-cluster anushkaa30/bookstore-backend:1.0.0 anushkaa30/bookstore-frontend:1.0.0

# Apply bookstore manifests (00-namespace through 08-hpa)
kubectl apply -f k8s/00-namespace.yaml -f k8s/01-configmap.yaml -f k8s/02-secret.yaml \
  -f k8s/03-database-pvc.yaml -f k8s/04-database.yaml -f k8s/05-backend.yaml \
  -f k8s/06-frontend.yaml -f k8s/07-ingress.yaml -f k8s/08-hpa.yaml

# Apply monitoring stack (Prometheus, kube-state-metrics, Grafana)
kubectl apply -f k8s/monitoring/

# Wait for rollouts
kubectl rollout status deployment/postgres deployment/backend deployment/frontend -n bookstore
kubectl rollout status deployment/prometheus deployment/kube-state-metrics deployment/grafana -n monitoring
```

---

## Verification Evidence (Live Command Outputs)

### Kubernetes Workloads, Services, PVC & Ingress

```text
$ kubectl get pods,svc,pvc,ingress,hpa -n bookstore
NAME                            READY   STATUS    RESTARTS   AGE
pod/backend-bdfb8cd9d-mr6zl     1/1     Running   0          30m
pod/backend-bdfb8cd9d-zl249     1/1     Running   0          30m
pod/frontend-7878ddbc4f-mwnfv   1/1     Running   0          21m
pod/frontend-7878ddbc4f-scfb4   1/1     Running   0          21m
pod/postgres-77855f49f9-jn22k   1/1     Running   0          50m

NAME               TYPE        CLUSTER-IP      EXTERNAL-IP   PORT(S)        AGE
service/backend    ClusterIP   10.96.237.161   <none>        3000/TCP       52m
service/frontend   NodePort    10.96.241.164   <none>        80:30080/TCP   52m
service/postgres   ClusterIP   10.96.137.140   <none>        5432/TCP       52m

NAME                                 STATUS   VOLUME                                     CAPACITY   ACCESS MODES   STORAGECLASS   VOLUMEATTRIBUTESCLASS   AGE
persistentvolumeclaim/postgres-pvc   Bound    pvc-2d48f0e2-d2e2-481b-afb7-b438acbfe67b   1Gi        RWO            standard       <unset>                 52m

NAME                                          CLASS   HOSTS             ADDRESS   PORTS   AGE
ingress.networking.k8s.io/bookstore-ingress   nginx   bookstore.local             80      52m

NAME                                              REFERENCE            TARGETS              MINPODS   MAXPODS   REPLICAS   AGE
horizontalpodautoscaler.autoscaling/backend-hpa   Deployment/backend   cpu: <unknown>/70%   2         5         2          52m
```

```text
$ kubectl get pods,svc -n monitoring
NAME                                      READY   STATUS    RESTARTS   AGE
pod/grafana-695f74977-4qz8w               1/1     Running   0          52m
pod/kube-state-metrics-5799bdb97c-fg84c   1/1     Running   0          52m
pod/prometheus-746c7b5f7b-ssb6j           1/1     Running   0          52m

NAME                         TYPE        CLUSTER-IP      EXTERNAL-IP   PORT(S)          AGE
service/grafana              NodePort    10.96.230.220   <none>        3000:30300/TCP   52m
service/kube-state-metrics   ClusterIP   10.96.97.124    <none>        8080/TCP         52m
service/prometheus           NodePort    10.96.249.253   <none>        9090:30090/TCP   52m
```

### API Connectivity & PostgreSQL PVC Persistence

```bash
# List book catalogue
curl -s http://localhost:30080/api/books
# -> Returns 4 seeded books from PostgreSQL

# Place demo order
curl -s -X POST http://localhost:30080/api/orders \
  -H 'Content-Type: application/json' -d '{"bookIds":[1,2]}'
# -> {"message":"Demo order accepted","bookIds":[1,2],"orderId":"ORD-1797569319784"}

# Delete postgres Pod to verify PVC persistence
kubectl delete pod -l app=postgres -n bookstore
kubectl rollout status deployment/postgres -n bookstore
curl -s http://localhost:30080/api/orders
# -> [{"id":1,"order_id":"ORD-1797569319784","book_ids":[1,2],"created_at":"2026-12-18T04:48:39.784Z"}]

# Verify backend Prometheus metrics endpoint
curl -s http://localhost:30080/metrics
# -> # TYPE process_cpu_seconds_total counter
# -> process_cpu_seconds_total 12.590831999999997
# -> # TYPE http_requests_total counter
# -> http_requests_total{method="GET",route="/health",status_code="200"} 482
# -> http_requests_total{method="GET",route="/metrics",status_code="200"} 120
# -> http_requests_total{method="GET",route="/api/books",status_code="200"} 1
# -> http_requests_total{method="GET",route="/api/orders",status_code="200"} 2
```

For full Q2 PromQL explanations, Grafana panel details, and controlled 5xx alert verification, see [`MONITORING.md`](MONITORING.md).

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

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

---

# Q1 Part A — Docker Containerization (Student Notes)

This section documents the Docker setup for the supplied Online Bookstore starter code.

## Images

| Image | Tag | Dockerfile | Base |
|---|---|---|---|
| `harshcode115/bookstore-frontend` | `1.0` | `frontend/Dockerfile` | `node:20-alpine` (build) + `nginx:1.27-alpine` (serve) |
| `harshcode115/bookstore-backend` | `1.0` | `backend/Dockerfile` | `node:20-alpine` |

The frontend uses a multi-stage build. The backend installs production dependencies only and runs as the non-root `node` user. Both folders have a `.dockerignore` file.

## Build and tag

Run from the repository root:

```bash
docker build -t harshcode115/bookstore-backend:1.0 ./backend
docker build -t harshcode115/bookstore-frontend:1.0 ./frontend
```

Re-tag for another registry if needed:

```bash
docker tag harshcode115/bookstore-backend:1.0 <registry>/<user>/bookstore-backend:1.0
docker tag harshcode115/bookstore-frontend:1.0 <registry>/<user>/bookstore-frontend:1.0
```

Push after login:

```bash
docker login
docker push <registry>/<user>/bookstore-backend:1.0
docker push <registry>/<user>/bookstore-frontend:1.0
```

## Configuration

- Backend: `DATABASE_URL` (PostgreSQL connection string, for example `postgresql://bookstore:<password>@db:5432/bookstore`) and `PORT` (default `3000`). No credentials are written in source code. If `DATABASE_URL` is not set, `pg` uses the standard `PGHOST`, `PGUSER`, `PGPASSWORD`, `PGDATABASE` variables.
- Frontend: `VITE_API_URL` is a build-time variable. The default `http://localhost:3000` is used for `npm run dev`. The Docker build passes `VITE_API_URL=""`, so the browser uses the same origin and nginx sends `/api/` and `/metrics` to `http://backend:3000` (see `frontend/nginx.conf`).
- The backend handles `SIGTERM`/`SIGINT`: it stops accepting requests, closes the HTTP server, ends the PostgreSQL pool and exits.

## Run with Docker Compose (local test)

```bash
cp .env.example .env        # then edit POSTGRES_PASSWORD in .env
# Compose refuses to start if POSTGRES_PASSWORD is not set
docker compose up -d --build
docker compose ps
```

- Frontend: http://localhost:8088
- Backend: http://localhost:3000
- PostgreSQL: localhost:5432 (inside the Compose network the host name is `db`)

Stop and remove the test database volume:

```bash
docker compose down -v
```

## Run containers without Compose

```bash
docker network create bookstore-net

docker run -d --name bookstore-db --network bookstore-net \
  -e POSTGRES_DB=bookstore -e POSTGRES_USER=bookstore -e POSTGRES_PASSWORD='<password>' \
  postgres:16-alpine

docker run -d --name bookstore-backend --network bookstore-net -p 3000:3000 \
  -e DATABASE_URL='postgresql://bookstore:<password>@bookstore-db:5432/bookstore' \
  harshcode115/bookstore-backend:1.0

docker run -d --name bookstore-frontend --network bookstore-net -p 8088:80 \
  harshcode115/bookstore-frontend:1.0
```

## Test

```bash
# Frontend page
curl -i http://localhost:8088/

# Backend directly
curl http://localhost:3000/health
curl http://localhost:3000/api/books
curl -X POST http://localhost:3000/api/orders -H 'Content-Type: application/json' -d '{"bookIds":[1]}'
curl http://localhost:3000/metrics

# Through the frontend nginx proxy
curl http://localhost:8088/api/books
curl -X POST http://localhost:8088/api/orders -H 'Content-Type: application/json' -d '{"bookIds":[1]}'
curl http://localhost:8088/metrics

# Graceful shutdown check
docker compose stop backend
docker compose logs backend | tail -5
```

Expected results: `/health` returns `{"status":"ok"}`. `/api/books` returns the seeded book list. `POST /api/orders` returns `201` with `"Demo order accepted"`. `/metrics` returns Prometheus text, including `http_requests_total`.

---

# Submission Guide — Online Bookstore (Student Notes)

## Student details

- Name: Harsh Srivastava
- University roll number: 202401100300115
- GitHub repository (fork): https://github.com/HarshCode115/SSED-ESE-Set-A
- Pull Request: `https://github.com/atindeRR/SSED-ESE-Set-A/pull/91`

## Architecture

```text
                     Browser (http://localhost:8080 via port-forward or NodePort 30080)
                                     |
                                     v
  frontend Service (NodePort 30080, ns bookstore)
        -> frontend Deployment (nginx:1.27-alpine, React build)
                                     |  nginx proxies /api/ and /metrics to http://backend:3000
                                     v
  backend Service (ClusterIP :3000, ns bookstore)
        -> backend Deployment (2 pods, node:20-alpine, Express API)
                                     |  DATABASE_URL = postgresql://...@database:5432/bookstore
                                     v
  database Service (ClusterIP :5432, ns bookstore)
        -> database Deployment (postgres:16-alpine)
                                     |
               PersistentVolumeClaim bookstore-db-pvc (1Gi, ReadWriteOnce)

  Monitoring (namespace monitoring)
     Prometheus -> scrapes backend.bookstore.svc.cluster.local:3000/metrics,
                   kube-state-metrics.kube-system.svc.cluster.local:8080/metrics,
                   and kubelet cAdvisor
     Grafana -> Prometheus data source, dashboard "Online Bookstore Monitoring", alert rule
```

## Technologies used

- Frontend: React 18, Vite 5, nginx 1.27
- Backend: Node.js 20, Express 4, `pg`, `prom-client`
- Database: PostgreSQL 16
- Containers: Docker, Docker Compose
- Orchestration: Kubernetes (Docker Desktop Kubernetes v1.36.1)
- Monitoring: Prometheus v2.54.1, kube-state-metrics v2.13.0, Grafana 11.2.2

## Q1 — Docker containerization and Kubernetes deployment

Docker build and local test steps are in the "Q1 Part A — Docker Containerization" section above.

### Images

- Backend: https://hub.docker.com/r/harshcode115/bookstore-backend — `harshcode115/bookstore-backend:1.0`
- Frontend: https://hub.docker.com/r/harshcode115/bookstore-frontend — `harshcode115/bookstore-frontend:1.0`

Both images are pushed to Docker Hub. Registry availability was verified with `docker manifest inspect` and `docker buildx imagetools inspect` (index digests: backend `sha256:c55402a560a66e7d0e12b551c0b41d2e5c847fc077a2516241246f2b267a2625`, frontend `sha256:791d0f6c08fd3d0b965518773768cf41d087f2e4e79d3ceef53f597b0e7db26d`).

### Kubernetes manifests (`k8s/`)

| File | Resources |
|---|---|
| `00-namespace.yaml` | Namespace `bookstore` |
| `01-configmap.yaml` | ConfigMap `bookstore-config` (PORT, POSTGRES_DB, DB_HOST, DB_PORT) |
| `02-secret.yaml` | Secret `bookstore-secret` (placeholder values only) |
| `03-database-pvc.yaml` | PVC `bookstore-db-pvc` (1Gi) |
| `04-database.yaml` | PostgreSQL Deployment + ClusterIP Service `database` (port 5432) |
| `05-backend.yaml` | Backend Deployment (2 replicas, env from ConfigMap/Secret, CPU/memory requests and limits, liveness + readiness probes on `/health`) + ClusterIP Service `backend` (port 3000) |
| `06-frontend.yaml` | Frontend Deployment (CPU/memory requests and limits) + NodePort Service `frontend` (port 80, nodePort 30080) |
| `07-ingress.yaml` | Ingress `bookstore-ingress` (host `bookstore.local`, optional ingress controller) |
| `08-hpa.yaml` | HPA `backend-hpa` (2–5 replicas, 60% CPU target; needs metrics-server) |

### Deploy and verify

```bash
# Build, tag and push images
docker build -t harshcode115/bookstore-backend:1.0 ./backend
docker build -t harshcode115/bookstore-frontend:1.0 ./frontend
docker push harshcode115/bookstore-backend:1.0
docker push harshcode115/bookstore-frontend:1.0

# Deploy
kubectl apply -f k8s/
kubectl wait --for=condition=available deployment/database deployment/backend deployment/frontend -n bookstore --timeout=180s

# Verify
kubectl get pods -n bookstore
kubectl get svc -n bookstore
kubectl get pvc -n bookstore
kubectl get hpa -n bookstore

# Access frontend (works on Docker Desktop Kubernetes)
kubectl port-forward -n bookstore svc/frontend 8080:80
```

Open http://localhost:8080. On Docker Desktop Kubernetes the NodePort `localhost:30080` was not reachable in testing, so use `kubectl port-forward` or install an ingress controller and apply `k8s/07-ingress.yaml`.

Smoke tests through the frontend:

```bash
curl -i http://localhost:8080/
curl http://localhost:8080/api/books
curl -X POST http://localhost:8080/api/orders -H 'Content-Type: application/json' -d '{"bookIds":[1]}'
curl http://localhost:8080/metrics

# Backend health directly (nginx does not proxy /health)
kubectl port-forward -n bookstore svc/backend 3002:3000
curl http://localhost:3002/health
```

Expected: page 200, books list with 2 seeded books, order returns `201` with `Demo order accepted`, metrics show `http_requests_total`, health returns `{"status":"ok"}`.

Secrets: `k8s/02-secret.yaml` has placeholder values only. Replace them before a real deployment with `kubectl create secret generic bookstore-secret -n bookstore ...`. Never commit real credentials.

## Q2 — Monitoring, dashboarding and alerting

### Metrics in the backend

The backend already uses `prom-client` in `backend/src/server.js`:

- Default process metrics via `client.collectDefaultMetrics()`.
- Counter `http_requests_total{method, route, status_code}` incremented when each HTTP response finishes.
- Endpoint `GET /metrics` returns Prometheus text format.

### Prometheus

- Scrape configuration: `prometheus/prometheus.yml`.
- Targets scraped: `bookstore-backend` (`backend.bookstore.svc.cluster.local:3000/metrics`), `kube-state-metrics`, `kubernetes-cadvisor`, `prometheus`.
- Deploy monitoring stack:

```bash
bash monitoring/deploy-monitoring.sh
kubectl get pods -n monitoring
kubectl get pods -n kube-system -l app.kubernetes.io/name=kube-state-metrics
kubectl port-forward -n monitoring svc/prometheus 9090:9090
```

Open http://localhost:9090/targets. All targets should show `UP`.

### Required PromQL queries

```promql
# Query 1 — HTTP request rate
sum(rate(http_requests_total[5m]))

# Query 2 — HTTP requests grouped by status code
sum by (status_code) (http_requests_total)

# Query 3 — CPU usage for containers in the bookstore namespace
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```

### Grafana dashboard

- Name: **Online Bookstore Monitoring** (uid `bookstore-monitoring`, folder `Online Bookstore`).
- Exported JSON: `monitoring/grafana/bookstore-dashboard.json`.
- Provisioning files: `monitoring/grafana/provisioning/`.
- Access:

```bash
kubectl port-forward -n monitoring svc/grafana 3001:3000
# http://localhost:3001  user: admin  password: from secret grafana-admin (placeholder change-me-grafana)
```

Panels:

| Panel | Visualization | Query |
|---|---|---|
| HTTP Request Rate | Time series | `sum(rate(http_requests_total[5m]))` |
| HTTP Requests by Status Code | Pie chart | `sum by (status_code) (http_requests_total)` |
| Backend CPU Usage | Time series | `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD", pod=~"backend-.*"}[5m]))` |
| Backend Pod Availability | Stat | `kube_deployment_status_replicas_available{namespace="bookstore", deployment="backend"}` |

### Alert rule

- Name: `Online Bookstore HTTP 5xx error rate above 5%` (uid `bookstore-http-5xx-rate`, folder `Online Bookstore`).
- File: `monitoring/grafana/provisioning/alerting/rules.yaml`.
- Evaluation interval: `30s`. Pending period (`for`): `2m`.
- Condition: 5xx error rate > 5% AND total traffic > 0.05 requests/sec (minimum-traffic guard avoids false alerts when traffic is zero).
- 5xx rate query: `(sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.001) * 100`.
- Contact point: `grafana-default-email` (SMTP is not configured; external email delivery is not required by Q2).

Verification:

```bash
curl -u admin:change-me-grafana http://localhost:3001/api/prometheus/grafana/api/v1/rules
```

Generate normal traffic to make the dashboard panels show data:

```bash
for i in $(seq 1 30); do curl -s http://localhost:8080/api/books > /dev/null; curl -s -X POST http://localhost:8080/api/orders -H 'Content-Type: application/json' -d '{"bookIds":[1]}' > /dev/null; done
```

## Screenshots (evidence)

All screenshots in `screenshots/` were captured from the running cluster and applications. No screenshots are illustrative or edited.

| File | What it shows |
|---|---|
| `screenshots/01_frontend_homepage.png` | Frontend homepage with the book catalogue loaded through the Kubernetes frontend Service |
| `screenshots/02_demo_order_success.png` | `GET /api/books` output and `POST /api/orders` returning `201 Created` with `Demo order accepted` |
| `screenshots/03_kubectl_pods_svc_pvc.png` | `kubectl get pods,svc,pvc -n bookstore -o wide` (all Pods Running, PVC Bound) |
| `screenshots/04_kubectl_deployments_services.png` | `kubectl get deployments,svc,ingress,hpa -n bookstore` |
| `screenshots/05_docker_images_build_push.png` | Local images, `docker build` output and Docker Hub registry manifests with digests |
| `screenshots/06a_backend_health.png` | Backend `/health` returning `{"status":"ok"}` |
| `screenshots/06b_backend_metrics.png` | Backend `/metrics` with process metrics and `http_requests_total` |
| `screenshots/07_prometheus_targets.png` | Prometheus targets: `bookstore-backend`, kube-state-metrics, cAdvisor and prometheus all `UP` |
| `screenshots/08a_promql_request_rate.png` | Query 1: `sum(rate(http_requests_total[5m]))` with result |
| `screenshots/08b_promql_by_status.png` | Query 2: `sum by (status_code) (http_requests_total)` with result |
| `screenshots/08c_promql_cpu_usage.png` | Query 3: container CPU usage in the `bookstore` namespace with result |
| `screenshots/09_grafana_dashboard.png` | Grafana dashboard `Online Bookstore Monitoring` with all four panels and data |
| `screenshots/10_grafana_alert_rule.png` | Grafana alert rule list: 1 normal rule, evaluation interval 30s, provisioned |
| `screenshots/10b_grafana_alert_rule_detail.png` | Alert rule detail: 5% threshold, traffic guard, Normal state, evaluated every 30s |
| `screenshots/00_architecture.png` | Architecture diagram |

![Frontend homepage](screenshots/01_frontend_homepage.png)
![Prometheus targets](screenshots/07_prometheus_targets.png)
![Grafana dashboard](screenshots/09_grafana_dashboard.png)

## Submission checklist

- [x] Student name and roll number filled in README and Word report
- [x] Screenshots added in `screenshots/` and embedded in `ESE_Submission_Report.docx`
- [x] Pull Request created from fork to instructor repository: https://github.com/atindeRR/SSED-ESE-Set-A/pull/91
- [x] `ESE_Submission_Report.docx` updated with student details, verification results and screenshots
- [ ] Pull Request reviewed and merged by the instructor (pending instructor action)

---

Best of Luck

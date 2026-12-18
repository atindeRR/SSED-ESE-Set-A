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

# Implementation & Submission Documentation

- **Student Name:** Praveer Singh
- **University Roll Number:** `202401100300181`
- **Student Fork:** https://github.com/Praveersi/SSED-ESE-Set-A
- **Feature Branch:** `feat/bookstore-k8s-monitoring`
- **Upstream Repository:** https://github.com/atindeRR/SSED-ESE-Set-A

## 1. Project Overview & Architecture

The Online Bookstore application is deployed on Minikube (Kubernetes `v1.37.0`) in the `bookstore` namespace and monitored by Prometheus (`v3.17.0`), kube-state-metrics (`v2.21.0`), cAdvisor, and Grafana (`12.3.1`) in the `monitoring` namespace.

```text
Browser (http://localhost:8080 or NodePort :30080)
   │
   ▼
[frontend Service (NodePort 80:30080)] ──► [frontend Pod (Nginx 1.27 + React/Vite dist)]
                                                │
                 /api/*, /health, /metrics      │  proxy_pass http://backend:3000
                                                ▼
[Prometheus (monitoring)] ──scrapes /metrics──► [backend Service (ClusterIP :3000)] ──► [backend Pod (Node 20 + Express + prom-client)]
                                                                                              │
                                                                  DB_HOST DNS                 ▼
                                                   [postgres Service (ClusterIP :5432)] ──► [postgres Pod (postgres:16-alpine)]
                                                                                              │
                                                                                              ▼
                                                                                   [postgres-pvc (1Gi RWO, Bound)]
```

### Key Integration Fixes Applied
- **Same-origin Frontend API (`frontend/src/main.jsx`, `frontend/nginx.conf`, `frontend/vite.config.js`):** Replaced the hardcoded `http://localhost:3000` fallback with `import.meta.env.VITE_API_URL || ''` so production requests go to `/api/books` and `/api/orders` via Nginx reverse proxy (`proxy_pass http://backend:3000/api/`). Confirmed `localhost:3000` is absent from the built `/usr/share/nginx/html` bundle. Added Vite dev proxy rules for local development.
- **Database Configuration & Startup Resilience (`backend/src/server.js`):** Added support for individual environment variables (`DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` / `PG*`) from Kubernetes ConfigMap and Secret alongside `DATABASE_URL`, added a DB connection retry loop in `initDb()`, and updated `/health` to verify PostgreSQL connectivity (`SELECT 1`).
- **Prometheus Cardinality Guard (`backend/src/server.js`):** Normalized unmatched paths in `http_requests_total` (`method`, `route`, `status_code`) to `'unmatched'` so arbitrary 404 paths cannot create unbounded metric label cardinality.

## 2. Technology Stack & Prerequisites

- **Frontend:** React `18.3.1`, Vite `5.4.21`, Nginx `1.27-alpine`
- **Backend:** Node.js `20-alpine`, Express `4.21.2`, `pg` `8.13.1`, `prom-client` `15.1.3`
- **Database:** PostgreSQL `16-alpine` with Kubernetes PVC (`standard` storage class)
- **Container & Orchestration:** Docker `29.9.3`, Minikube `v1.39.0`, `kubectl` `v1.38.0`, Helm `v4.3.0`
- **Monitoring & Alerting:** Prometheus (`prometheus-31.3.1`), `kube-state-metrics`, cAdvisor, Grafana (`grafana-10.5.15`)

## 3. Folder Structure

```text
.
├── backend/
│   ├── .dockerignore
│   ├── Dockerfile
│   ├── package.json
│   └── src/server.js
├── frontend/
│   ├── .dockerignore
│   ├── Dockerfile
│   ├── index.html
│   ├── nginx.conf
│   ├── package.json
│   ├── src/
│   │   ├── main.jsx
│   │   └── style.css
│   └── vite.config.js
├── k8s/
│   ├── 00-namespace.yaml
│   ├── 01-configmap.yaml
│   ├── 02-secret.yaml
│   ├── 03-database-pvc.yaml
│   ├── 04-database.yaml
│   ├── 05-backend.yaml
│   ├── 06-frontend.yaml
│   ├── 07-ingress.yaml
│   └── 08-hpa.yaml
├── prometheus/
│   └── prometheus.yml
├── grafana/
│   ├── online-bookstore-dashboard.json
│   ├── alert-rule-5xx.json
│   └── provisioning/
│       ├── dashboards/dashboards.yaml
│       └── datasources/datasource.yaml
├── evidence/
│   ├── 01-bookstore-catalogue.png
│   ├── 02-bookstore-demo-order.png
│   ├── 03-k8s-pods-services-pvc.png
│   ├── 04-prometheus-targets-up.png
│   ├── 05-promql-request-rate.png
│   ├── 06-promql-status-codes.png
│   ├── 07-promql-cpu-usage.png
│   ├── 08-grafana-dashboard.png
│   ├── 09-grafana-alert-firing.png
│   ├── 10-grafana-alert-rule-detail.png
│   ├── alert-firing-state.json
│   ├── api-and-metrics-check.txt
│   ├── docker-images.txt
│   ├── k8s-deployment-status.txt
│   └── promql-verification.txt
├── docker-compose.yml
├── .env.example
├── .gitignore
├── ANTIGRAVITY_PROGRESS.md
└── README.md
```

## 4. Q1 — Docker Build, Tag & Registry Push

```bash
# Build backend and multi-stage frontend images
docker build -t falcon122/bookstore-backend:1.0.0 -t falcon122/bookstore-backend:latest ./backend
docker build -t falcon122/bookstore-frontend:1.0.0 -t falcon122/bookstore-frontend:latest ./frontend

# Verify production frontend bundle has no localhost:3000 reference
docker run --rm --entrypoint sh falcon122/bookstore-frontend:1.0.0 -c "grep -R 'localhost:3000' /usr/share/nginx/html || echo 'CLEAN'"

# Push to Docker Hub (authenticated as falcon122)
docker push falcon122/bookstore-backend:1.0.0
docker push falcon122/bookstore-backend:latest
docker push falcon122/bookstore-frontend:1.0.0
docker push falcon122/bookstore-frontend:latest
```

### Published Docker Hub Images

| Component | Image & Tags | Registry Link | Manifest Digest |
|---|---|---|---|
| Backend | `falcon122/bookstore-backend:1.0.0`, `:latest` | https://hub.docker.com/r/falcon122/bookstore-backend | `sha256:6ac9b6d671e6f3aae3adb0c02a4f27ea2e971b8f1a4e0f74181082eafb381685` |
| Frontend | `falcon122/bookstore-frontend:1.0.0`, `:latest` | https://hub.docker.com/r/falcon122/bookstore-frontend | `sha256:3fb812bd40e2c9e1709249aaf67e7413638087aff30364481e822deeac51a6d3` |

## 5. Environment Variables & Safe Secrets Creation

Non-sensitive runtime configuration is stored in `k8s/01-configmap.yaml` (`bookstore-config`):
- `PORT`: `"3000"`
- `DB_HOST`: `"postgres.bookstore.svc.cluster.local"` (Kubernetes Service DNS)
- `DB_PORT`: `"5432"`
- `DB_NAME`: `"bookstore"`

`k8s/02-secret.yaml` provides safe example placeholder keys only (`change-me-in-production`). Never commit real passwords to Git. In any non-demo environment, create or override the Secret directly via `kubectl`:

```bash
kubectl create secret generic bookstore-secret -n bookstore \
  --from-literal=DB_USER=bookstore \
  --from-literal=DB_PASSWORD='<strong-password>' \
  --from-literal=POSTGRES_USER=bookstore \
  --from-literal=POSTGRES_PASSWORD='<strong-password>' \
  --dry-run=client -o yaml | kubectl apply -f -
```

## 6. Kubernetes Deployment Commands

Apply manifests in dependency order on the existing Minikube cluster:

```bash
kubectl apply -f k8s/00-namespace.yaml
kubectl apply -f k8s/01-configmap.yaml
kubectl apply -f k8s/02-secret.yaml
kubectl apply -f k8s/03-database-pvc.yaml
kubectl apply -f k8s/04-database.yaml
kubectl rollout status deployment/postgres -n bookstore --timeout=120s

kubectl apply -f k8s/05-backend.yaml
kubectl rollout status deployment/backend -n bookstore --timeout=120s

kubectl apply -f k8s/06-frontend.yaml
kubectl rollout status deployment/frontend -n bookstore --timeout=120s

# Optional (when Ingress controller / Metrics Server addons are enabled):
# kubectl apply -f k8s/07-ingress.yaml
# kubectl apply -f k8s/08-hpa.yaml
```

## 7. Application, Prometheus & Grafana Access URLs

- **Online Bookstore Frontend (port-forward):** http://localhost:8080
  ```bash
  kubectl port-forward -n bookstore svc/frontend 8080:80
  ```
- **Online Bookstore Frontend (Minikube NodePort `30080`):**
  ```bash
  minikube service frontend -n bookstore --url
  ```
- **Prometheus UI:** http://localhost:9090
  ```bash
  kubectl port-forward -n monitoring svc/prometheus-server 9090:80
  ```
- **Grafana UI:** http://localhost:3000
  ```bash
  kubectl port-forward -n monitoring svc/grafana 3000:80
  ```
- **Grafana Prometheus Data Source URL (in-cluster DNS):** `http://prometheus-server.monitoring.svc.cluster.local`

*(Note: Because `minikube` runs with the Docker driver in WSL2, NodePort `30080` and ClusterIP monitoring services are forwarded locally to `http://localhost:8080`, `http://localhost:9090`, and `http://localhost:3000`.)*

## 8. Q2 — Prometheus Scrape Configuration & PromQL Queries

- The `backend` Service (`k8s/05-backend.yaml`) includes `prometheus.io/scrape: "true"`, `prometheus.io/path: "/metrics"`, and `prometheus.io/port: "3000"` annotations so the existing `prometheus-server` `kubernetes-service-endpoints` job in `monitoring` discovers and scrapes `http://10.244.0.8:3000/metrics` (`UP`).
- Standalone scrape configuration is documented in `prometheus/prometheus.yml` targeting `backend.bookstore.svc.cluster.local:3000`.
- `prometheus-server` ConfigMap `scrape_interval` and `evaluation_interval` were tuned to `15s` for responsive graphing and `2m` alert evaluation.

### Verified PromQL Queries

1. **HTTP request rate:**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   - **Explanation:** Computes the per-second rate of all HTTP requests across all routes and status codes over a 5-minute rolling window, then sums across label dimensions.
   - **Observed output:** `0.7896` req/s (during active verification; see `evidence/promql-verification.txt` and `evidence/05-promql-request-rate.png`).

2. **HTTP requests grouped by status code:**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   - **Explanation:** Aggregates total cumulative requests served since Pod start grouped by HTTP `status_code`.
   - **Observed output:** `200`: `277` (later `559`), `201`: `4` (later `7`), `400`: `1`, `500`: `57` (later `77` during alert demonstration) — see `evidence/06-promql-status-codes.png`.

3. **Container CPU usage in `bookstore` namespace:**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   - **Explanation:** Sums CPU cores consumed (seconds of CPU time per second) by application containers (`postgres`, `backend`, `frontend`) in `bookstore` from cAdvisor (`/metrics/cadvisor`), excluding pause/POD containers.
   - **Observed output:** `0.0267` cores (total namespace) / `~0.010` cores (backend container) — see `evidence/07-promql-cpu-usage.png`.

## 9. Q2 — Grafana Dashboard & Alert Rule

- **Dashboard Name:** `Online Bookstore Monitoring` (`uid: online-bookstore-monitoring`, exported to `grafana/online-bookstore-dashboard.json`, provisioning configs in `grafana/provisioning/`)
- **Data Source:** `prometheus` (`http://prometheus-server.monitoring.svc.cluster.local`)
- **Panels:**
  1. `HTTP Request Rate Over Time` (`sum(rate(http_requests_total[5m]))`, unit `reqps`)
  2. `HTTP Requests Grouped by Status Code` (`sum by (status_code) (http_requests_total)`)
  3. `Backend CPU Usage` (`sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container="backend"}[5m]))` and namespace total, unit `cores`)
  4. `Backend Pod Availability & Readiness` (`sum(kube_pod_status_ready{namespace="bookstore", condition="true", pod=~"backend-.*"})` and `kube_deployment_status_replicas_available{namespace="bookstore", deployment="backend"}`)

- **Alert Rule:** `Online Bookstore High HTTP 5xx Error Rate` (`uid: fg7m3bgrz0sn4d`, exported to `grafana/alert-rule-5xx.json`)
  - **Folder / Group:** `Online Bookstore` / `bookstore-alerts`
  - **Evaluation Interval / Pending Window:** Every `30s`, sustained for `for: 2m`
  - **Query A (5xx %):** `(sum(rate(http_requests_total{status_code=~"5.."}[5m])) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100`
  - **Query B (Traffic rate):** `sum(rate(http_requests_total[5m]))`
  - **Condition C (Math + Zero-Traffic Guard):** `$A > 5 && $B > 0.01` with `noDataState: OK` so idle/zero-traffic periods never trigger false positives.
  - **Controlled Demonstration:** Verified initial `Normal (NoData)` state, then generated controlled invalid-input `POST /api/books` requests (`price: "invalid"`, returning HTTP 500 without altering code or leaving test endpoints). Rule transitioned `Normal` -> `Pending` -> `Firing` (`24.89%` error rate at `0.8175` req/s) after 2 consecutive minutes, then naturally returned to `Normal` (`0%` error rate) once normal traffic resumed.

## 10. Verification Commands & Actual Test Results

```bash
kubectl get all,pvc -n bookstore
curl -s http://localhost:8080/health
curl -s http://localhost:8080/api/books
curl -s -X POST http://localhost:8080/api/orders -H "Content-Type: application/json" -d '{"bookIds":[1]}'
curl -s http://localhost:8080/metrics | grep '^http_requests_total'
```

- **Pods (`bookstore`):** `postgres-6559d78784-v5f5q` (`1/1 Running`, `0` restarts), `backend-668c9544b7-nn7j4` (`1/1 Running`, `0` restarts), `frontend-8c9b97f58-xxfl9` (`1/1 Running`, `0` restarts).
- **PVC (`bookstore`):** `postgres-pvc` `Bound` (`1Gi`, `RWO`, `standard`).
- **Services (`bookstore`):** `postgres` (`ClusterIP 5432`), `backend` (`ClusterIP 3000`), `frontend` (`NodePort 80:30080`).
- **Health:** `{"status":"ok","database":"connected"}`.
- **Catalogue:** Returned seeded PostgreSQL books (`The Kubernetes Book`, `Designing Data-Intensive Applications`).
- **Demo Order:** Returned HTTP `201` `{"message":"Demo order accepted","bookIds":[1],"orderId":"ORD-1797568483017"}`.
- **Evidence Files:** Saved in [`evidence/`](evidence/) (`01`–`10` PNG screenshots + CLI/API verification logs).

## 11. Cleanup & Known Limitations

### Cleanup
```bash
kubectl delete namespace bookstore
```

### Known Limitations
- Minikube `ingress` and `metrics-server` addons are disabled in the local cluster (`registry.k8s.io` connectivity warning on Minikube start); therefore `k8s/07-ingress.yaml` and `k8s/08-hpa.yaml` are provided and validated (`kubectl apply --dry-run=client`) while live exposure uses `NodePort 30080` and `kubectl port-forward`.
- The existing Helm-deployed Grafana pod in `monitoring` uses `emptyDir` storage; dashboard JSON (`grafana/online-bookstore-dashboard.json`), alert rule export (`grafana/alert-rule-5xx.json`), and provisioning manifests (`grafana/provisioning/`) are saved in Git for full reproducibility.

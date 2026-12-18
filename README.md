# Online Bookstore on Kubernetes: ESE Submission (SSED AI316B, Set A)

| | |
|---|---|
| **Name** | Faiqua Naeem |
| **University roll number** | 202401100700068 |
| **Repository (fork)** | https://github.com/FaiquaNaeem/SSED-ESE-Set-A |
| **Cluster** | Minikube (docker driver), single node |
| **Application URL** | http://localhost:8080 (via `kubectl port-forward`) or NodePort `30080` |
| **Prometheus URL** | http://localhost:9090 |
| **Grafana URL** | http://localhost:3000 (user `admin`) |

## Container images (Docker Hub, public)

| Image | Link | Notes |
|---|---|---|
| `faiqua6/bookstore-backend:1.0.0` | https://hub.docker.com/r/faiqua6/bookstore-backend/tags | Node.js/Express API, `node:20-alpine`, production deps only, runs as non-root `node` user |
| `faiqua6/bookstore-frontend:1.0.1` | https://hub.docker.com/r/faiqua6/bookstore-frontend/tags | Multi-stage build: Vite build on `node:20-alpine` → static files served by `nginx:1.27-alpine` |

`faiqua6/bookstore-frontend:1.0.0` also exists but is superseded. It still calls `http://localhost:3000` from the browser (see [Frontend fix](#frontend-fix-image-101)).

## Summary of completed tasks

- **Q1 Part A:** backend Dockerfile (optimized, non-root) and multi-stage frontend Dockerfile, `.dockerignore` files, images built, tagged and pushed to Docker Hub. The backend reads its PostgreSQL connection string from the `DATABASE_URL` environment variable.
- **Q1 Part B:** Namespace, ConfigMap, Secret, PVC, PostgreSQL / backend / frontend Deployments, ClusterIP Services for `db` and `backend`, NodePort Service for `frontend`, Ingress manifest, requests/limits, `/health` liveness and readiness probes, and backend-to-database communication through Service DNS (`db`). Catalogue listing, demo order and DB persistence were all verified.
- **Q2 Part A:** Prometheus (Helm) scrapes the backend `/metrics` endpoint (job `bookstore-backend`, target UP), plus cAdvisor and kube-state-metrics. All three required PromQL queries were run.
- **Q2 Part B:** Grafana (Helm) with a provisioned Prometheus data source and the **Online Bookstore Monitoring** dashboard (4 panels), stored as code and exported as JSON.
- **Q2 Part C:** Grafana alert rule *"Bookstore backend - HTTP 5xx error rate above 5%"* (5xx > 5% for 2 minutes, evaluated every 30s, with a minimum-traffic guard), demonstrated Normal → Pending → Firing → Normal with real HTTP 500 errors.

---

## How to run everything from scratch

All commands are run from the repository root. Requirements: Docker, Minikube, kubectl, Helm 3.

### 1. Start Minikube
```bash
minikube start --driver=docker
kubectl get nodes          # minikube   Ready
```

### 2. Images (pull, or pre-load to avoid Docker Hub rate limits)
Minikube pulls images anonymously and can hit Docker Hub's `429 Too Many Requests` limit. To avoid that, pull the images on the host (logged in with `docker login`) and load them into the Minikube node:
```bash
for img in faiqua6/bookstore-backend:1.0.0 faiqua6/bookstore-frontend:1.0.1 \
           postgres:16-alpine busybox:1.36 grafana/grafana:12.3.1 curlimages/curl:8.9.1; do
  docker pull "$img" && minikube image load "$img"
done
```
(Optional) rebuild the application images yourself:
```bash
docker build -t faiqua6/bookstore-backend:1.0.0  backend
docker build -t faiqua6/bookstore-frontend:1.0.1 frontend
```

### 3. Deploy the application (namespace `bookstore`)
```bash
kubectl apply -f k8s/00-namespace.yaml
kubectl apply -f k8s/01-configmap.yaml
kubectl apply -f k8s/02-secret.yaml
kubectl apply -f k8s/03-database-pvc.yaml
kubectl apply -f k8s/04-database.yaml
kubectl apply -f k8s/05-backend.yaml
kubectl apply -f k8s/06-frontend.yaml

kubectl rollout status deploy/db       -n bookstore
kubectl rollout status deploy/backend  -n bookstore
kubectl rollout status deploy/frontend -n bookstore
```
Optional Ingress (not used in this submission; access is through port-forward or NodePort):
```bash
minikube addons enable ingress
kubectl apply -f k8s/07-ingress.yaml
```

### 4. Install Prometheus (namespace `monitoring`)
```bash
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm repo update
helm upgrade --install prometheus prometheus-community/prometheus \
  --version 31.3.1 -n monitoring --create-namespace -f prometheus/values.yaml --wait
```

### 5. Install Grafana (namespace `monitoring`)
```bash
helm repo add grafana https://grafana.github.io/helm-charts
helm repo update
helm upgrade --install grafana grafana/grafana --version 10.5.15 -n monitoring \
  -f grafana/values.yaml -f grafana/alert-rules.yaml \
  --set-file 'dashboards.default.online-bookstore.json=grafana/dashboard-online-bookstore.json' --wait
```
If `helm install` times out downloading the chart from GitHub (`context deadline exceeded`), download the `.tgz` first (`helm pull <repo>/<chart> --version <v>`, or `curl -L` the URL from the repo index) and install from the local file instead of `<repo>/<chart>`.

### 6. Port-forwards (each in its own terminal, or in the background)
```bash
kubectl port-forward svc/frontend          8080:80 -n bookstore    # application
kubectl port-forward svc/prometheus-server 9090:80 -n monitoring   # Prometheus
kubectl port-forward svc/grafana           3000:80 -n monitoring   # Grafana
```
A port-forward is tied to one pod. After a rollout or pod restart, stop it and start it again.

## URLs and login

| Service | URL | Notes |
|---|---|---|
| Online Bookstore | http://localhost:8080 | Also via NodePort `30080`: `minikube service frontend -n bookstore --url` (with the Docker driver this opens a tunnel on a random local port; keep that terminal open) |
| Prometheus | http://localhost:9090 | *Status → Targets* shows `bookstore-backend` UP |
| Grafana | http://localhost:3000 | User **`admin`**. Dashboard: *Dashboards → Online Bookstore → Online Bookstore Monitoring* |

The Grafana admin password is generated by the Helm chart and stored only in a Kubernetes Secret (it is not in this repository). To read it:
```bash
kubectl get secret grafana -n monitoring -o jsonpath='{.data.admin-password}' | base64 -d; echo
```

---

## Verification

| Command | Expected result |
|---|---|
| `kubectl get pods -n bookstore` | `db` 1/1, `backend` 1/1, 2× `frontend` 1/1, all `Running` |
| `kubectl get svc -n bookstore` | `db` ClusterIP 5432, `backend` ClusterIP 3000, `frontend` NodePort `80:30080` |
| `kubectl get pvc -n bookstore` | `db-data` `Bound`, 1Gi, RWO, storage class `standard` |
| `curl http://localhost:8080/api/books` | JSON array of books, e.g. `[{"id":1,"title":"The Kubernetes Book",...}, ...]` |
| `curl -X POST http://localhost:8080/api/orders -H "Content-Type: application/json" -d '{"bookIds":[1,2]}'` | HTTP 201, `{"message":"Demo order accepted","bookIds":[1,2],"orderId":"ORD-..."}` |
| Persistence: `POST /api/books` a new book, `kubectl delete pod -l app=db -n bookstore`, wait for Ready, `GET /api/books` | The new book is still listed (data lives on the PVC). The backend may restart once while the DB comes back. |
| `kubectl get pods -n monitoring` | `prometheus-server` 2/2, `prometheus-kube-state-metrics` 1/1, `prometheus-prometheus-node-exporter` 1/1, `grafana` 1/1 |
| Prometheus UI *Status → Targets*, or `curl -s localhost:9090/api/v1/query --data-urlencode 'query=up{job="bookstore-backend"}'` | `bookstore-backend` (http://backend.bookstore.svc.cluster.local:3000/metrics) is **UP** (query returns value `1`) |
| `curl -s http://localhost:8080/metrics \| grep http_requests_total` | Counter lines such as `http_requests_total{method="GET",route="/api/books",status_code="200"} 42` |
| Grafana *Alerting → Alert rules* | Rule *Bookstore backend - HTTP 5xx error rate above 5%* in state **Normal** when there is no error traffic |

### PromQL queries (Q2 Part A)

| # | Query | Meaning |
|---|---|---|
| 1 | `sum(rate(http_requests_total[5m]))` | Total HTTP requests per second handled by the backend, averaged over 5 minutes (includes `/health` probes and `/metrics` scrapes, about 0.36 req/s when idle). |
| 2 | `sum by (status_code) (http_requests_total)` | Total number of requests since the backend started, grouped by HTTP status code (200, 201, 400, 500, ...). |
| 3 | `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))` | CPU cores used by all containers in the `bookstore` namespace (from cAdvisor). `container!=""` drops pod-level totals and `container!="POD"` drops the pause container. |

Labels used by the backend instrumentation (`prom-client`): `method`, `route`, `status_code`.

### Grafana dashboard: *Online Bookstore Monitoring*

| Panel | Visualization | Query | Unit |
|---|---|---|---|
| HTTP request rate (req/s) | Time series | `sum(rate(http_requests_total{job="bookstore-backend"}[5m]))` | req/s |
| HTTP requests by status code (req/s) | Time series | `sum by (status_code) (rate(http_requests_total{job="bookstore-backend"}[5m]))` | req/s |
| Backend CPU usage (cores) | Time series | `sum by (container) (rate(container_cpu_usage_seconds_total{namespace="bookstore",container="backend",container!="",container!="POD"}[5m]))` | cores |
| Backend pod readiness | Stat (READY / NOT READY) | `kube_pod_status_ready{namespace="bookstore",condition="true",pod=~"backend-.*"}` | 1 = Ready |

### Grafana alert rule

| Setting | Value |
|---|---|
| Name | Bookstore backend - HTTP 5xx error rate above 5% |
| Evaluation interval | 30s (rule group `bookstore-backend-alerts`, folder *Online Bookstore*) |
| Pending period (`for`) | 2m |
| A: 5xx error % | `(sum(rate(http_requests_total{job="bookstore-backend",route!~"/health\|/metrics",status_code=~"5.."}[2m])) or vector(0)) / clamp_min(sum(rate(http_requests_total{job="bookstore-backend",route!~"/health\|/metrics"}[2m])), 0.001) * 100` |
| B: real traffic | `sum(rate(http_requests_total{job="bookstore-backend",route!~"/health\|/metrics"}[2m]))` |
| Condition C | `$A > 5 && $B > 0.1` |
| No data | treated as OK |

**Avoiding false alerts:** the alert only fires when real user traffic is above 0.1 req/s (condition B), so a single failed request in a quiet period cannot trigger it. Kubernetes probes (`/health`) and Prometheus scrapes (`/metrics`) are excluded from both A and B, because they alone produce about 0.36 req/s when the shop is idle. That would make the traffic guard always true and dilute the error percentage. `clamp_min(..., 0.001)` prevents division by zero and `or vector(0)` returns 0 when no 5xx has ever occurred.

---

## Notes

### Frontend fix (image 1.0.1)
The original `frontend/src/main.jsx` used `${import.meta.env.VITE_API_URL || 'http://localhost:3000'}` as the API base. Vite replaces `import.meta.env.*` **at build time**, so the built JavaScript contained the fixed URL `http://localhost:3000/api/books`. That code runs in the **user's browser**, where `localhost:3000` is the user's own machine, and the backend is a ClusterIP Service that cannot be reached from outside. The page showed *"Could not load books"*, even though `curl http://localhost:8080/api/books` worked.

Fix: both fetch calls now use `${import.meta.env.VITE_API_URL ?? ''}/api/...`. With the variable unset, the URL is relative (`/api/books`), so the browser calls the same origin it loaded the page from (nginx). nginx then proxies `/api/` to `http://backend:3000` inside the cluster (`frontend/nginx.conf`). The image was rebuilt and pushed as `faiqua6/bookstore-frontend:1.0.1`, and `k8s/06-frontend.yaml` was updated to that tag.

### Alert test (controlled 5xx errors)
The alert was demonstrated with real backend errors. About 4 good `GET /api/books` per second were sent together with about 1 per second of:
```bash
curl -X POST http://localhost:8080/api/books -H 'Content-Type: application/json' \
     -d '{"title":"Load test","author":"Test","price":"abc"}'
```
PostgreSQL rejects `'abc'` for the `NUMERIC` price column, so the backend returns a real **HTTP 500** (nothing is inserted). That is roughly 20% errors. Observed: **Pending** after the first evaluation, **Firing** exactly 2 minutes later, and back to **Normal** about 2 minutes after the load stopped (once the errors left the 2-minute rate window).
- A body without `title`/`author` returns **400** (validation), not 500.
- Stopping the database is *not* a valid test: the backend would be unavailable and nginx would answer **502**, which never reaches the backend's `http_requests_total` counter.

### Other notes
- Docker Hub `429 Too Many Requests` inside Minikube was solved with `docker pull` on the host + `minikube image load` (step 2). Tags other than `latest` use `imagePullPolicy: IfNotPresent`, so the loaded copies are used.
- When the database pod is deleted, the backend process exits on the lost connection and Kubernetes restarts it (1–2 restarts) until PostgreSQL is back. No data is lost.
- `k8s/02-secret.yaml` contains a demo database password for this exam environment only. In production the Secret would be created outside Git (e.g. Sealed Secrets or an external secret store).

---

## Files

### `k8s/`
| File | Purpose |
|---|---|
| `00-namespace.yaml` | Namespace `bookstore` that holds all application resources |
| `01-configmap.yaml` | ConfigMap `bookstore-config`: non-sensitive settings `DB_HOST=db`, `DB_PORT=5432`, `POSTGRES_DB=bookstore`, `PORT=3000` |
| `02-secret.yaml` | Secret `bookstore-db-secret`: `POSTGRES_USER` and `POSTGRES_PASSWORD` |
| `03-database-pvc.yaml` | PersistentVolumeClaim `db-data`: 1Gi, ReadWriteOnce, default storage class, for PostgreSQL data |
| `04-database.yaml` | PostgreSQL 16 Deployment (1 replica, `Recreate` strategy, PVC mounted, `PGDATA` subfolder, `pg_isready` probes) and ClusterIP Service `db:5432` |
| `05-backend.yaml` | Backend Deployment: init container waits for `db:5432`, `DATABASE_URL` built from ConfigMap/Secret variables, requests/limits, `/health` liveness and readiness probes; ClusterIP Service `backend:3000` |
| `06-frontend.yaml` | Frontend Deployment (2 replicas, image 1.0.1, requests/limits, probes) and NodePort Service `frontend` (80 → 30080) |
| `07-ingress.yaml` | Ingress (`ingressClassName: nginx`, `/` → `frontend:80`); optional, needs the Minikube ingress addon |
| `08-hpa.yaml` | Empty, not used (no HPA is required by the task) |

### `prometheus/`
| File | Purpose |
|---|---|
| `values.yaml` | Helm values for `prometheus-community/prometheus` 31.3.1: Alertmanager and Pushgateway disabled, kube-state-metrics and node-exporter enabled, default cAdvisor job kept, 15s scrape interval, `bookstore-backend` scrape job |
| `prometheus.yml` | Plain Prometheus scrape configuration for job `bookstore-backend` → `backend.bookstore.svc.cluster.local:3000/metrics` (the same job that `values.yaml` deploys) |

### `grafana/`
| File | Purpose |
|---|---|
| `values.yaml` | Helm values for `grafana/grafana` 10.5.15: image, resources, Prometheus data source (`http://prometheus-server.monitoring.svc.cluster.local`, uid `prometheus`), dashboard provider (folder *Online Bookstore*) |
| `dashboard-online-bookstore.json` | Dashboard *Online Bookstore Monitoring* (4 panels). Provisioned as code and identical to the Grafana JSON export. |
| `alert-rules.yaml` | Provisioned Grafana alert rule (5xx > 5% for 2m, 30s evaluation, minimum-traffic guard) |

### Other files changed
| File | Purpose |
|---|---|
| `backend/Dockerfile`, `backend/.dockerignore` | Backend image: `node:20-alpine`, `npm install --omit=dev`, non-root `node` user, port 3000 |
| `frontend/Dockerfile`, `frontend/.dockerignore` | Frontend image: multi-stage (Vite build → nginx), `nginx.conf` proxies `/api/` and `/metrics` to `backend:3000` |
| `frontend/src/main.jsx` | API calls changed to relative `/api/...` (see [Frontend fix](#frontend-fix-image-101)) |

## Screenshots / evidence
Screenshots are stored in the submission (Moodle / PR): pods, services and PVC; catalogue and demo order; persistence test; Prometheus targets; the three PromQL queries; Grafana dashboard; alert rule in Pending and Firing.

---
---

# Original task: SET A ESE Question Paper (for reference)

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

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

# Q1 Implementation & Deployment Guide

## 1. Architecture

```text
Browser / Client
   │
   ▼  (NodePort 30080 / Ingress :80 / port-forward)
┌─────────────────────────────────────────┐
│ frontend (Nginx + React/Vite SPA)       │
│ Namespace: bookstore | Service:80       │
│  ├─ /       ──► static React bundle     │
│  └─ /api/*  ──► proxy_pass backend:3000 │
└───────────────────┬─────────────────────┘
                    │ ClusterIP (backend:3000)
                    ▼
┌─────────────────────────────────────────┐
│ backend (Node.js 20 + Express API)      │
│ Namespace: bookstore | Service:3000     │
│  ├─ GET  /health                        │
│  ├─ GET  /api/books                     │
│  ├─ POST /api/books                     │
│  └─ POST /api/orders                    │
└───────────────────┬─────────────────────┘
                    │ ClusterIP (postgres:5432)
                    ▼
┌─────────────────────────────────────────┐
│ postgres (PostgreSQL 16 Alpine + PVC)   │
│ Namespace: bookstore | Service:5432     │
│  └─ PVC: postgres-pvc (1Gi)             │
└─────────────────────────────────────────┘
```

- **Frontend (`frontend/`):** Multi-stage Docker build (`node:20-alpine` -> `nginx:1.27-alpine`). `frontend/src/main.jsx` uses same-origin relative API paths (`/api/books`, `/api/orders`) when `VITE_API_URL` is unset, and `frontend/nginx.conf` proxies `/api/` to `http://backend:3000/api/`.
- **Backend (`backend/`):** `node:20-alpine` non-root container running `src/server.js`. Supports `DATABASE_URL` (assembled in Kubernetes from `bookstore-config` ConfigMap and `bookstore-secret` Secret using Service DNS `postgres:5432`) as well as individual DB env vars, retries PostgreSQL connections on startup (`initDbWithRetry`), and verifies DB connectivity on `GET /health`.
- **Database (`k8s/03-database-pvc.yaml`, `k8s/04-database.yaml`):** `postgres:16-alpine` backed by `postgres-pvc` (`1Gi`, `ReadWriteOnce`) with `PGDATA=/var/lib/postgresql/data/pgdata`.

---

## 2. Prerequisites

- **Docker:** `29.10.2` (Buildx `v0.35.2`)
- **kubectl:** configured for the `minikube` context
- **Kubernetes cluster:** **Minikube** `v1.39.0` running Kubernetes `v1.37.0` (`arm64`, `containerd://2.3.4`, `docker` driver with `2` CPUs and `3072` MB RAM)
- **Docker Hub account:** required only when pushing images to a remote registry

---

## 3. Docker Build & Registry Commands

### Build local images
```bash
docker build -t sandeepprataps/bookstore-backend:1.0.0 -t sandeepprataps/bookstore-backend:latest ./backend
docker build -t sandeepprataps/bookstore-frontend:1.0.0 -t sandeepprataps/bookstore-frontend:latest ./frontend
```

### Build and push multi-platform images (`linux/amd64`, `linux/arm64`)
Log in to Docker Hub (`docker login`) and run:
```bash
docker buildx build --platform linux/amd64,linux/arm64 \
  -t sandeepprataps/bookstore-backend:1.0.0 \
  -t sandeepprataps/bookstore-backend:latest \
  --push ./backend

docker buildx build --platform linux/amd64,linux/arm64 \
  -t sandeepprataps/bookstore-frontend:1.0.0 \
  -t sandeepprataps/bookstore-frontend:latest \
  --push ./frontend
```

### Image References
| Component | Image Name & Tag | Registry URL | Local Built Size |
|---|---|---|---|
| Backend | `sandeepprataps/bookstore-backend:1.0.0` | `https://hub.docker.com/r/sandeepprataps/bookstore-backend` | `235MB` |
| Frontend | `sandeepprataps/bookstore-frontend:1.0.0` | `https://hub.docker.com/r/sandeepprataps/bookstore-frontend` | `76.1MB` |

*(Verified pushed to Docker Hub: `sandeepprataps/bookstore-backend:1.0.0` digest `sha256:89646721749fc8a37e94a8b896b0484875843feaea1a79bc6011968597959857`; `sandeepprataps/bookstore-frontend:1.0.0` digest `sha256:258ca44cdc31280da46089040717fd2b9992e6b17d205a49e0b4afaca6507948`.)*

---

## 4. Local Docker Compose Verification (Completed)

Start and test the containerized stack locally:
```bash
docker compose up -d --build
docker compose ps
```

### Actual Verification Results (Docker Compose)
- `GET http://localhost:3000/health` returned `HTTP/1.1 200 OK`:
  ```json
  {"status":"ok"}
  ```
- `GET http://localhost:8080/` returned the built React SPA HTML bundle (`index-*.js`, `index-*.css`, `<div id="root"></div>`).
- `GET http://localhost:8080/api/books` (proxied through Nginx -> Backend -> PostgreSQL) returned:
  ```json
  [{"id":1,"title":"The Kubernetes Book","author":"Nigel Poulton","price":"29.99","created_at":"2026-12-18T04:45:32.718Z"},{"id":2,"title":"Designing Data-Intensive Applications","author":"Martin Kleppmann","price":"45.00","created_at":"2026-12-18T04:45:32.718Z"}]
  ```
- `POST http://localhost:8080/api/orders` (`{"bookIds":[1]}`) returned:
  ```json
  {"message":"Demo order accepted","bookIds":[1],"orderId":"ORD-1797569149299"}
  ```

Clean up local Compose stack before deploying to Kubernetes:
```bash
docker compose down -v
```

---

## 5. Kubernetes Deployment Commands (Minikube)

### Step 1: Start Minikube (2 CPUs, 3072 MB RAM)
```bash
minikube start --driver=docker --cpus=2 --memory=3072
minikube status
kubectl get nodes -o wide
```

### Step 2: Load Local Docker Images into Minikube
Both `sandeepprataps/bookstore-backend:1.0.0` and `sandeepprataps/bookstore-frontend:1.0.0` use `imagePullPolicy: IfNotPresent`, allowing Minikube to use the locally loaded images without pulling from Docker Hub:
```bash
minikube image load sandeepprataps/bookstore-backend:1.0.0
minikube image load sandeepprataps/bookstore-frontend:1.0.0
minikube image ls | grep bookstore
```

### Step 3: Apply Kubernetes Manifests (`bookstore` Namespace)
```bash
kubectl apply -f k8s/
```
*(Or apply individually in order `k8s/00-namespace.yaml` through `k8s/07-ingress.yaml`; `k8s/08-hpa.yaml` is empty and skipped.)*

*(Note: `k8s/02-secret.yaml` uses non-production placeholder credentials `bookstore` / `change-me`. Replace them outside version control for non-demo environments.)*

### Kubernetes Resource Summary (`bookstore` Namespace)

| Resource | Name | Details |
|---|---|---|
| **Namespace** | `bookstore` | Isolates all Online Bookstore workloads (`k8s/00-namespace.yaml`) |
| **ConfigMap** | `bookstore-config` | `PORT="3000"`, `DB_HOST="postgres"`, `DB_PORT="5432"`, `POSTGRES_DB="bookstore"` |
| **Secret** | `bookstore-secret` | `Opaque` secret holding `POSTGRES_USER` and `POSTGRES_PASSWORD` |
| **PVC** | `postgres-pvc` | `1Gi`, `ReadWriteOnce`, StorageClass `standard` (`Bound`) |
| **Deployment** | `postgres` | `postgres:16-alpine`, `PGDATA=/var/lib/postgresql/data/pgdata`, mounted PVC, requests `100m`/`128Mi`, limits `500m`/`512Mi`, readiness & liveness `pg_isready` |
| **Deployment** | `backend` | `sandeepprataps/bookstore-backend:1.0.0`, `DATABASE_URL` via Service DNS `postgres:5432`, requests `100m`/`128Mi`, limits `500m`/`256Mi`, readiness & liveness `HTTP GET /health` on port `3000` |
| **Deployment** | `frontend` | `sandeepprataps/bookstore-frontend:1.0.0`, requests `50m`/`64Mi`, limits `250m`/`128Mi`, readiness & liveness `HTTP GET /` on port `80` |
| **Service** | `postgres` | `ClusterIP` (`5432/TCP`) |
| **Service** | `backend` | `ClusterIP` (`3000/TCP`) |
| **Service** | `frontend` | `NodePort` (`80:30080/TCP`) — **active external access method** |
| **Ingress** | `bookstore-ingress` | **Optional / Not enabled** (`ingressClassName: nginx`, host `bookstore.local`; Minikube `ingress` addon is not enabled, so `ADDRESS` is blank) |

---

## 6. Application Access URLs (Local Minikube Only — Not Public URLs)

**Active access method: `NodePort` (`30080`)** on `service/frontend` (`80:30080/TCP`).
**Optional Ingress (`k8s/07-ingress.yaml`):** Not enabled in the current cluster (`minikube addons enable ingress` was not run; `NodePort` is the active exposure method).

- **Local Minikube service tunnel (macOS Docker driver):**
  ```bash
  minikube service frontend -n bookstore --url
  # Verified output (ephemeral local tunnel port while command stays open):
  # http://127.0.0.1:52869  (HTTP/1.1 200 OK on / and /api/books)
  ```
- **Local `kubectl port-forward`:**
  ```bash
  kubectl port-forward -n bookstore svc/frontend 8080:80
  # Local URL: http://localhost:8080
  ```
- **Direct Minikube NodePort (internal Minikube node network only):**
  `http://192.168.49.2:30080` *(local cluster IP — not a public URL; on macOS Docker driver, use `minikube service frontend -n bookstore --url` or `kubectl port-forward` from a browser).*

---

## 7. Kubernetes Verification Commands & Actual Verified Results

### Verification Commands
```bash
kubectl rollout status deployment/postgres -n bookstore --timeout=120s
kubectl rollout status deployment/backend -n bookstore --timeout=120s
kubectl rollout status deployment/frontend -n bookstore --timeout=120s
kubectl get all,configmap,secret,pvc,ingress -n bookstore
kubectl logs -n bookstore deploy/backend --tail=20
```

Endpoint verification commands:
```bash
# NodePort checks inside Minikube node network (192.168.49.2:30080)
docker exec minikube curl -sS -i http://192.168.49.2:30080/
docker exec minikube curl -sS -i http://192.168.49.2:30080/api/books
docker exec minikube curl -sS -i -X POST http://192.168.49.2:30080/api/orders \
  -H "Content-Type: application/json" \
  -d '{"bookIds":[1]}'

# Backend /health check via port-forward
kubectl port-forward -n bookstore svc/backend 13000:3000 &
curl -sS -i http://127.0.0.1:13000/health
```

### Actual Observed Cluster State
- **`minikube status`:** `host: Running`, `kubelet: Running`, `apiserver: Running`, `kubeconfig: Configured`
- **`kubectl get nodes -o wide`:** `minikube   Ready   control-plane   v1.37.0   192.168.49.2   containerd://2.3.4`
- **`minikube image ls | grep bookstore`:**
  - `docker.io/sandeepprataps/bookstore-frontend:1.0.0`
  - `docker.io/sandeepprataps/bookstore-backend:1.0.0`
- **`kubectl rollout status`:** `postgres`, `backend`, and `frontend` Deployments all successfully rolled out.
- **`kubectl get all,configmap,secret,pvc,ingress -n bookstore`:**
  ```text
  NAME                            READY   STATUS    RESTARTS   AGE
  pod/backend-59bd8875b6-zd4jn    1/1     Running   0          64s
  pod/frontend-697ccfd577-n7z6r   1/1     Running   0          64s
  pod/postgres-776b8bc8b-xlvbc    1/1     Running   0          64s

  NAME               TYPE        CLUSTER-IP       EXTERNAL-IP   PORT(S)        AGE
  service/backend    ClusterIP   10.102.230.115   <none>        3000/TCP       64s
  service/frontend   NodePort    10.101.145.94    <none>        80:30080/TCP   64s
  service/postgres   ClusterIP   10.101.37.180    <none>        5432/TCP       64s

  NAME                       READY   UP-TO-DATE   AVAILABLE   AGE
  deployment.apps/backend    1/1     1            1           64s
  deployment.apps/frontend   1/1     1            1           64s
  deployment.apps/postgres   1/1     1            1           64s

  NAME                         DATA   AGE
  configmap/bookstore-config   4      64s
  configmap/kube-root-ca.crt   1      64s

  NAME                      TYPE     DATA   AGE
  secret/bookstore-secret   Opaque   2      64s

  NAME                                 STATUS   VOLUME                                     CAPACITY   ACCESS MODES   STORAGECLASS   VOLUMEATTRIBUTESCLASS   AGE
  persistentvolumeclaim/postgres-pvc   Bound    pvc-9266127f-2b8a-4ef9-8107-0778e7e4c8f4   1Gi        RWO            standard       <unset>                 64s

  NAME                                          CLASS   HOSTS             ADDRESS   PORTS   AGE
  ingress.networking.k8s.io/bookstore-ingress   nginx   bookstore.local             80      64s
  ```

### Actual Observed Application Test Results (Kubernetes)
- **Frontend (`GET http://192.168.49.2:30080/` via NodePort):** `HTTP/1.1 200 OK` (`Server: nginx/1.27.5`), served `<script type="module" crossorigin src="/assets/index-CLKJdX3G.js">`, `<link rel="stylesheet" crossorigin href="/assets/index-B8Obe3SH.css">`, `<div id="root"></div>`.
- **Book Catalogue (`GET http://192.168.49.2:30080/api/books` via Frontend Nginx -> `backend:3000` -> `postgres:5432`):** `HTTP/1.1 200 OK`:
  ```json
  [{"id":1,"title":"The Kubernetes Book","author":"Nigel Poulton","price":"29.99","created_at":"2026-12-18T05:49:06.797Z"},{"id":2,"title":"Designing Data-Intensive Applications","author":"Martin Kleppmann","price":"45.00","created_at":"2026-12-18T05:49:06.797Z"}]
  ```
- **Demo Order (`POST http://192.168.49.2:30080/api/orders` with `{"bookIds":[1]}`):** `HTTP/1.1 201 Created`:
  ```json
  {"message":"Demo order accepted","bookIds":[1],"orderId":"ORD-1797572974034"}
  ```
- **Backend Health (`GET http://127.0.0.1:13000/health` via `kubectl port-forward -n bookstore svc/backend 13000:3000`):** `HTTP/1.1 200 OK`:
  ```json
  {"status":"ok"}
  ```
- **Backend Logs (`kubectl logs -n bookstore deploy/backend --tail=20`):** Retried PostgreSQL startup connection (`attempt 1/15` through `10/15` while `postgres` initialized), then logged `Bookstore API on 3000` with `0` Pod restarts.

---

## 8. Troubleshooting

1. **Frontend shows `"Could not load books"`:**
   - Verify `backend` Pods are `Running` and `Ready`: `kubectl get pods -n bookstore` and `kubectl logs -n bookstore deploy/backend`.
   - Confirm the backend Service is named `backend` on port `3000` (`kubectl get svc -n bookstore`), matching `proxy_pass http://backend:3000/api/;` in `frontend/nginx.conf`.
2. **Backend Pod in `CrashLoopBackOff` / failing readiness probe:**
   - Check logs: `kubectl logs -n bookstore deploy/backend`.
   - Verify `postgres` Pod is ready and `postgres-pvc` is `Bound` (`kubectl get pvc -n bookstore`).
   - Confirm `DB_HOST` (`postgres`), `POSTGRES_DB`, `POSTGRES_USER`, and `POSTGRES_PASSWORD` match across `01-configmap.yaml` and `02-secret.yaml`.
3. **`ImagePullBackOff` on Minikube:**
   - Either push the images to Docker Hub or run `minikube image load sandeepprataps/bookstore-backend:1.0.0` and `minikube image load sandeepprataps/bookstore-frontend:1.0.0` (`imagePullPolicy: IfNotPresent` is already set).
4. **Slow `kicbase` download during `minikube start`:**
   - Try Docker Desktop's built-in Kubernetes (*Settings -> Kubernetes -> Enable Kubernetes*), or retry `minikube start --driver=docker --base-image=docker.io/kicbase/stable:v0.0.51`.

---

# Q2 Implementation & Monitoring Guide

## 1. Monitoring Architecture (`monitoring` Namespace)

Monitoring resources are deployed in a separate `monitoring` Namespace (`k8s/monitoring/`), leaving Q1 workloads in `bookstore` isolated:
- **Prometheus (`prom/prometheus:v2.54.1`):** Scrapes `backend.bookstore.svc.cluster.local:3000/metrics` (`bookstore-backend`), `kube-state-metrics.monitoring.svc.cluster.local:8080` (`kube-state-metrics`), node cAdvisor (`kubernetes-cadvisor` via `/api/v1/nodes/<node>/proxy/metrics/cadvisor`), and itself (`prometheus`). Exposed via `NodePort` `30090`.
- **kube-state-metrics (`v2.13.0`):** Exposes Kubernetes object readiness/state metrics (`kube_pod_status_ready`) in `monitoring`.
- **Grafana (`grafana/grafana:11.2.2`):** Provisioned declaratively with the Prometheus data source, the **Online Bookstore Monitoring** dashboard (`grafana/online-bookstore-dashboard.json`), and the **High HTTP 5xx Error Rate** Unified Alert rule. Exposed via `NodePort` `30300`.

### Q2 Files
- [prometheus/prometheus.yml](prometheus/prometheus.yml) — Prometheus scrape configuration
- [grafana/online-bookstore-dashboard.json](grafana/online-bookstore-dashboard.json) — Exported Grafana dashboard JSON
- [k8s/monitoring/00-namespace.yaml](k8s/monitoring/00-namespace.yaml) — `monitoring` Namespace
- [k8s/monitoring/01-prometheus-rbac.yaml](k8s/monitoring/01-prometheus-rbac.yaml) — `ServiceAccount`, `ClusterRole`, `ClusterRoleBinding` for cAdvisor & node discovery
- [k8s/monitoring/02-prometheus-config.yaml](k8s/monitoring/02-prometheus-config.yaml) — `prometheus-config` ConfigMap
- [k8s/monitoring/03-prometheus.yaml](k8s/monitoring/03-prometheus.yaml) — Prometheus Deployment & `NodePort` Service (`30090`)
- [k8s/monitoring/04-kube-state-metrics.yaml](k8s/monitoring/04-kube-state-metrics.yaml) — `kube-state-metrics` RBAC, Deployment & `ClusterIP` Service (`8080`)
- [k8s/monitoring/05-grafana-provisioning.yaml](k8s/monitoring/05-grafana-provisioning.yaml) — Grafana datasource, dashboard provider & alert rule provisioning
- [k8s/monitoring/06-grafana-dashboard.yaml](k8s/monitoring/06-grafana-dashboard.yaml) — Dashboard JSON ConfigMap
- [k8s/monitoring/07-grafana.yaml](k8s/monitoring/07-grafana.yaml) — Grafana Secret (`admin` / `change-me` placeholder), Deployment & `NodePort` Service (`30300`)

---

## 2. Reproducing Q2 Deployment & Access

```bash
kubectl apply -f k8s/monitoring/
kubectl rollout status deployment/kube-state-metrics -n monitoring --timeout=240s
kubectl rollout status deployment/prometheus -n monitoring --timeout=240s
kubectl rollout status deployment/grafana -n monitoring --timeout=240s
kubectl get pods,svc -n monitoring -o wide
```

Access UIs from macOS host via Minikube or port-forward (**local Minikube URLs only, not public URLs**):
```bash
# Prometheus UI (internal Minikube NodePort: http://192.168.49.2:30090)
minikube service prometheus -n monitoring --url
# or: kubectl port-forward -n monitoring svc/prometheus 9090:9090  -> http://localhost:9090

# Grafana UI (internal Minikube NodePort: http://192.168.49.2:30300; user: admin, password from k8s/monitoring/07-grafana.yaml Secret)
minikube service grafana -n monitoring --url
# or: kubectl port-forward -n monitoring svc/grafana 3001:3000      -> http://localhost:3001
```

---

## 3. PromQL Queries & Explanations (Observed Results)

1. **HTTP request rate:**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   Calculates the per-second rate of all HTTP requests handled by the backend averaged over a 5-minute window (`0.2283` req/s observed).

2. **HTTP requests grouped by status code:**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   Aggregates total HTTP requests by `status_code` label (`status_code="200": 256`, `status_code="201": 2` before the 5xx alert test).

3. **CPU usage for containers in the `bookstore` namespace:**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   Computes total CPU core usage (cores/sec) across application containers in `bookstore`, excluding cgroup root (`container=""`) and pause (`container!="POD"`) containers (`0.00930` cores observed).

---

## 4. Grafana Dashboard & Alert Rule

- **Dashboard:** `Online Bookstore Monitoring` (`uid: online-bookstore-monitoring`)
  1. **HTTP Request Rate Over Time** (`sum(rate(http_requests_total[5m]))`) — Time series (`reqps`)
  2. **HTTP Requests Grouped by Status Code** (`sum by (status_code) (http_requests_total)`) — Time series
  3. **Backend CPU Usage** (`sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container="backend", container!="POD"}[5m]))`) — Time series
  4. **Backend Pod Readiness** (`kube_pod_status_ready{namespace="bookstore", pod=~"backend-.*", condition="true"}`) — Stat (`1` = Ready)

- **Alert Rule:** `High HTTP 5xx Error Rate` (folder `Online Bookstore`, evaluation interval `30s`, pending period `for: 2m`, `noDataState: OK`)
  ```promql
  (
    (sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0))
    /
    clamp_min(sum(rate(http_requests_total[5m])), 0.001)
  ) * 100 * (sum(rate(http_requests_total[5m])) >= bool 0.01)
  ```
  - **False-alert prevention:** `or vector(0)` prevents `NoData` when zero `5xx` errors exist, and `(sum(rate(http_requests_total[5m])) >= bool 0.01)` forces the expression to `0` when total traffic is below `0.01` req/s.
  - **Threshold:** Fires when error percentage `> 5%` for `2m` consecutive minutes.

---

## 5. Actual Verified Q2 Results

- **Monitoring Pods & Services (`kubectl get pods,svc -n monitoring`):**
  ```text
  NAME                                      READY   STATUS    RESTARTS   AGE
  pod/grafana-647b5d76fb-j76b2              1/1     Running   0          8m11s
  pod/kube-state-metrics-66fc8bc5b5-wx7p4   1/1     Running   0          8m11s
  pod/prometheus-5d8fdb7f99-927lh           1/1     Running   0          8m11s

  NAME                         TYPE        CLUSTER-IP       EXTERNAL-IP   PORT(S)          AGE
  service/grafana              NodePort    10.111.136.56    <none>        3000:30300/TCP   8m11s
  service/kube-state-metrics   ClusterIP   10.101.142.213   <none>        8080/TCP         8m11s
  service/prometheus           NodePort    10.96.9.108      <none>        9090:30090/TCP   8m11s
  ```
- **Prometheus Targets (`/api/v1/targets`):** All 4 targets reported `"health": "up"` with `lastError: ""`:
  - `bookstore-backend` (`http://backend.bookstore.svc.cluster.local:3000/metrics`)
  - `kube-state-metrics` (`http://kube-state-metrics.monitoring.svc.cluster.local:8080/metrics`)
  - `kubernetes-cadvisor` (`https://kubernetes.default.svc:443/api/v1/nodes/minikube/proxy/metrics/cadvisor`)
  - `prometheus` (`http://localhost:9090/metrics`)
- **PromQL & Panel Verification (`/api/v1/query`):**
  - `sum(rate(http_requests_total[5m]))` -> `0.22828593160034047`
  - `sum by (status_code) (http_requests_total)` -> `status_code="200": 256`, `status_code="201": 2`
  - `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))` -> `0.009304084618164453`
  - `kube_pod_status_ready{namespace="bookstore", pod=~"backend-.*", condition="true"}` -> `1`
- **Grafana Verification (`/api/health`, `/api/datasources`, `/api/dashboards/uid/online-bookstore-monitoring`):**
  - Grafana `11.2.2` (`database: ok`), Prometheus datasource (`uid: prometheus`, `http://prometheus.monitoring.svc.cluster.local:9090`), and dashboard `Online Bookstore Monitoring` loaded with all 4 panels.
- **Alert Rule Controlled Test (`High HTTP 5xx Error Rate`):**
  - Baseline: `"state": "inactive"`, `"health": "ok"`.
  - Sent sustained invalid `POST /api/books` payloads (`price: "bad"`, causing PostgreSQL cast errors -> HTTP `500` in Express) across multiple 15s scrape intervals.
  - Expression reached `24.17%` (`> 5%`), transitioning the rule to `"state": "pending"` (`"alerts": [{"state": "Pending"}]`).
  - After `for: 2m` (expression `26.01%`), Grafana transitioned the rule to `"state": "firing"` (`"alerts": [{"state": "Alerting", "activeAt": "2026-12-18T06:06:30Z", "value": "1e+00"}]`).
  - **Current steady-state verification:** With normal traffic resumed (`http_requests_total`: `200=1488`, `201=5`, `500=76`, request rate `0.386 req/s`, CPU `0.02175` cores), the alert rule naturally returned to **`Normal`** (`state: "inactive"`, `health: "ok"`), as captured in `screenshots/05-grafana-alert-state.png`.

---

## 6. Submission Summary & Verification Screenshots

- **Student:** Sandeep Pratap Singh | **Reg. No.:** `202501200300002` | **Program:** B.Tech CSE-AI (Section D)
- **GitHub Fork:** https://github.com/sandeepprataps/SSED-ESE-Set-A
- **Instructor Repository:** https://github.com/atindeRR/SSED-ESE-Set-A
- **Pull Request:** https://github.com/atindeRR/SSED-ESE-Set-A/pull/249 (Status: **Open**)
- **Captured Screenshots (`screenshots/`):**
  1. [screenshots/01-frontend-bookstore.png](screenshots/01-frontend-bookstore.png) — Live Campus Bookstore React UI showing book catalogue
  2. [screenshots/02-prometheus-targets.png](screenshots/02-prometheus-targets.png) — Prometheus Targets (`bookstore-backend`, `kube-state-metrics`, `kubernetes-cadvisor`, `prometheus` all `UP`)
  3. [screenshots/03-prometheus-queries.png](screenshots/03-prometheus-queries.png) — Prometheus Graph executing HTTP request rate, status codes, `bookstore` CPU usage, and pod readiness PromQL queries
  4. [screenshots/04-grafana-dashboard.png](screenshots/04-grafana-dashboard.png) — Grafana **Online Bookstore Monitoring** dashboard with all 4 panels populated
  5. [screenshots/05-grafana-alert-state.png](screenshots/05-grafana-alert-state.png) — Grafana **High HTTP 5xx Error Rate** alert rule in its actual current **`Normal`** (`inactive`, `health: ok`) state
  6. [screenshots/06-kubernetes-pods-pvc.png](screenshots/06-kubernetes-pods-pvc.png) — Terminal output of `kubectl get pods -n bookstore`, `kubectl get pvc -n bookstore`, and `kubectl get pods -n monitoring`

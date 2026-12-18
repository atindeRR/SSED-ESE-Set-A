# Online Bookstore on Kubernetes — Submission (SSED ESE Set A)

| | |
|---|---|
| Student | Gavendra — University Roll No. 2400291520110 |
| GitHub fork | https://github.com/gavendra123-bit/SSED-ESE-Set-A |
| Images | `docker.io/rids08/bookstore-backend:1.0`, `docker.io/rids08/bookstore-frontend:1.0` |
| Cluster used | k3d (k3s v1, Traefik Ingress, local-path StorageClass); also works on Minikube/Kind |

## Application URLs

| What | URL |
|---|---|
| Bookstore (Ingress, k3d `-p 8080:80@loadbalancer`) | http://localhost:8080 |
| Bookstore (NodePort, any cluster) | http://&lt;node-ip&gt;:30080 (k3d: http://localhost:30080) |
| Book catalogue API | http://localhost:30080/api/books |
| Prometheus | http://localhost:30090 (targets: `/targets`) |
| Grafana (admin / admin123) | http://localhost:30030 → Dashboards → Online Bookstore → **Online Bookstore Monitoring** |

Without exposed node ports, use port-forward:
`kubectl -n bookstore port-forward svc/frontend 8080:80`, `kubectl -n monitoring port-forward svc/prometheus 9090`, `kubectl -n monitoring port-forward svc/grafana 3000`.
On Minikube use `minikube service frontend -n bookstore --url` or `minikube ip` + the NodePort.

## Repository layout

```
backend/            Express API + Dockerfile (2-stage, prod deps only, non-root UID 1000)
frontend/           React/Vite + Dockerfile (multi-stage: node build -> nginx:alpine), nginx proxies /api -> backend:3000
k8s/                00 namespace · 01 ConfigMap · 02 Secret · 03 PVC · 04 PostgreSQL · 05 backend · 06 frontend · 07 Ingress · 08 HPA
k8s/monitoring/     Prometheus (+RBAC), kube-state-metrics, Grafana
prometheus/         prometheus.yml (scrape configuration)
grafana/            data source, dashboard provider, dashboard JSON export, alert rule (all provisioned automatically)
scripts/            deploy-monitoring.sh, generate-traffic.sh, gen-dashboard.mjs
docker-compose.yml  local smoke test
```

## Q1 — Containerization and Kubernetes deployment

### Part A — build and push images

```bash
export DOCKERHUB_USER=rids08              # change if your Docker Hub user differs (also update k8s/05, k8s/06)
docker build -t $DOCKERHUB_USER/bookstore-backend:1.0  backend
docker build -t $DOCKERHUB_USER/bookstore-frontend:1.0 frontend
docker login
docker push $DOCKERHUB_USER/bookstore-backend:1.0
docker push $DOCKERHUB_USER/bookstore-frontend:1.0
```

* **Frontend**: multi-stage — `node:20-alpine` runs `vite build`, only `dist/` is copied into `nginx:1.27-alpine` (~74 MB). The app calls `/api/...` on its own origin and nginx proxies to the `backend` Service, so no backend URL is baked into the bundle.
* **Backend**: dependencies installed with `--omit=dev` in a separate stage, runtime runs as non-root UID 1000 with a `HEALTHCHECK` on `/health`.
* **DB connection via environment**: the backend only reads `DATABASE_URL`. In Kubernetes it is assembled from the ConfigMap and Secret:
  `postgresql://$(POSTGRES_USER):$(POSTGRES_PASSWORD)@$(DB_HOST):$(DB_PORT)/$(DB_NAME)` with
  `DB_HOST=postgres.bookstore.svc.cluster.local` (Service DNS).

### Part B — deploy

```bash
# optional: a k3d cluster with the ports used above
k3d cluster create bookstore -p "8080:80@loadbalancer" -p "30080:30080@server:0" -p "30090:30090@server:0" -p "30030:30030@server:0"
# (Minikube: minikube start && minikube addons enable ingress && minikube addons enable metrics-server)

kubectl apply -f k8s/
kubectl -n bookstore rollout status deploy/postgres deploy/backend deploy/frontend
```

| Requirement | Where |
|---|---|
| Namespace `bookstore` | `k8s/00-namespace.yaml` |
| Deployments frontend / backend / PostgreSQL | `k8s/06`, `k8s/05`, `k8s/04` |
| ClusterIP Services `backend`, `postgres` | `k8s/05`, `k8s/04` |
| Frontend exposed via Ingress **and** NodePort 30080 | `k8s/07-ingress.yaml`, `k8s/06-frontend.yaml` |
| ConfigMap (DB host/name/port, app port) | `k8s/01-configmap.yaml` |
| Secret (PostgreSQL user/password) | `k8s/02-secret.yaml` |
| PVC 1Gi RWO for `/var/lib/postgresql/data` | `k8s/03-database-pvc.yaml` |
| Requests/limits (frontend, backend, db) | `resources:` in each Deployment |
| Liveness + readiness on `/health` | `k8s/05-backend.yaml` |
| Service DNS backend → DB | `DB_HOST` in ConfigMap |
| Extra: HPA (2–5 backend replicas at 70 % CPU) | `k8s/08-hpa.yaml` |

### Verification

```bash
kubectl get pods,svc,pvc,ingress -n bookstore
curl http://localhost:8080/api/books                                    # catalogue
curl -X POST -H 'Content-Type: application/json' -d '{"bookIds":[1]}' http://localhost:8080/api/orders
```

Output from the test deployment:

```
NAME                            READY   STATUS    RESTARTS   AGE
pod/backend-7bdddcb9b9-cqjmr    1/1     Running   0          15s
pod/backend-7bdddcb9b9-p25wt    1/1     Running   0          15s
pod/frontend-5f679ffc57-5hgfv   1/1     Running   0          15s
pod/frontend-5f679ffc57-d6hws   1/1     Running   0          15s
pod/postgres-895b75f86-k7pm9    1/1     Running   0          9m12s

NAME               TYPE        CLUSTER-IP     PORT(S)
service/backend    ClusterIP   10.43.76.196   3000/TCP
service/frontend   NodePort    10.43.125.57   80:30080/TCP
service/postgres   ClusterIP   10.43.229.51   5432/TCP

NAME                                 STATUS   CAPACITY   ACCESS MODES   STORAGECLASS
persistentvolumeclaim/postgres-pvc   Bound    1Gi        RWO            local-path

$ curl http://localhost:30080/api/books
[{"id":1,"title":"The Kubernetes Book","author":"Nigel Poulton","price":"29.99",...},
 {"id":2,"title":"Designing Data-Intensive Applications","author":"Martin Kleppmann","price":"45.00",...}]

$ curl -X POST ... /api/orders
{"message":"Demo order accepted","bookIds":[1],"orderId":"ORD-1797567951488"}   [HTTP 201]
```

Persistence check: `kubectl -n bookstore delete pod -l app=postgres` — books added with `POST /api/books` are still listed after the new Pod starts.

## Q2 — Monitoring, dashboarding and alerting

### Deploy the monitoring stack

```bash
./scripts/deploy-monitoring.sh      # creates ConfigMaps from prometheus/ and grafana/, applies k8s/monitoring/
```

This deploys into namespace `monitoring`:
* **Prometheus v3** (NodePort 30090) with RBAC for Kubernetes service discovery.
* **kube-state-metrics** (Pod readiness / Deployment availability).
* **Grafana** (NodePort 30030) with the Prometheus data source, the dashboard and the alert rule **provisioned from files** — nothing has to be clicked together by hand.

### Part A — metrics and Prometheus

* The backend uses `prom-client`: `collectDefaultMetrics()` (process CPU, memory, event loop, GC) and a counter
  `http_requests_total{method, route, status_code}` incremented for every response. Endpoint: `GET /metrics`.
* `prometheus/prometheus.yml` jobs:
  * `bookstore-backend` — `kubernetes_sd_configs` (role `endpointslice`, namespace `bookstore`), keeps Service `backend` port `http`, so **every backend Pod** is scraped and labelled with `namespace`/`pod`.
  * `kubernetes-cadvisor` — kubelet cAdvisor via the API-server proxy → `container_cpu_usage_seconds_total`, `container_memory_working_set_bytes`.
  * `kube-state-metrics`, `prometheus`.
* Target status (Prometheus → Status → Targets):

```
bookstore-backend    up  backend-7bdddcb9b9-p25wt
bookstore-backend    up  backend-7bdddcb9b9-cqjmr
kube-state-metrics   up  http://kube-state-metrics.monitoring.svc.cluster.local:8080/metrics
kubernetes-cadvisor  up  https://kubernetes.default.svc:443/api/v1/nodes/k3d-bookstore-server-0/proxy/metrics/cadvisor
prometheus           up  http://localhost:9090/metrics
```

### PromQL queries and interpretation

| # | Query | Meaning |
|---|---|---|
| 1 | `sum(rate(http_requests_total[5m]))` | Requests per second served by **all** backend Pods, averaged over the last 5 minutes. `rate()` turns the ever-increasing counter into a per-second rate (handling Pod restarts), `sum()` adds the Pods together. Includes Prometheus scrapes and kubelet probes (≈0.3 req/s baseline with 2 Pods). |
| 2 | `sum by (status_code) (http_requests_total)` | Total number of requests since the Pods started, one series per HTTP status code (200, 201, 404, 500 …). Shows the mix of successful vs failed responses; a growing `500` series means server errors. |
| 3 | `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))` | CPU cores used by all containers in the `bookstore` namespace (cAdvisor). `container!=""` removes the Pod-level aggregate series, `container!="POD"` removes the pause container, so nothing is counted twice. 0.05 = 5 % of one core. |

Results during the test run (~2 req/s of traffic, ~25 % of it sent to `/api/simulate-error`):

```
Q1  sum(rate(http_requests_total[5m]))                         => 1.7636 req/s
Q2  sum by (status_code) (http_requests_total)                 => {status_code="200"} 237
                                                                  {status_code="201"} 182
                                                                  {status_code="500"} 47
Q3  sum(rate(container_cpu_usage_seconds_total{...}[5m]))      => 0.0210 cores (2.1 % of one CPU)
    5xx error rate (alert expression)                          => 10.81 %
    backend Pods ready                                         => 2
```

### Part B — Grafana dashboard “Online Bookstore Monitoring”

Export: [`grafana/dashboards/online-bookstore.json`](grafana/dashboards/online-bookstore.json) (generated by `node scripts/gen-dashboard.mjs`, uid `online-bookstore`).

| Panel | Visualization | Query |
|---|---|---|
| HTTP Request Rate (req/s) | Time series | `sum(rate(http_requests_total[5m]))` (+ user traffic excluding `/metrics`, `/health`) |
| HTTP Requests by Status Code (total) | Bar chart | `sum by (status_code) (http_requests_total)` |
| Request Rate by Status Code | Time series | `sum by (status_code) (rate(http_requests_total[5m]))` |
| HTTP 5xx Error Rate (%) | Time series, 5 % threshold line | same expression as the alert |
| Backend CPU Usage (cores) | Time series per Pod | `sum by (pod) (rate(container_cpu_usage_seconds_total{namespace="bookstore", container="backend"}[5m]))` + Query 3 |
| Backend Memory Usage | Time series | `container_memory_working_set_bytes{container="backend"}` |
| Backend Pods Ready | Stat | `sum(kube_pod_status_ready{namespace="bookstore", pod=~"backend-.*", condition="true"})` |
| Backend Deployment Availability | Gauge | `kube_deployment_status_replicas_available / kube_deployment_spec_replicas * 100` |
| Backend Scrape Target Up | Stat (UP/DOWN) | `up{job="bookstore-backend"}` |

### Part C — alert rule

File: [`grafana/provisioning/alerting/bookstore-alerts.yaml`](grafana/provisioning/alerting/bookstore-alerts.yaml)

* **Name**: `Bookstore High 5xx Error Rate` (folder *Online Bookstore*, group `bookstore-availability`)
* **Evaluation interval**: every **1m**; **pending period (`for`)**: **2m** → it fires only after the condition holds on consecutive evaluations for 2 minutes.
* **Condition**: 5xx error rate **> 5 %**:

```promql
(
  (sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0))
  /
  clamp_min(sum(rate(http_requests_total{route!~"/metrics|/health"}[5m])), 0.001)
) * 100
and on()
(sum(rate(http_requests_total{route!~"/metrics|/health"}[5m])) > 0.05)
```

* **Avoiding false alerts**:
  1. *Minimum traffic*: the `and on() (... > 0.05)` clause removes the result unless real traffic is above 0.05 req/s (~15 requests in 5 min). One failed request at 3 a.m. therefore cannot produce a "100 % error rate" alert.
  2. *No data = OK*: when the query returns nothing (idle service), `noDataState: OK`.
  3. Prometheus scrapes and kubelet probes are excluded from the denominator, so they neither dilute the error ratio nor count as traffic. `clamp_min(..., 0.001)` prevents division by zero.
* **Controlled test**: the backend has `GET /api/simulate-error` (returns HTTP 500; disable with `ENABLE_ERROR_SIMULATION=false` in the ConfigMap).

```bash
./scripts/generate-traffic.sh http://localhost:30080 300 25   # ~25 % of requests -> 500
# Grafana -> Alerting -> Alert rules: Normal -> Pending (after 1st breach) -> Firing (after 2 min)
./scripts/generate-traffic.sh http://localhost:30080 300 0    # healthy traffic -> back to Normal
```

Observed during the test (Grafana API `/api/prometheus/grafana/api/v1/rules`):

```
04:26:20Z  Normal (NoData)  - not enough traffic yet, no alert
04:27:20Z  Pending          - "Bookstore backend 5xx error rate is 10.7% (threshold 5%)"
04:29:20Z  Firing           - "Bookstore backend 5xx error rate is 9.9% (threshold 5%)"   (2 evaluations / 2 min later)
```

### Part D — evidence checklist

Screenshots go in [`docs/screenshots/`](docs/screenshots/):
1. `kubectl get pods,svc,pvc -n bookstore` output
2. Bookstore UI listing books + "Demo order accepted" message
3. `/metrics` output
4. Prometheus **Status → Targets** (all UP)
5. The three PromQL queries in Prometheus **Graph**
6. Grafana dashboard with all panels showing data
7. Grafana **Alerting → Alert rules** showing the rule Pending/Firing

## Local smoke test (no Kubernetes)

```bash
cp .env.example .env && docker compose up --build   # http://localhost:8081
```

---

# Original question paper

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

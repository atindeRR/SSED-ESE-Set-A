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

# Implementation and Submission Notes

## Repository and submission links

- Working repository: [https://github.com/Sudhanshukumar0007/SSED-ESE-Set-A](https://github.com/Sudhanshukumar0007/SSED-ESE-Set-A) (configured `origin` remote).
- Fork changes are pushed to `main`. Pull Request to the instructor repository: https://github.com/atindeRR/SSED-ESE-Set-A/pull/256 (Sudhanshu Kumar, roll number 202401100300253, section AI-D).
- Report: [SSED-ESE-Set-A-Report-Sudhanshu-Kumar.pdf](SSED-ESE-Set-A-Report-Sudhanshu-Kumar.pdf).
- Machine-readable verification results: [artifacts/test-results.json](artifacts/test-results.json).
- Live Kubernetes application screenshot: [artifacts/evidence/bookstore-kubernetes.png](artifacts/evidence/bookstore-kubernetes.png).
- Grafana dashboard screenshot: [artifacts/evidence/grafana-dashboard.png](artifacts/evidence/grafana-dashboard.png).
- Grafana firing alert screenshot: [artifacts/evidence/grafana-alerting.png](artifacts/evidence/grafana-alerting.png).
- Prometheus target screenshot: [artifacts/evidence/prometheus-target.png](artifacts/evidence/prometheus-target.png).
- Prometheus query screenshot: [artifacts/evidence/prometheus-query.png](artifacts/evidence/prometheus-query.png).
- Docker Hub evidence screenshot: [artifacts/evidence/dockerhub_repo.png](artifacts/evidence/dockerhub_repo.png) (provided by the submitter and retained unchanged).
- Local Compose application screenshot: [artifacts/evidence/bookstore-browser.png](artifacts/evidence/bookstore-browser.png).
- Runtime result snapshots and terminal transcript: [`artifacts/evidence/`](artifacts/evidence/).
- Rendered terminal transcript image: [verification-transcript.png](artifacts/evidence/verification-transcript.png) (saved command output rendered as an image, not a live terminal screenshot).
- Kubernetes manifests: [`k8s/`](k8s/).
- Prometheus scrape configuration: [prometheus/prometheus.yml](prometheus/prometheus.yml).
- Grafana dashboard export: [monitoring/grafana-dashboard.json](monitoring/grafana-dashboard.json).
- Grafana alert provisioning: [monitoring/grafana-alert.yaml](monitoring/grafana-alert.yaml).
- Local monitoring stack: [docker-compose.monitoring.yml](docker-compose.monitoring.yml).

## Completed work and current status

The React frontend is served by Nginx and proxies `/api`, `/health`, and `/metrics` to the backend. The frontend and backend have optimized container builds. Docker Compose provisions PostgreSQL with a persistent named volume. Kubernetes manifests define namespace, configuration, Secret references, PVC, PostgreSQL/backend/frontend Deployments and Services, probes, resource requests/limits, NodePort, optional Ingress, and backend HPA. The backend already instruments HTTP requests and process metrics through `prom-client`.

| Check | Status | Evidence / notes |
|---|---|---|
| Backend and frontend image builds | **PASS** | Built locally as `ssed-ese-set-a-backend:latest` and `ssed-ese-set-a-frontend:latest` using Docker Desktop Linux engine. |
| Docker Hub image push | **PASS** | [Backend image](https://hub.docker.com/r/shadowbyte007/bookstore-backend) tag `1.0.0`, digest `sha256:8203ed7fae8bbe0a209c9ec71f8f4e9e7f173684884a37a3630f91f6cffaa90e`; [frontend image](https://hub.docker.com/r/shadowbyte007/bookstore-frontend) tag `1.0.0`, digest `sha256:8f391d8db616bfe935d03c6959a57cc52b1ca11d25cd4bc73a5d878f10a14bd2`. |
| Compose PostgreSQL/backend/frontend | **PASS** | All three containers reported healthy; PostgreSQL data is stored in a named volume. |
| Health endpoint | **PASS** | `http://127.0.0.1:8080/health` returned `{"status":"ok"}`. |
| Book catalogue | **PASS** | `/api/books` returned the two seeded books. |
| Demo order | **PASS** | POST `/api/orders` accepted book ID 1 and returned an order ID. |
| Backend metrics | **PASS** | `/metrics` returned Prometheus metrics including `http_requests_total`. |
| Browser application view | **PASS** | Live browser capture shows the loaded catalogue and demo-order buttons. |
| Kubernetes deployment / PVC / Services | **PASS** | Kind cluster `kind-bookstore`, Kubernetes v1.36.1; frontend/backend 2/2 ready, PostgreSQL 1/1 ready, PVC Bound. |
| Kubernetes catalogue, order, health and metrics | **PASS** | Verified through `kubectl port-forward` to the bookstore frontend service; health returned OK, seeded catalogue loaded, demo order returned an order ID, and `/metrics` exposed `http_requests_total`. |
| Prometheus target and PromQL output | **PASS** | Prometheus runs in the `monitoring` namespace and scrapes `backend.bookstore.svc.cluster.local:3000` and kubelet cAdvisor. The request-rate, status-code and container CPU queries returned data. |
| Grafana dashboard and alert rule | **PASS** | Dashboard and alert provisioned from `monitoring/`; alert rule `Bookstore HTTP 5xx rate above 5 percent` became active after controlled HTTP 500 responses. |
| Fork push | **PASS** | Changes pushed to `main` at commit `ad620ee`. |
| Pull Request to instructor repository | **DONE** | https://github.com/atindeRR/SSED-ESE-Set-A/pull/256 |

## Reproduce the verified local deployment

1. Install Docker Desktop and start its WSL 2 Linux engine.
2. Copy `.env.example` to `.env` and set a unique local `POSTGRES_PASSWORD`; add `GRAFANA_ADMIN_PASSWORD` when starting the monitoring Compose file. `.env` is ignored by Git.
3. Start the app from the repository root with `docker compose up --build -d`.
4. Open the frontend at [http://localhost:8080](http://localhost:8080). The local API is same-origin through Nginx; direct checks are `http://localhost:8080/health`, `/api/books`, and `/metrics`.
5. Submit a demo order with `curl -X POST http://localhost:8080/api/orders -H "Content-Type: application/json" -d '{"bookIds":[1]}'`.
6. Inspect status with `docker compose ps`; stop the stack with `docker compose down`. The named PostgreSQL volume remains unless explicitly removed.

## Kubernetes and monitoring setup notes

Prometheus and Grafana run inside the cluster in the `monitoring` namespace. Apply them with `kubectl apply -f monitoring/10-prometheus.yaml` and `kubectl apply -f monitoring/11-grafana.yaml`. The Prometheus configuration is in [prometheus/prometheus.yml](prometheus/prometheus.yml); it scrapes the backend Service and the kubelet cAdvisor endpoint. To open them locally run `kubectl port-forward -n monitoring service/prometheus 19090:9090` (http://localhost:19090) and `kubectl port-forward -n monitoring service/grafana 3001:3000` (http://localhost:3001). The dashboard (`monitoring/grafana-dashboard.json`) and the alert rule (`monitoring/grafana-alert.yaml`) are provisioned automatically. The alert fires when the 5xx percentage is above 5 for 2 minutes and traffic is above 0.1 requests/second; no-data is treated as OK.
## Assumptions and caveats

- A NodePort and optional Ingress are both defined; NodePort works without an Ingress controller, while the Ingress host `bookstore.local` requires DNS/hosts mapping and an NGINX controller.
- `k8s/02-secret.yaml` is a credential-free template. Create the actual Secret locally as described above; never commit real credentials.
- The Kind cluster and kubeconfig are local lab resources; `artifacts/kubeconfig` and downloaded helper binaries are ignored by Git.

- HPA CPU utilization requires metrics-server; the HPA resource is defined, but this Kind setup did not provide a metrics API.
- The GitHub fork push is complete and the Pull Request has been raised (#256).

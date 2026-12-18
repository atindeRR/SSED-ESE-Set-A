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

## Set A implementation

Abhishek Tripathi · University roll number `202401100300010` · CSE AI, Section A

The React frontend is built with Vite and served by Nginx. Browser requests to `/api/` pass through Nginx to the `backend` ClusterIP Service. The API uses PostgreSQL through the `postgres` ClusterIP Service and initializes the catalogue after it can authenticate. PostgreSQL mounts `postgres-data` and uses a single, recreate-on-update Deployment. The demo order endpoint returns an order ID and the submitted book IDs.

| Resource | URL |
|---|---|
| GitHub fork | [AbhishekTripathi2005/SSED-ESE-Set-A](https://github.com/AbhishekTripathi2005/SSED-ESE-Set-A) |
| Examination pull request | [atindeRR/SSED-ESE-Set-A #3](https://github.com/atindeRR/SSED-ESE-Set-A/pull/3) |
| Frontend image | [abhishektri2005/bookstore-frontend:v1.0](https://hub.docker.com/r/abhishektri2005/bookstore-frontend/tags) |
| Backend image | [abhishektri2005/bookstore-backend:v1.0](https://hub.docker.com/r/abhishektri2005/bookstore-backend/tags) |
| Application | [http://127.0.0.1:8080](http://127.0.0.1:8080/) |
| Prometheus targets | [http://127.0.0.1:9090/targets](http://127.0.0.1:9090/targets) |
| Grafana dashboard | [Online Bookstore Monitoring](http://127.0.0.1:3001/d/bookstore-monitoring/online-bookstore-monitoring) |

The loopback URLs work on the machine running the cluster while the port-forwards are active. The verified frontend NodePort from WSL was [http://192.168.49.2:31213](http://192.168.49.2:31213/). After redeploying, get the node IP with `minikube -p minikube ip` and the assigned port with `kubectl -n bookstore get service frontend`. The deploy script uses the `minikube` context by default. Set `KUBE_CONTEXT` explicitly to deploy elsewhere.

### Build and run with Docker Compose

Run the commands in WSL from the repository root. For a fresh Compose deployment, generate a local hex password and keep `.env` for subsequent starts of the same PostgreSQL volume.

```bash
if [ ! -e .env ]; then
  (umask 077; printf 'POSTGRES_PASSWORD=%s\n' "$(openssl rand -hex 24)" > .env)
fi
docker compose -p ssed-set-a up -d --build --wait
curl --fail http://127.0.0.1:8081/api/books
```

Compose exposes only Nginx on `127.0.0.1:8081`. The Dockerfiles install dependencies from the committed npm lockfiles. To build the two tagged images directly, run `docker build -t abhishektri2005/bookstore-frontend:v1.0 frontend` and `docker build -t abhishektri2005/bookstore-backend:v1.0 backend`.

### Deploy and verify on Minikube

```bash
minikube start -p minikube
bash scripts/deploy.sh all
bash scripts/port-forward.sh
```

Keep the port-forward terminal open. In a second WSL terminal, run the following commands. Allow at least two Prometheus scrapes before verification.

```bash
bash scripts/generate-traffic.sh 40 1
bash scripts/verify.sh
```

`deploy.sh` renders the database Secret template with a generated password on first deployment and reuses the existing Secret on later runs. Keep the Secret and PVC together across redeployments. The `bookstore-config` ConfigMap provides the database hostname, database name and both application and database ports. The backend builds `DATABASE_URL` from the Secret and ConfigMap. For an existing Nginx Ingress controller, run `ENABLE_INGRESS=1 bash scripts/deploy.sh app` and resolve `bookstore.local` to that controller's address.

### Monitoring and PromQL

Prometheus scrapes the API in `bookstore` and discovers kubelet cAdvisor endpoints for container CPU. It verifies the serving certificate with Minikube's dedicated kubelet CA and authenticates using its service account, which has `get` on `nodes/metrics` and can list and watch nodes. On another Kubernetes context, set `KUBELET_CA_FILE` to the kubelet serving CA bundle. That cluster's node addresses must match its kubelet certificates and its kubelets must support token authentication and webhook authorization. kube-state-metrics lists and watches Pods in `bookstore` for the dashboard readiness panel. Grafana and Prometheus use local forwards to their ClusterIP Services. Restart their Deployments after changing startup configuration in the provisioning files. Prometheus history and the Grafana local runtime database are ephemeral across Pod replacement.

| Query | Interpretation |
|---|---|
| `sum(rate(http_requests_total[5m]))` | Backend HTTP requests per second over the last five minutes, including probes and scrapes. |
| `sum by (status_code) (http_requests_total)` | Current cumulative HTTP responses grouped by status code. A backend process restart resets its counters. |
| `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))` | Total CPU use in cores for the application containers. A value of `0.025` equals 25 millicores. |

The [dashboard JSON](grafana/bookstore-dashboard.json) is provisioned on startup. To import it manually in another Grafana, first configure a Prometheus data source with the UID `bookstore-prometheus`, then import the JSON. The CPU panel selects the backend container. The readiness panel counts Kubernetes Pods labeled `app=backend` whose Ready condition is true.

The [Grafana-managed alert](grafana/alerts.yaml) calculates the share of real application responses with `status_code` in `5xx` over five minutes. It excludes `/health` and `/metrics` and requires at least `0.05` requests per second before the 5% threshold can trigger. Grafana evaluates it every 30 seconds and fires after two continuous minutes above threshold. To reproduce the controlled test on the local exam cluster, keep the Grafana forward open and run `bash scripts/demo-alert.sh`. The script enables the test route in the backend temporarily, calls it from loopback inside the Pod, records the rule's state, and removes the test setting on exit. Expect two backend rollouts during the demo.

See the [submission report](SUBMISSION.md) and [live verification evidence](evidence/) for the recorded results.

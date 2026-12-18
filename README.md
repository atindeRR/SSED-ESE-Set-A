# Online Bookstore | Deployment and monitoring

[Verified GitHub fork](https://github.com/abhiishek892/SSED-ESE-Set-A) | [Final verification](FINAL-VERIFICATION.txt) | [Submission checklist](SUBMISSION-CHECKLIST.md) | [Original assignment](#original-assignment)

Students browse a React catalogue and place demo orders. Nginx serves the Vite build and proxies API calls to Express. PostgreSQL stores the books. A demo order returns an HTTP 201 acknowledgement and an order ID without persisting an order.

```text
Browser -> frontend (Nginx, NodePort 30081) -> backend:3000 -> postgres:5432 -> 1 GiB PVC
Grafana -> Prometheus -> backend.bookstore.svc.cluster.local:3000/metrics
                      -> Minikube kubelet /metrics/cadvisor
```

The application runs in `bookstore`. Dedicated Prometheus and Grafana instances use `bookstore-monitoring` with separate 2 GiB and 1 GiB volumes. Their configuration does not depend on TaskFlow.

## Local URLs

These loopback links work on the deployment machine while the cluster and forwards are running. Remote graders can reproduce them locally or use the linked evidence.

| Service | Links |
|---|---|
| Bookstore | [App](http://127.0.0.1:18081/) / [Catalogue](http://127.0.0.1:18081/api/books) / [Backend metrics via Nginx](http://127.0.0.1:18081/metrics) |
| Prometheus | [Query](http://127.0.0.1:19090/query) / [Targets](http://127.0.0.1:19090/targets) / [Active config](http://127.0.0.1:19090/config) |
| Grafana | [Online Bookstore Monitoring](http://127.0.0.1:13000/d/bookstore/online-bookstore-monitoring) / [Data source check](http://127.0.0.1:13000/api/datasources/uid/bookstore-prom/health) / [Alert rule](http://127.0.0.1:13000/alerting/grafana/bookstore-high-5xx/view) |

## Prerequisites

Use Docker Desktop with Linux containers and an accessible local Registry v2 on port 5000. The verified setup uses Ubuntu WSL 2 with Docker, a running single-node Minikube cluster (Docker driver, containerd runtime), kubectl, Bash, Python 3, OpenSSL and curl. Kubernetes needs DNS, dynamic storage, access to kubelet metrics and permission to create the included RBAC resources. Use the project root in each terminal. Windows PowerShell handles application builds. Run cluster commands in Ubuntu WSL.

## Q1 A | Container images

| Image | Build | Local registry |
|---|---|---|
| `localhost:5000/bookstore-frontend:1.0.0` | [Node 22 build and Nginx runtime](frontend/Dockerfile) | [Tags](http://127.0.0.1:5000/v2/bookstore-frontend/tags/list) |
| `localhost:5000/bookstore-backend:1.0.0` | [Node 22 Alpine, production dependencies and non-root user](backend/Dockerfile) | [Tags](http://127.0.0.1:5000/v2/bookstore-backend/tags/list) |

For a fresh registry use PowerShell. Skip the build and push if the tagged images already exist. Rebuilding can change digests. The original Docker push timed out on IPv6. The uploads used the IPv4 Registry v2 API and were verified by matching the manifest digests to Docker's image IDs.

```powershell
docker build -t localhost:5000/bookstore-frontend:1.0.0 frontend
docker build -t localhost:5000/bookstore-backend:1.0.0 backend
docker push localhost:5000/bookstore-frontend:1.0.0
docker push localhost:5000/bookstore-backend:1.0.0
curl.exe -fsS http://127.0.0.1:5000/v2/_catalog
docker save -o "$env:TEMP/bookstore-q1a.tar" localhost:5000/bookstore-frontend:1.0.0 localhost:5000/bookstore-backend:1.0.0
```

### Optional Docker Compose setup

[Compose](docker-compose.yml) runs a separate local stack with a named database volume. Copy `.env.example` to `.env` if no local file exists. Supply a URL-safe database username and a long random hexadecimal password. Keep these values private and reuse them for the same volume. Run `docker compose config --quiet` and then `docker compose up -d --build`. Open http://127.0.0.1:18082/ after the services are healthy. Set BOOKSTORE_WEB_PORT to change the host port. The verification logs below cover the Kubernetes deployment.

## Q1 B | Kubernetes

Use the WSL path to the archive saved above. Adjust the Windows username as needed. The node cannot assume its own localhost reaches the host registry.

```bash
kubectl config current-context
kubectl get nodes
kubectl get sc
minikube image load /mnt/c/Users/Lenovo/AppData/Local/Temp/bookstore-q1a.tar
minikube image pull postgres:16-alpine
bash k8s/deploy.sh
kubectl -n bookstore get deploy,pods,svc,pvc
```

[The deployment script](k8s/deploy.sh) applies the [namespace](k8s/00-namespace.yaml) and [ConfigMap](k8s/01-configmap.yaml), renders the [Secret template](k8s/02-secret.yaml) in memory on first deployment and preserves existing credentials. Use the script instead of applying the raw template. Keep the Secret paired with the [PVC](k8s/03-database-pvc.yaml). [PostgreSQL](k8s/04-database.yaml) mounts the claim and uses a Recreate strategy. The [backend](k8s/05-backend.yaml) builds DATABASE_URL from environment values and connects through postgres.bookstore.svc.cluster.local. Both probes use /health on port 3000. The [frontend](k8s/06-frontend.yaml) resolves backend within the namespace. Both workloads specify CPU and memory requests and limits. NodePort supplies exposure. The starter Ingress and HPA placeholders are unused.

## Q2 A and B | Monitoring setup

On a fresh installation, run the following once. Skip deployment on the running system. Grafana deployment restarts only the dedicated Bookstore Grafana. The [Prometheus deployment](prometheus/deploy.sh) expects the Minikube node at 192.168.49.2. If the IP differs, update the script check and [scrape target](prometheus/prometheus.yml) together. The script loads the public serving CA from the Minikube kubelet certificate chain. See [Prometheus setup](prometheus/README.md) and [Grafana setup](grafana/README.md).

```bash
minikube ip
minikube image pull prom/prometheus:v3.5.0
minikube image pull grafana/grafana:12.3.1
bash prometheus/deploy.sh
bash grafana/deploy.sh
kubectl -n bookstore-monitoring get deploy,pods,svc,pvc
```

### Browser access

Start only missing forwards. Leave each command in its own WSL terminal. Grafana permits anonymous Viewer access inside this local lab. Keep the forwards on loopback.

```bash
kubectl -n bookstore port-forward --address 127.0.0.1 svc/frontend 18081:80
kubectl -n bookstore-monitoring port-forward --address 127.0.0.1 svc/prometheus 19090:9090
kubectl -n bookstore-monitoring port-forward --address 127.0.0.1 svc/grafana 13000:3000
```

### Prometheus queries

The backend already exposes prom-client counters and process metrics. Prometheus scrapes every 10 seconds with a five-second timeout. A second HTTPS job uses scoped nodes/metrics access to collect cAdvisor CPU series for bookstore. Check both targets are UP and allow five minutes for a full window.

**Request rate** averages backend requests per second over five minutes, including health probes and scrapes.

```promql
sum(rate(http_requests_total[5m]))
```

**HTTP response counts** group cumulative requests by status code since the backend process started. Historical 500s remain after recovery.

```promql
sum by (status_code) (http_requests_total)
```

**Container CPU** sums mean CPU cores consumed by Bookstore containers over five minutes. Empty and infrastructure POD labels are excluded.

```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore",container!="",container!="POD"}[5m]))
```

### Online Bookstore Monitoring

The [data source](grafana/datasource.yaml) connects to http://prometheus.bookstore-monitoring.svc.cluster.local:9090 inside Kubernetes. The [dashboard JSON](grafana/dashboard.json) is provisioned with UID bookstore. Its four panels show request rate over time in requests/s, cumulative status-code bar gauges, backend CPU in cores using the CPU query filtered to container="backend", and an UP/DOWN stat using `up{job="bookstore-backend"}`. kube-state-metrics was unavailable. A successful Service scrape cannot establish individual replica readiness or database health.

## Q2 C | Grafana-managed alert

[Bookstore High HTTP 5xx Error Rate](grafana/alerts/group.json) checks every 30 seconds. Query A calculates the percentage below. Query B is the request rate above. The condition `($A > 5) && ($B >= 0.5)` must hold continuously for two minutes. Background traffic measured about 0.4 requests/s. The minimum suppresses low-volume alerts. An absent 5xx series falls back to zero. No external notification is required.

```promql
((sum(rate(http_requests_total{status_code=~"5.."}[5m])) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100) or vector(0)
```

After Grafana is reachable on port 13000, provision the group once with `python3 grafana/alerts/apply.py`. The script reads its local admin Secret in memory. To inspect the current state use `python3 grafana/alerts/status.py`.

For an optional controlled lab test follow the [test procedure](grafana/alerts/README.md). Run `python3 -B grafana/alerts/test.py` once. The generator pairs valid reads with invalid prices that PostgreSQL rejects. Capture Normal, Pending and Firing from the rule header. After capture, run `touch grafana/alerts/STOP` in another terminal. Confirm the catalogue is unchanged and allow five minutes plus an evaluation interval for recovery. The test has a 15-minute cutoff. No error generation is needed for routine verification.

## Q2 D | Verification and evidence

Run these checks from Ubuntu WSL. The Kubernetes check places a demo order. The monitoring scripts query live values, which vary by time.

```bash
bash k8s/verify.sh
python3 prometheus/verify.py
python3 grafana/verify.py
python3 grafana/alerts/status.py
cat FINAL-VERIFICATION.txt
```

Expect three ready application pods, a Bound database claim, two catalogue entries in the starter data and HTTP 201 for an order. Confirm both scrape targets, nonempty query results, four populated panels and a healthy rule. The [final report](FINAL-VERIFICATION.txt) separates current checks from recorded incident evidence. Registry verification compares the stored image digests with the local builds.

### Practical report and verification logs

Screenshots are submitted separately in the practical report. All 43 captures remain outside GitHub. The repository includes the corresponding text evidence.

| Section | Practical report screenshots | Repository evidence |
|---|---:|---|
| Q1 A | 8 | [Docker builds and registry](Q1-Part-A-verification.txt) |
| Q1 B | 12 | [Deployment and catalogue](Q1-Part-B-verification.txt) |
| Q2 A | 7 | [Targets and queries](Q2-Part-A-verification.txt) |
| Q2 B | 8 | [Dashboard checks](Q2-Part-B-verification.txt) |
| Q2 C | 8 | [Alert and recovery](Q2-Part-C-verification.txt) |

---

# Original assignment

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

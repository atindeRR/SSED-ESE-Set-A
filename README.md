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

# Set A deployment record

The [submission fork](https://github.com/AqdamSuleman/SSED-ESE-Set-A) uses the supplied application. Run these commands from the repository root in Ubuntu with Docker, Minikube, kubectl, Python 3, OpenSSL and curl. The URLs are local to a running lab.

## Q1 deployment

Both images use tag `set-a-v1`. The [frontend](https://hub.docker.com/r/aqdamsuleman/bookstore-frontend) serves the Vite build from Nginx and proxies same-origin API requests to `backend:3000`. The [backend](https://hub.docker.com/r/aqdamsuleman/bookstore-backend) runs as the Node user with production dependencies. See the [frontend digest](evidence/push-frontend.log) and [backend digest](evidence/push-backend.log). To republish with Docker Hub write access, use `bash scripts/images.sh aqdamsuleman set-a-v1`. Use a new tag for changed images and update the manifests.

```bash
minikube start -p minikube
kubectl config use-context minikube
bash scripts/deploy.sh
kubectl -n bookstore get pods,svc,pvc
kubectl -n bookstore exec deploy/frontend -- wget -qO- "http://$(minikube ip):31080/api/books"
```

Use the script to render the Secret template once. Keep the generated Secret with the PVC. Kubernetes expands the connection string from the Secret and ConfigMap using the Service name `postgres`. The [rollout](evidence/rollout.log) shows all three application pods Ready and the 1 GiB claim Bound. NodePort [returned both books](evidence/nodeport.json) inside Minikube at http://192.168.49.2:31080/api/books. Direct access from WSL timed out. Use [the frontend](http://127.0.0.1:18080) with `kubectl -n bookstore port-forward svc/frontend 18080:80` or the combined forwards below.

If anonymous pulls return HTTP 429, use authenticated Docker and preload the tagged images before deploying. Local builds already have the application images.

```bash
for image in postgres:16-alpine aqdamsuleman/bookstore-backend:set-a-v1 aqdamsuleman/bookstore-frontend:set-a-v1 prom/prometheus:v2.55.1 grafana/grafana:11.6.5; do
  docker pull "$image" && minikube image load "$image"
done
```

Chromium rendered [two books](evidence/catalogue.png). Clicking **Place demo order** for the first returned [HTTP 201 and a generated order ID](evidence/forward-order.log). The starter order endpoint acknowledges demo orders without storing them.

## Q2 monitoring

```bash
bash scripts/prometheus.sh
bash scripts/grafana.sh
bash scripts/forward.sh
```

Keep the forwards running. In another terminal, use `python3 scripts/queries.py` after at least two scrapes. Open [targets](http://127.0.0.1:19090/targets), [PromQL](http://127.0.0.1:19090/graph), [Online Bookstore Monitoring](http://127.0.0.1:13000/d/bookstore/online-bookstore-monitoring) and [the alert](http://127.0.0.1:13000/alerting/grafana/bookstore-errors/view). Sign in as admin using the generated password from the following command in a private terminal. Keep it out of evidence.

```bash
kubectl -n bookstore get secret grafana-admin -o jsonpath='{.data.password}' | base64 -d
```

The existing [metrics endpoint](http://127.0.0.1:18080/metrics) exposes default Node process metrics and a counter labelled by method, route and status_code. See [samples](evidence/forward-metrics.txt). Prometheus scrapes the backend Service and kubelet cAdvisor every 10 seconds. [Both targets were UP](evidence/targets.png). Node discovery and metrics access use a dedicated service account. Kubelet certificate verification is disabled for this local profile. Use trusted serving certificates outside this lab. Monitoring history is ephemeral and configuration is provisioned from files.

The [three exact queries](prometheus/queries.txt) returned [these results](evidence/during-demo.log) during the test. Screenshots were taken at separate scrape times.

| Query | Interpretation | Sample |
|---|---|---|
| [Request rate](evidence/query-1.png) | Five-minute average requests per second across all routes, including probes and scrapes | 0.282 requests/s |
| [Status codes](evidence/query-2.png) | Cumulative responses by code since process start | 108 HTTP 200, 1 HTTP 201, 23 HTTP 500 |
| [Namespace CPU](evidence/query-3.png) | CPU seconds per second across named workload containers, excluding infrastructure POD entries | 0.0333 cores |

The [dashboard](evidence/dashboard.png) uses the first two queries, a backend-only CPU series and an availability stat. kube-state-metrics was absent, so the stat uses `up{job="backend"}` for Service reachability. It was 1. The backend used about 0.0048 cores at verification. [Exported dashboard JSON](grafana/export.json) comes from Grafana's HTTP API. Provisioning uses [dashboard.json](grafana/dashboard.json) and datasource UID `book-prom`.

### Alert verification and repeatable tests

The [provisioned Grafana rule](grafana/alert.json) evaluates every 10 seconds. It calculates 5xx responses as a percentage of all API responses over one minute, excluding health and metrics traffic. It returns zero below an estimated 10 requests per minute and when no series match. A value strictly above 5% must persist for 120 seconds.

The [controlled test](evidence/demo.log) issued 75 requests with an invalid numeric price to the local starter API. PostgreSQL rejected the inserts and the application returned HTTP 500. The catalogue was identical before and after the test. Grafana recorded [Pending](evidence/alert-pending.json) from 04:53:40 UTC and [Firing](evidence/alert-firing.json) at 04:55:40 UTC. See the [firing screenshot](evidence/rule-firing.png) and [recovered state](evidence/alert-inactive.json) at 04:56:30 UTC. The [Normal screenshot](evidence/rule.png) confirms the rule remained healthy after reprovisioning.

Run only on this isolated demo with all three forwards active. The browser steps use Playwright with Node 22. The scripts write new captures under `evidence/` and refresh the dashboard export.

```bash
npm install --prefix /tmp/bookstore-test node@22 playwright@1.66.1
export NODE_PATH=/tmp/bookstore-test/node_modules
export PATH="$NODE_PATH/node/bin:$PATH"
node "$NODE_PATH/playwright/cli.js" install chromium --only-shell
node scripts/catalogue.cjs http://127.0.0.1:18080
python3 scripts/queries.py
python3 -u scripts/alert-demo.py > evidence/demo.log &
demo=$!
node scripts/screenshots.cjs --wait
wait "$demo"
node scripts/screenshots.cjs --alert
```

The [cluster snapshot](evidence/cluster.log) lists all five pods and Services. For the final PR to `atindeRR/SSED-ESE-Set-A`, include the student's name and university roll number, local access steps, deployment summary and evidence links. Submit the PR and fork URLs with the required files on Moodle.

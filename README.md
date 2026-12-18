# Online Bookstore — Deployment and Monitoring Guide

This repository contains the completed starter application and manifests for the
Set A bookstore deployment. It uses React/Vite, Node.js/Express, PostgreSQL,
Kubernetes, Prometheus, and Grafana. Follow the sections in order; run commands
from the repository root.

## 1. Prerequisites

Install Docker, kubectl, and Kind. On Ubuntu/Debian with Docker already
installed, install kubectl and Kind with:

```bash
curl -LO "https://dl.k8s.io/release/$(curl -L -s https://dl.k8s.io/release/stable.txt)/bin/linux/amd64/kubectl"
sudo install -o root -g root -m 0755 kubectl /usr/local/bin/kubectl
curl -Lo kind https://kind.sigs.k8s.io/dl/v0.33.0/kind-linux-amd64
chmod +x kind
sudo install -o root -g root -m 0755 kind /usr/local/bin/kind
rm -f kubectl kind
```

For a quick local smoke test before Kubernetes, keep your existing `.env`
(including its database URL). Only create one from the example if it does not
already exist, then start the Compose stack:

```bash
test -f .env || cp .env.example .env
docker-compose up --build -d
docker-compose ps
curl http://localhost:8080/api/books
curl http://localhost:8080/health
curl http://localhost:8080/metrics
```

Open the app at `http://localhost:8080`, Prometheus at
`http://localhost:9090`, and Grafana at `http://localhost:3001` (user `admin`;
password from `.env`). Compose passes `DATABASE_URL` from `.env` to the backend.
Compose is a development smoke test; the Kubernetes deployment below is the
assessed deployment.

## 2. Build and publish the application images

The Kubernetes manifests use the Docker Hub namespace supplied for this fork:

- `docker.io/blackdevil2500/bookstore-backend:1.0.0`
- `docker.io/blackdevil2500/bookstore-frontend:1.0.0`

Build both images and authenticate interactively (do not put a password or
access token in a command or commit it):

```bash
docker build -t docker.io/blackdevil2500/bookstore-backend:1.0.0 ./backend
docker build -t docker.io/blackdevil2500/bookstore-frontend:1.0.0 ./frontend
docker login -u blackdevil2500
docker push docker.io/blackdevil2500/bookstore-backend:1.0.0
docker push docker.io/blackdevil2500/bookstore-frontend:1.0.0
```

If you change the image namespace or tag, update the image fields in
`k8s/05-backend.yaml` and `k8s/06-frontend.yaml` to match before deploying.

## 3. Start Kind and deploy

Start a local Kind cluster. The manifests use public PostgreSQL and Prometheus
mirrors to avoid Docker Hub pull-rate limits. Kind does not include
metrics-server, so install it to provide CPU metrics for the HPAs:

```bash
kind create cluster --name bookstore --wait 180s
kubectl config use-context kind-bookstore
kubectl apply -f https://github.com/kubernetes-sigs/metrics-server/releases/latest/download/components.yaml
kubectl patch deployment metrics-server -n kube-system --type=json \
  -p='[{"op":"add","path":"/spec/template/spec/containers/0/args/-","value":"--kubelet-insecure-tls"}]'
kubectl rollout status deployment/metrics-server -n kube-system --timeout=180s
kubectl top nodes
kubectl get nodes
```

Build and push the images using Section 2, then load them into Kind so the
cluster can use the local copies:

```bash
kind load docker-image docker.io/blackdevil2500/bookstore-backend:1.0.0 \
  docker.io/blackdevil2500/bookstore-frontend:1.0.0 --name bookstore
```

Before deploying, change the demonstration values in `k8s/02-secret.yaml`.
Kubernetes Secret values are base64-encoded at rest by default, not encrypted
automatically; these sample values are for a local exercise only. Deploy all
resources with Kustomize so the monitoring ConfigMaps are generated from the
checked-in Prometheus/Grafana files:

```bash
kubectl apply -k .
kubectl get pods,services,ingress,pvc,hpa -n bookstore
kubectl rollout status deployment/postgres -n bookstore --timeout=300s
kubectl rollout status deployment/backend -n bookstore --timeout=300s
kubectl rollout status deployment/frontend -n bookstore --timeout=300s
kubectl rollout status deployment/prometheus -n bookstore --timeout=300s
kubectl rollout status deployment/kube-state-metrics -n bookstore --timeout=300s
kubectl rollout status deployment/grafana -n bookstore --timeout=300s
```

Confirm the database PVC is `Bound` and the application Pods are Ready:

```bash
kubectl get pods,pvc,services,ingress,hpa -n bookstore
kubectl describe ingress bookstore -n bookstore
kubectl get events -n bookstore --sort-by=.lastTimestamp
```

The Ingress resource is included, but a plain Kind cluster has no Ingress
controller installed. Use port-forwarding for local browser/API access (the
assignment allows port-forwarding when Ingress is unavailable):

```bash
kubectl port-forward -n bookstore service/frontend 8080:80
```

Keep that terminal open, then in another terminal verify the frontend, catalogue,
demo order, backend health, and metrics:

```bash
curl http://localhost:8080/
curl http://localhost:8080/api/books
curl -X POST http://localhost:8080/api/orders \
  -H 'Content-Type: application/json' \
  -d '{"bookIds":[1]}'
curl http://localhost:8080/health
curl http://localhost:8080/metrics
```

Open `http://localhost:8080` in a browser to capture application evidence. The
frontend and API use the same origin; Nginx routes `/api`, `/health`, and
`/metrics` to the backend Service. The backend connects to PostgreSQL using
Kubernetes Service DNS (`postgres`) and credentials from the Secret. The local
Compose stack reads `DATABASE_URL` from `.env`; Kubernetes uses the in-cluster
PostgreSQL Service URL to meet the Service-DNS requirement. The `.env` file is
ignored by Git.

## 4. Prometheus and Grafana

Prometheus scrapes the backend Service every 15 seconds. In Kubernetes it also
scrapes kube-state-metrics for Pod readiness and kubelet/cAdvisor for container
CPU. The cAdvisor scrape uses a narrowly scoped service account and cluster
role; its TLS verification is disabled for Kind's self-signed kubelet
certificates. Review that trade-off before using this configuration outside a
local exercise cluster.

Forward Prometheus and confirm the backend scrape target is `UP` at
`http://localhost:9090/targets`:

```bash
kubectl port-forward -n bookstore service/prometheus 9090:9090
```

The dashboard is provisioned automatically. In another terminal, forward
Grafana and open `http://localhost:3001`; sign in as `admin` with the password
you set in the Kubernetes Secret:

```bash
kubectl port-forward -n bookstore service/grafana 3001:3000
```

Open **Online Bookstore Monitoring**. It contains request rate, HTTP status
codes, backend container CPU, and bookstore Pod readiness panels. The dashboard
export is `grafana/dashboards/online-bookstore.json`; Grafana data source,
dashboard, and alert provisioning files are under `grafana/provisioning/`.

PromQL queries used by the dashboard and assessment:

```promql
sum(rate(http_requests_total[5m]))
```

```promql
sum by (status_code) (http_requests_total)
```

```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```

The first query reports backend requests/second; the second groups the
instrumented request counter by HTTP status code. The third reports CPU cores
used by non-POD containers in the namespace. The CPU panel filters this down to
backend Pods. `http_requests_total` includes `method`, `route`, and
`status_code` labels.

## 5. Alert rule and controlled test

Grafana provisions **Bookstore HTTP 5xx error rate above 5%** with a one-minute
evaluation interval and a two-minute pending period. It requires at least
`0.1` requests/second over the five-minute rate window (about six requests per
minute) and uses `noDataState: OK`, preventing a no-traffic interval from
becoming a false alert. No external notification receiver is configured.

To demonstrate the alert, first keep the frontend port-forward running. In a
separate terminal, issue controlled invalid-price requests; PostgreSQL rejects
the numeric value, producing backend HTTP 500 responses without inserting rows:

```bash
for i in $(seq 1 600); do
  curl -sS -o /dev/null -X POST http://localhost:8080/api/books \
    -H 'Content-Type: application/json' \
    -d '{"title":"alert-test","author":"test","price":"not-a-number"}'
  sleep 0.5
done
```

This sends enough requests to satisfy the traffic threshold and allows time for
the two-minute pending period. In Grafana, open **Alerting → Alert rules** and
capture the rule/evaluation status; afterward confirm the rule returns to
Normal. This test intentionally creates failed requests, not database records.

## 6. Evidence and submission checklist

Capture your own screenshots/terminal output after running the deployment; do
not submit sample or fabricated evidence:

1. `kubectl get pods,services,ingress,pvc,hpa -n bookstore` showing Ready Pods
   and a Bound PVC.
2. The app page, catalogue response, and successful demo-order response.
3. Prometheus `/targets` showing `bookstore-backend` as `UP`.
4. The four dashboard panels with collected data.
5. The Grafana alert rule in Normal state and, if demonstrated, its Firing state.
6. Submit the image names, fork URL, PR URL, deployment URL, and your own name
   and university roll number in the required submission/PR description.

The repository includes Dockerfiles, Kubernetes manifests, Prometheus config,
Grafana dashboard export, and Grafana provisioning. No screenshots or live
cluster URLs are committed because those must come from your actual deployment.

## 7. Stop the local stack

Stop port-forward processes with `Ctrl+C`. To remove the Kubernetes exercise
resources when finished:

```bash
kubectl delete -k .
kind delete cluster --name bookstore
```

To stop the optional Compose smoke test without deleting its database volume:

```bash
docker-compose down
```

---

## Original assessment brief

The following is the provided Set A assignment. The guide above implements its
deployment, monitoring, dashboarding, and alerting deliverables.

## Task: Deployment of Fullstack Applications in Kubernetes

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

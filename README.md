# Online Bookstore — SSED ESE Set A (AI316B)

Deployment and monitoring of the supplied React, Node.js/Express, and PostgreSQL bookstore application.

## Repository

- Fork: https://github.com/akull07/SSED-ESE-Set-A.git
- Submission target: https://github.com/atindeRR/SSED-ESE-Set-A
- Student name: **[add student name]**
- University roll number: **[add university roll number]**

## Technology stack

- React 18 and Vite
- Node.js 20, Express, CORS, and PostgreSQL (`pg`)
- PostgreSQL 16
- Nginx
- Docker and Docker Compose
- Kubernetes
- Prometheus and Grafana
- Prometheus `prom-client`

## Project structure

```text
backend/                 Express API and backend Dockerfile
frontend/                React application, Nginx configuration and Dockerfile
k8s/                     Namespace and application/monitoring manifests
prometheus/              Standalone Prometheus configuration
grafana/                 Dashboard export and provisioning files
screenshots/             Deployment and monitoring evidence
docker-compose.yml       Local Docker Compose deployment
```

## Prerequisites

- Docker Desktop or Docker Engine
- `kubectl`
- Minikube or another Kubernetes cluster
- Internet access for base images
- Optional Docker Hub account for image publishing

## Local Docker Compose

Create environment values from `.env.example` if needed:

```powershell
Copy-Item .env.example .env
docker compose up --build -d
```

Open `http://localhost:8081`. The API is available at `http://localhost:3001`.

Stop the application without deleting its database volume:

```powershell
docker compose down
```

## Container images

The Kubernetes manifests use these candidate image names:

- `akull07/bookstore-backend:latest`
- `akull07/bookstore-frontend:latest`

The Docker Hub username was inferred from the GitHub repository and is not being claimed or pushed without confirmation.

Verified Docker Hub pushes completed successfully:

- `docker.io/akull07/bookstore-backend:latest`
- `docker.io/akull07/bookstore-frontend:latest`

Build and optionally push:

```powershell
docker build -t akull07/bookstore-backend:latest ./backend
docker build -t akull07/bookstore-frontend:latest ./frontend
docker push akull07/bookstore-backend:latest
docker push akull07/bookstore-frontend:latest
```

If a confirmed registry/account differs, update the image fields in `k8s/05-backend.yaml` and `k8s/06-frontend.yaml`.

## Kubernetes deployment

Check Docker and Minikube:

```powershell
docker version
minikube status
kubectl config current-context
```

Start Docker-backed Minikube if needed:

```powershell
minikube start --driver=docker
```

Build images locally for Minikube:

```powershell
minikube image build -t akull07/bookstore-backend:latest ./backend
minikube image build -t akull07/bookstore-frontend:latest ./frontend
kubectl apply -f k8s/
```

Wait and inspect:

```powershell
kubectl wait --namespace bookstore --for=condition=Ready pod --all --timeout=300s
kubectl get pods -n bookstore
kubectl get svc -n bookstore
kubectl get pvc -n bookstore
kubectl get deployments -n bookstore
```

The backend connects to PostgreSQL by Kubernetes DNS at `postgres.bookstore.svc.cluster.local:5432`. Database credentials are supplied through the `bookstore-db-secret` Secret and non-sensitive values through `bookstore-config`. Replace the example password in `k8s/02-secret.yaml` before a real deployment.

### Access

Frontend NodePort:

```powershell
minikube ip
```

Use `http://<minikube-ip>:30080`, or:

```powershell
kubectl port-forward -n bookstore service/frontend 8080:80
```

Then open `http://localhost:8080`. The exact URL is environment-dependent and must be recorded after deployment.

### Verified runtime URLs

For this Minikube environment:

- Minikube IP: `192.168.49.2`
- Frontend NodePort: `http://192.168.49.2:30080`
- Backend service: `backend.bookstore.svc.cluster.local:3000`
- PostgreSQL service: `postgres.bookstore.svc.cluster.local:5432`
- Prometheus forward: `http://localhost:9091`
- Grafana forward: `http://localhost:3006`

The frontend was verified through the backend catalogue and the existing frontend service. Direct NodePort access from this host returned no HTTP response even though the NodePort Service and frontend Pod are ready; use `kubectl port-forward -n bookstore service/frontend 8080:80` if NodePort routing is unavailable on the host.

## Verification

```powershell
kubectl port-forward -n bookstore service/backend 3000:3000
Invoke-RestMethod http://localhost:3000/health
Invoke-RestMethod http://localhost:3000/api/books
Invoke-RestMethod http://localhost:3000/metrics

$body = '{"bookIds":[1]}'
Invoke-RestMethod -Method Post -Uri http://localhost:3000/api/orders -ContentType application/json -Body $body
```

For a frontend port-forward:

```powershell
kubectl port-forward -n bookstore service/frontend 8080:80
```

## Prometheus

Prometheus is deployed in `k8s/09-prometheus.yaml` and uses Service discovery to scrape `backend:3000/metrics` in the `bookstore` namespace. RBAC is in `k8s/10-monitoring-rbac.yaml`.

Access:

```powershell
kubectl port-forward -n bookstore service/prometheus 9090:9090
```

Open `http://localhost:9090`, then inspect **Status > Targets** and confirm `bookstore-backend` is UP.

### Required PromQL queries

1. HTTP request rate:

```promql
sum(rate(http_requests_total[5m]))
```

Measures aggregate backend request throughput over five-minute windows.

2. Requests grouped by status code:

```promql
sum by (status_code) (http_requests_total)
```

Shows cumulative requests by the `status_code` label supplied by `prom-client`.

3. Container CPU usage:

```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```

The cAdvisor scrape in the included configuration exposes container CPU metrics on supporting clusters. If the cluster returns no container series, verify Metrics Server/cAdvisor availability; do not report the query as successful without data.

Generate traffic before interpreting the rate queries:

```powershell
1..20 | ForEach-Object { Invoke-RestMethod http://localhost:8080/api/books }
```

## Grafana

Deploy is included in `k8s/11-grafana.yaml`, with a Prometheus datasource and dashboard ConfigMap in `k8s/12-grafana-dashboard.yaml`.

Access:

```powershell
kubectl port-forward -n bookstore service/grafana 3000:3000
```

Open `http://localhost:3000`. Default credentials in the provided development manifest are `admin` / `admin`; change them for any shared environment.

Provisioned dashboard:

- Name: `Online Bookstore Monitoring`
- Export: `grafana/dashboards/online-bookstore-monitoring.json`

Panels:

1. HTTP Request Rate Over Time
2. HTTP Requests Grouped by Status Code
3. Backend CPU Usage
4. Backend Pod Availability / Readiness

For a real-ready Pod panel, kube-state-metrics can be added. The included fallback uses Prometheus `up` for the backend scrape target.

## Alert rule

Provisioned rule:

- Name: `Online Bookstore High HTTP 5xx Error Rate`
- Expression: 5xx request rate divided by total request rate, multiplied by 100
- Threshold: greater than 5 percent
- Minimum traffic: total request rate must exceed `0.001` requests/second
- Evaluation interval: 1 minute
- Duration: 2 consecutive minutes

Verify in Grafana:

1. Open **Alerting > Alert rules**.
2. Find `Online Bookstore High HTTP 5xx Error Rate`.
3. Confirm Normal/Pending/Firing evaluation.
4. Generate normal traffic and confirm no false positive.
5. Controlled test only: temporarily increase 5xx traffic using a test endpoint or stop the backend, never a shared production service.

The provisioned rule is in `grafana/provisioning/alerting/online-bookstore-alert.yaml`.

## Screenshot/evidence checklist

Add real images or command outputs under `screenshots/`:

- Docker image build/push output
- `kubectl get pods -n bookstore`
- `kubectl get svc -n bookstore`
- `kubectl get pvc -n bookstore`
- Book catalogue and demo order
- `/health` and `/metrics`
- Prometheus target UP and the three queries
- Grafana dashboard with collected data
- Grafana alert rule and evaluation state

Genuine browser captures generated during runtime verification:

- `screenshots/prometheus-targets.png`
- `screenshots/grafana-dashboard.png`
- `screenshots/grafana-alert.png`

No screenshots or successful verification results should be invented. URL and Pod output must reflect the actual environment.

## GitHub submission

Review changes:

```powershell
git --no-pager status
git --no-pager diff --stat
git --no-pager diff
```

After final review and confirmation:

```powershell
git add .
git commit -m "Complete bookstore deployment and monitoring"
git push origin main
```

Create a Pull Request from `akull07/SSED-ESE-Set-A` to `atindeRR/SSED-ESE-Set-A`. Include the student name, university roll number, deployment details, the verified application URL, and a summary of completed Docker, Kubernetes, Prometheus, Grafana, and alerting work.

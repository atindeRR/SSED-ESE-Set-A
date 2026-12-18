# Online Bookstore — SSED ESE Set A

Name: Vansh Agarwal  
Roll number: `2400291520272`  
Course: AI316B — SSED ESE Set A

This repository deploys the supplied React/Vite, Node.js/Express, and PostgreSQL application as a local Docker and Kubernetes system.

## Technology stack

- React 18 and Vite
- Node.js 20, Express, and PostgreSQL
- Docker and Docker Compose
- Kubernetes and Minikube
- Prometheus and Grafana

## Repository structure

```text
backend/                 Express API and Dockerfile
frontend/                React/Vite application, Nginx and Dockerfile
k8s/                     Kubernetes application manifests
monitoring/              Prometheus, Grafana and dashboard assets
prometheus/prometheus.yml Standalone Prometheus configuration
evidence/                Screenshot and command evidence index
docker-compose.yml       Local Docker Compose deployment
```

## Architecture

The frontend is served by Nginx on port 80. Nginx proxies `/api`, `/health`, and `/metrics` to the backend ClusterIP Service at `backend.bookstore.svc.cluster.local:3000`. The backend initializes a PostgreSQL `books` table and uses `DATABASE_URL` to connect to `postgres.bookstore.svc.cluster.local:5432`. PostgreSQL data is stored in `postgres-pvc`.

## Prerequisites

- Docker Desktop with Linux containers
- `kubectl`
- `minikube`
- Docker Hub authentication

## Docker images

```text
dockervansh9264/bookstore-frontend:latest
dockervansh9264/bookstore-backend:latest
```

Build and push:

```powershell
docker build -t dockervansh9264/bookstore-backend:latest ./backend
docker push dockervansh9264/bookstore-backend:latest
docker build -t dockervansh9264/bookstore-frontend:latest ./frontend
docker push dockervansh9264/bookstore-frontend:latest
docker image ls dockervansh9264/bookstore-*
```

For Docker Compose:

```powershell
docker compose up --build -d
```

The local Compose frontend is available at `http://localhost:8080`.

## Kubernetes deployment

Start the isolated `bookstore` profile and inspect it:

```powershell
minikube start -p bookstore --driver=docker --memory=4300 --cpus=2 --preload=false
kubectl config use-context bookstore
minikube status -p bookstore
kubectl config current-context
kubectl get nodes
```

Load or push Docker images:

```powershell
minikube -p bookstore image load dockervansh9264/bookstore-backend:latest
minikube -p bookstore image load dockervansh9264/bookstore-frontend:latest
```

Apply resources:

```powershell
kubectl apply -f k8s/
kubectl apply -f monitoring/
kubectl rollout status deployment/backend -n bookstore
kubectl rollout status deployment/frontend -n bookstore
kubectl get pods,svc,pvc -n bookstore
```

The Prometheus cAdvisor scrape targets the `bookstore` Minikube node. On Docker Desktop for Windows, NodePorts may not be routable from the host; use Kubernetes port-forwards as needed:

```powershell
kubectl port-forward -n bookstore svc/frontend 18080:80
kubectl port-forward -n bookstore svc/prometheus 19090:9090
kubectl port-forward -n bookstore svc/grafana 13000:3000
```

`k8s/02-secret.yaml` contains local assignment credentials in Kubernetes `stringData` form. Replace them with deployment-specific values and use a secret manager before any real environment. Do not commit real production credentials.

## Access

- Frontend NodePort: `http://localhost:30081` (open through `minikube ip`: `http://<MINIKUBE-IP>:30081`)
- Alternative: `minikube service frontend -n bookstore --url`
- Prometheus: `http://<MINIKUBE-IP>:30090`
- Grafana: `http://<MINIKUBE-IP>:30300`
- Docker Desktop for Windows fallback: `http://127.0.0.1:18080` (frontend), `http://127.0.0.1:19090` (Prometheus), and `http://127.0.0.1:13000` (Grafana) after starting the port-forwards above
- Grafana local login: `admin / admin` for the initial assignment environment only

API endpoints:

- `GET /api/books`
- `POST /api/books`
- `POST /api/orders`
- `GET /health`
- `GET /metrics`

Example verification:

```powershell
$frontend = "http://127.0.0.1:18080"
Invoke-RestMethod "$frontend/health"
Invoke-RestMethod "$frontend/api/books"
Invoke-RestMethod -Method Post -Uri "$frontend/api/orders" -ContentType "application/json" -Body '{"bookIds":[1]}'
Invoke-RestMethod "$frontend/metrics"
```

## Prometheus

Prometheus scrapes `backend.bookstore.svc.cluster.local:3000/metrics` every 15 seconds. A read-only ClusterRole allows Prometheus to scrape node cAdvisor metrics through the Kubernetes API proxy using its service-account token and cluster CA. Open `/targets` and confirm both `bookstore-backend` and `kubernetes-cadvisor` are `UP`.

Working PromQL:

```promql
sum(rate(http_requests_total[5m]))
```

Returns the aggregate backend HTTP request rate across all labels.

```promql
sum by (status_code) (http_requests_total)
```

Counts requests grouped by status-code label.

```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```

Returns CPU core usage for containers in the bookstore namespace using the scraped kubelet cAdvisor endpoint.

## Grafana

Grafana is provisioned with a Prometheus datasource at `http://prometheus.bookstore.svc.cluster.local:9090`. Import `monitoring/grafana/online-bookstore-dashboard.json`.

The exact dashboard title is **Online Bookstore Monitoring** and includes:

1. HTTP Request Rate Over Time
2. HTTP Requests Grouped by Status Code
3. Backend CPU Usage
4. Backend Pod Availability / Readiness

The backend availability panel uses `min(up{job="bookstore-backend"})` as the supported alternative to kube-state-metrics.

## Alert

`monitoring/prometheus.yaml` contains `BookstoreHighHTTP5xxErrorRate`. It evaluates every 15 seconds and fires only after the 5xx percentage is above 5% for 2 minutes. The expression includes `clamp_min(..., 0.001)` so an empty or low-traffic system is not treated as an artificially large 5xx ratio.

## Testing checklist

```powershell
cd frontend
npm ci
npm run build
cd ../backend
npm ci
npm start
cd ..
docker compose config
kubectl apply --dry-run=client -f k8s/
kubectl apply --dry-run=client -f monitoring/
kubectl wait --for=condition=ready pod -l app=backend -n bookstore --timeout=180s
kubectl wait --for=condition=ready pod -l app=frontend -n bookstore --timeout=180s
kubectl get pvc -n bookstore
```

## Troubleshooting

- `ImagePullBackOff`: verify the Docker Hub image exists and `docker login`.
- Backend not ready: inspect `kubectl logs deployment/backend -n bookstore` and PostgreSQL readiness.
- PVC pending: verify Minikube's default StorageClass with `kubectl get storageclass`.
- Frontend cannot call API: verify Nginx proxy and backend DNS resolution.
- Grafana datasource missing: verify `grafana-datasource` ConfigMap and Grafana pod logs.
- Minikube ingress unavailable: use the frontend NodePort service on port 30081 or the port-forward above.

## Cleanup

```powershell
kubectl delete namespace bookstore
minikube stop -p bookstore
docker compose down
```

Deleting the namespace also deletes its PostgreSQL PVC and may delete its data. Do not do so if the database contents must be preserved. Do not use destructive Docker prune or Kubernetes cluster-reset commands.

## Evidence

Genuine commands and screenshots must be saved under `evidence/`. The index at `evidence/README.md` lists required evidence. Never substitute fabricated screenshots or test output.

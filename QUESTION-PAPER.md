# Online Bookstore - SSED ESE Set A

## Student Information

| Particular | Details |
|---|---|
| Name | Aditya Shivhare |
| University Roll Number | 202401100300018 |
| Branch and Section | CSEAI-A |
| Subject | SSED (AI316B) |
| Examination | ESE - Set A |
| Maximum Marks | 100 |

## Project Overview

Deployment and monitoring of a full-stack Online Bookstore
using Docker, Kubernetes, PostgreSQL, Prometheus and Grafana.

Both Q1 and Q2 use the same supplied Bookstore application.

## Architecture

Browser -> Nginx Frontend -> Node.js Backend -> PostgreSQL

Prometheus collects backend HTTP metrics, Kubernetes
container CPU metrics and deployment availability metrics.
Grafana visualizes metrics and evaluates HTTP 5xx alerts.

## Technologies

- React and Vite
- Node.js and Express
- PostgreSQL 16
- Docker and Docker Hub
- Kubernetes and Minikube
- Nginx reverse proxy
- Prometheus
- Grafana
- Kube State Metrics
- Helm

## Repository

https://github.com/Aditya05-Shiv/SSED-ESE-Set-A

## Docker Images

Frontend:
https://hub.docker.com/r/shivadi05/bookstore-frontend

Backend:
https://hub.docker.com/r/shivadi05/bookstore-backend

Image tags:

- shivadi05/bookstore-frontend:1.0.0
- shivadi05/bookstore-backend:1.0.0

## Q1 - Containerization and Kubernetes Deployment

### Docker Build and Push

```bash
docker login

docker build -t shivadi05/bookstore-backend:1.0.0 ./backend
docker build -t shivadi05/bookstore-frontend:1.0.0 ./frontend

docker push shivadi05/bookstore-backend:1.0.0
docker push shivadi05/bookstore-frontend:1.0.0
```

The frontend uses a multi-stage Docker build with Nginx.
The backend uses an Alpine Node.js image, production
dependencies and a non-root user.

The published images were built on Apple Silicon ARM64.

### Kubernetes Setup

Prerequisites: Docker, Minikube, kubectl, Helm and Python 3.

```bash
git clone https://github.com/Aditya05-Shiv/SSED-ESE-Set-A.git
cd SSED-ESE-Set-A

minikube start -p bookstore-ese --driver=docker --cpus=3 --memory=3000
kubectl config use-context bookstore-ese

kubectl apply -f k8s/00-namespace.yaml
kubectl apply -f k8s/01-configmap.yaml
kubectl apply -f k8s/02-secret.yaml
kubectl apply -f k8s/03-database-pvc.yaml
kubectl apply -f k8s/04-database.yaml

kubectl rollout status deployment/postgres -n bookstore

kubectl apply -f k8s/05-backend.yaml
kubectl rollout status deployment/backend -n bookstore

kubectl apply -f k8s/06-frontend.yaml
kubectl rollout status deployment/frontend -n bookstore
```

The Kubernetes Secret contains disposable local demonstration
credentials, not production credentials. Replace them for any
non-demonstration deployment.

### Kubernetes Resources

- Namespace: bookstore
- Deployments: frontend, backend, postgres
- Frontend Service: NodePort 30080
- Backend Service: ClusterIP, port 3000
- Database Service: ClusterIP, port 5432
- ConfigMap: bookstore-config
- Secret: bookstore-secret
- PVC: postgres-pvc, 1Gi, ReadWriteOnce
- CPU and memory requests and limits
- Backend liveness and readiness probes using /health
- Database connectivity through Kubernetes Service DNS

### Application Access

Run in a separate terminal:

```bash
kubectl port-forward -n bookstore svc/frontend 8080:80
```

Application URL: http://localhost:8080

### Application Verification

```bash
kubectl get pods -n bookstore
kubectl get svc -n bookstore
kubectl get pvc -n bookstore

curl http://localhost:8080/health
curl http://localhost:8080/api/books

curl -X POST http://localhost:8080/api/orders \
-H "Content-Type: application/json" \
-d '{"bookIds":[1]}'
```

Observed results:

- Application Pods Running and Ready.
- PostgreSQL PVC Bound.
- Backend health returned status ok.
- Book catalogue returned two books.
- Demo order returned a successful response and order ID.

## Q2 - Monitoring, Dashboarding and Alerting

### Prometheus Setup

The backend exposes HTTP request counters and default
Node.js process metrics through /metrics.

```bash
kubectl apply -f k8s/09-prometheus-config.yaml
kubectl apply -f k8s/10-prometheus.yaml

kubectl rollout status deployment/prometheus -n bookstore
```

If Docker Hub rate limits prevent the image pull:

```bash
docker pull prom/prometheus:v3.5.0
minikube -p bookstore-ese image load prom/prometheus:v3.5.0
kubectl rollout restart deployment/prometheus -n bookstore
```

### Kube State Metrics

```bash
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm repo update

helm upgrade --install kube-state-metrics \
prometheus-community/kube-state-metrics \
--namespace bookstore \
--set resources.requests.cpu=25m \
--set resources.requests.memory=32Mi \
--set resources.limits.cpu=200m \
--set resources.limits.memory=128Mi \
--wait --timeout 5m
```

### Grafana Setup

```bash
kubectl apply -f k8s/11-grafana.yaml
kubectl rollout status deployment/grafana -n bookstore
```

Run the following in separate terminals:

```bash
kubectl port-forward -n bookstore svc/prometheus 9090:9090
```

```bash
kubectl port-forward -n bookstore svc/grafana 3001:3000
```

### Monitoring URLs

- Application: http://localhost:8080
- Health: http://localhost:8080/health
- Metrics: http://localhost:8080/metrics
- Prometheus: http://localhost:9090
- Targets: http://localhost:9090/targets
- Grafana: http://localhost:3001
- Dashboard: http://localhost:3001/d/bookstore-monitoring
- Alerts: http://localhost:3001/alerting/list

These are local URLs and require a running cluster
and the corresponding port-forward commands.

### Prometheus Targets

All three targets were verified UP:

- bookstore-backend
- kubernetes-cadvisor
- kube-state-metrics

### Mandatory PromQL Queries

1. HTTP request rate:

```promql
sum(rate(http_requests_total[5m]))
```

Interpretation: Total HTTP requests processed per second.

2. HTTP requests by status code:

```promql
sum by (status_code) (http_requests_total)
```

Interpretation: Cumulative requests grouped by HTTP status.

3. Container CPU usage:

```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```

Interpretation: CPU consumption in cores across the namespace.

### Grafana Dashboard

Dashboard name: Online Bookstore Monitoring

Panels:

1. HTTP Request Rate
2. HTTP Requests by Status Code
3. Backend CPU Usage
4. Backend Available Replicas

Prometheus is provisioned as the default Grafana data source.

To reproduce the dashboard, log in to Grafana, select
Dashboards > New > Import, and upload:

monitoring/grafana/dashboard.json

Select the Prometheus data source if prompted.

### Alert Configuration

- Name: Bookstore High 5xx Error Rate
- Threshold: Greater than 5 percent
- Pending duration: 2 minutes
- Evaluation interval: 30 seconds
- Minimum traffic: 10 requests per minute
- Error rate calculation window: 1 minute
- No traffic: No false high-error-rate alert

The alert rule and evaluation group configurations are
available under monitoring/grafana/.

For a fresh Grafana instance, run:

```bash
bash scripts/restore-grafana.sh
```

### Alert Demonstration

```bash
bash scripts/test-alert.sh
```

The script sends controlled requests containing an invalid
book price to generate HTTP 500 responses.

Observed alert transitions:

Pending -> Firing

After test traffic ended, the health endpoint and original
book catalogue were verified successfully.

### Evidence

The evidence/ directory contains deployment outputs,
application responses, Prometheus query results, Grafana
dashboard exports, alert configurations and screenshots.

Final verification showed all six Pods Running and Ready
with zero restarts.

## Troubleshooting

Prometheus initially encountered Docker Hub HTTP 429
rate limiting. The image was pulled using authenticated
Docker and loaded directly into Minikube.

NodePort and port-forwarding were used for reliable
application access on macOS.

## Conclusion

The Online Bookstore was successfully containerized,
deployed on Kubernetes, connected to persistent PostgreSQL
storage, monitored using Prometheus, visualized using
Grafana and tested with a high HTTP 5xx error-rate alert.

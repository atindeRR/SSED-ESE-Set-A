# Online Bookstore — SSED ESE Set A

**Student:** Shourya Ojha
**University Roll Number:** 202401100300239

## Project Overview
A React frontend, Node.js/Express backend and PostgreSQL database deployed on Kubernetes using Minikube, monitored with Prometheus and Grafana.

## Docker Images
- https://hub.docker.com/r/shouryaojha/bookstore-frontend
- https://hub.docker.com/r/shouryaojha/bookstore-backend

Both images use tag v1.

## Deployment

```bash
minikube start --driver=docker
kubectl apply -f k8s/00-namespace.yaml
kubectl apply -f k8s/01-configmap.yaml
kubectl apply -f k8s/02-secret.yaml
kubectl apply -f k8s/03-database-pvc.yaml
kubectl apply -f k8s/04-database.yaml
kubectl apply -f k8s/05-backend.yaml
kubectl apply -f k8s/06-frontend.yaml
kubectl apply -f k8s/09-prom-config.yaml
kubectl apply -f k8s/10-monitoring.yaml
```

The PostgreSQL credentials are for local demonstration only.

## Application URLs

Run these commands in separate terminals:

```bash
kubectl port-forward svc/frontend 8085:80 -n bookstore
kubectl port-forward svc/prometheus 9095:9090 -n bookstore
kubectl port-forward svc/grafana 3005:3000 -n bookstore
```

- Bookstore: http://localhost:8085
- Books API: http://localhost:8085/api/books
- Metrics: http://localhost:8085/metrics
- Prometheus: http://localhost:9095
- Grafana: http://localhost:3005

These URLs require the local cluster and port-forwarding.

## Deployment Verification

```bash
kubectl get pods,svc,pvc -n bookstore
curl http://localhost:8085/api/books
curl http://localhost:8085/metrics
```

The frontend displays the book catalogue and allows demo orders.
PostgreSQL uses persistent storage. Backend and database services use ClusterIP, and the frontend uses NodePort.

## Prometheus Queries

### HTTP request rate
sum(rate(http_requests_total[5m]))

Measures requests per second.

### Requests grouped by status code
sum by (status_code) (http_requests_total)

Shows cumulative response counts by HTTP status code.

### Namespace container CPU usage
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore",container!="",container!="POD"}[5m]))

Measures container CPU consumption in CPU cores.

## Grafana Monitoring

Create a Prometheus data source with UID `bookstore-prom` and URL `http://prometheus:9090`. Import `grafana/dashboard-export.json`.

Dashboard: Online Bookstore Monitoring

Panels:
- HTTP request rate
- HTTP status code counts
- Backend CPU usage
- Backend scrape availability

Backend availability is shown using the Prometheus up metric rather than kube-state-metrics.

## Alerting

Create a Grafana folder with UID `bookstore-alerts` and name `Bookstore Alerts`.
Create the alert using the Grafana provisioning API with `grafana/alert-single.json`.

- HTTP 5xx error rate above 5%
- Pending duration: 2 minutes
- Evaluation interval: 1 minute
- Minimum traffic: 0.1 requests per second

The alert was successfully demonstrated using controlled invalid-price requests to the local demo API.

## Result

The Online Bookstore was successfully deployed, monitored and tested using Kubernetes, Prometheus and Grafana.

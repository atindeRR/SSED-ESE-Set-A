# Online Bookstore” DevOps Deployment and Monitoring

## Project Overview

The Online Bookstore application is containerized using Docker, deployed on Kubernetes, and monitored using Prometheus and Grafana.

## Technologies Used

- Docker and Docker Hub
- Kubernetes
- Node.js and Express
- React and NGINX
- PostgreSQL
- Prometheus
- Grafana

## Docker Images

- Backend: `adityasingh1150/bookstore-backend:1.0`
- Frontend: `adityasingh1150/bookstore-frontend:1.0`

The backend uses a lightweight Alpine base image, and the frontend uses a multi-stage Docker build.

## Kubernetes Deployment

Namespace: `bookstore`

The deployment includes frontend, backend and PostgreSQL Deployments, ClusterIP and NodePort Services, ConfigMap, Secret, PersistentVolumeClaim, resource requests and limits, and backend health probes.

### Deployment Commands

```bash
kubectl apply -f k8s/00-namespace.yaml
kubectl apply -f k8s/01-configmap.yaml
kubectl apply -f k8s/02-secret.yaml
kubectl apply -f k8s/03-database-pvc.yaml
kubectl apply -f k8s/04-database.yaml
kubectl apply -f k8s/05-backend.yaml
kubectl apply -f k8s/06-frontend.yaml
```

### Verification

```bash
kubectl get pods -n bookstore
kubectl get svc -n bookstore
kubectl get pvc -n bookstore
```

## Application URLs

| Component | URL |
|---|---|
| Frontend | http://localhost:30080 |
| Backend Health | http://localhost:3001/health |
| Backend Metrics | http://localhost:3001/metrics |
| Prometheus | http://localhost:9092 |
| Grafana | http://localhost:3002 |

Backend, Prometheus and Grafana URLs require port forwarding.

```bash
kubectl port-forward svc/backend 3001:3000 -n bookstore
kubectl port-forward svc/prometheus 9092:9090 -n bookstore
kubectl port-forward svc/grafana 3002:3000 -n bookstore
```

Run each port-forward command in a separate terminal.

## Prometheus and Grafana Setup

```bash
kubectl create configmap prometheus-config --from-file=prometheus.yml=prometheus/prometheus.yml -n bookstore --dry-run=client -o yaml | kubectl apply -f -
kubectl apply -f k8s/10-prometheus-rbac.yaml
kubectl apply -f k8s/09-prometheus.yaml
kubectl apply -f k8s/11-grafana.yaml
```

Grafana Prometheus data source:

`http://prometheus.bookstore.svc.cluster.local:9090`

### PromQL Queries

HTTP request rate:

```promql
sum(rate(http_requests_total[5m]))
```

HTTP requests by status code:

```promql
sum by (status_code) (http_requests_total)
```

Container CPU usage:

```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```

## Grafana Dashboard

Dashboard name: New dashboard

Panels:

- HTTP Request Rate
- HTTP Requests by Status Code
- Backend CPU Usage
- Backend Availability

Backend availability is measured using Prometheus scrape status rather than Kubernetes Pod readiness.

The dashboard JSON is included in `grafana-dashboard.json`.

## Alerting

Alert name: Bookstore High HTTP 5xx Error Rate

- Threshold: Above 5%
- Evaluation interval: 1 minute
- Pending period: 2 minutes
- Division-by-zero protection using `clamp_min`

The alert was tested using a simulated 10% error rate with `vector(10)`. The original monitoring query was restored after testing.

## Verification and Evidence

The application catalogue, demo order functionality, Kubernetes resources, Prometheus targets, monitoring dashboard and alert behavior were tested.

Examination screenshots are available in the File submitted on Moodle.

## Conclusion

The Online Bookstore application was containerized, deployed on Kubernetes and configured with monitoring, visualization and alerting capabilities.


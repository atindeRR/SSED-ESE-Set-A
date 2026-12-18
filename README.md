Name - Palak Tiwari
Roll No - 2400291520165

# Online Bookstore – Kubernetes Deployment and Monitoring

## Project Overview
This project deploys an Online Bookstore application using Kubernetes and Docker. The application consists of a React frontend, Node.js/Express backend, and PostgreSQL database.

Prometheus is used to collect application and Kubernetes metrics, while Grafana is used to visualize metrics and configure alerts.

## Technology Stack
- Frontend: React and Vite
- Backend: Node.js and Express
- Database: PostgreSQL
- Containerization: Docker
- Orchestration: Kubernetes (Minikube)
- Monitoring: Prometheus and Grafana
- Kubernetes Metrics: cAdvisor and kube-state-metrics

## Kubernetes Deployment

The application is deployed in the `bookstore` namespace.

Components:
- Frontend Deployment and NodePort Service
- Backend Deployment and ClusterIP Service
- PostgreSQL Deployment and ClusterIP Service
- PersistentVolumeClaim for database storage
- ConfigMap and Secret
- Prometheus
- Grafana
- kube-state-metrics

## Application Access

Frontend:
http://localhost:8081

Backend health:
http://localhost:3001/health

Backend metrics:
http://localhost:3001/metrics

Prometheus:
http://localhost:9090

Grafana:
http://localhost:3002

## Prometheus Configuration

Prometheus scrapes metrics from:
- Bookstore backend at `/metrics`
- Kubernetes cAdvisor at `/metrics/cadvisor`
- kube-state-metrics at port `8080`

Configuration file: `prometheus/prometheus.yml`

## PromQL Queries

### 1. HTTP Request Rate
```promql
sum(rate(http_requests_total[5m]))
```
Shows the average HTTP requests per second over the last five minutes.

### 2. Requests by Status Code
```promql
sum by (status_code) (http_requests_total)
```
Shows the total number of HTTP requests grouped by response status code.

### 3. Container CPU Usage
```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```
Shows CPU usage rate of containers in the bookstore namespace.

### 4. Ready Pods
```promql
sum(kube_pod_status_ready{namespace="bookstore", condition="true"})
```
Shows the number of ready Pods in the bookstore namespace.

## Grafana Dashboard

Dashboard name: Online Bookstore Monitoring

Panels:
1. HTTP Request Rate
2. Requests by Status Code
3. Backend CPU Usage
4. Ready Pods

Dashboard export: `grafana/bookstore-dashboard.json`

## Alert Configuration

Alert name: Bookstore High HTTP 5xx Error Rate

- Condition: HTTP 5xx error rate greater than 5%
- Evaluation interval: 1 minute
- Pending period: 2 minutes
- No-traffic handling: The PromQL expression uses `or vector(0)` and `clamp_min()` to avoid a false alert when no requests are being served.

External email delivery is not required.

## Evidence

Screenshots and verification evidence are available in `screenshots/Q2-Evidence.docx`.

## Reproduction Steps

1. Start Minikube.
2. Build backend and frontend images.
3. Apply Kubernetes manifests:
   `kubectl apply -f k8s/`
4. Update the Prometheus ConfigMap using the supplied configuration.
5. Access the application using port forwarding.
6. Access Prometheus and verify scrape targets.
7. Access Grafana and view the monitoring dashboard.
8. Verify the configured alert rule.

## Conclusion

The Online Bookstore application was deployed successfully on Kubernetes. Prometheus collects application and container metrics, while Grafana provides dashboard visualization and alerting for elevated HTTP 5xx error rates.
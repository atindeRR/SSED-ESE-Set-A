# Online Bookstore - SSED ESE Set A

## Student Details
- Name: Anirudh Kumar
- University Roll Number: 202401100300045
- Subject: SSED (AI316B)

## Project Overview
Containerized React, Node.js and PostgreSQL bookstore deployed on Docker Desktop Kubernetes with Prometheus and Grafana monitoring.

## Docker Images
- https://hub.docker.com/r/anirudh2428cseai16/bookstore-backend
- https://hub.docker.com/r/anirudh2428cseai16/bookstore-frontend
- Tag: v1

## Application URLs
- Bookstore: http://localhost:30080
- Books API: http://localhost:30080/api/books
- Metrics: http://localhost:30080/metrics
- Prometheus: http://localhost:30090
- Grafana: http://localhost:30300

## Kubernetes Deployment
```powershell
kubectl apply -f k8s/00-namespace.yaml
kubectl apply -f k8s/01-configmap.yaml -f k8s/02-secret.yaml -f k8s/03-database-pvc.yaml -f k8s/04-database.yaml -f k8s/05-backend.yaml -f k8s/06-frontend.yaml
kubectl get pods,svc,pvc -n bookstore
```

## Monitoring Setup
```powershell
kubectl apply -f prometheus/configmap.yaml -f prometheus/rbac.yaml -f prometheus/deployment.yaml
kubectl apply -f grafana/configmap.yaml -f grafana/deployment.yaml
```

## PromQL Queries
### HTTP request rate
```promql
sum(rate(http_requests_total[5m]))
```
Average requests per second.

### HTTP status codes
```promql
sum by (status_code) (http_requests_total)
```
Total requests grouped by response status.

### Namespace CPU usage
```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore"}[5m]))
```
The container label filter was removed because it is unavailable in the local cAdvisor metrics.

## Grafana Dashboard
Online Bookstore Monitoring contains request rate, HTTP status codes, backend process CPU usage and backend scrape availability panels. The dashboard is provisioned automatically.

## Alert Rule
- Name: Bookstore High HTTP 5xx Error Rate
- Threshold: Above 5 percent
- Pending period: 2 minutes
- Evaluation interval: 30 seconds
- Minimum traffic: 0.1 requests per second
- Verification: Controlled invalid-price requests generated HTTP 500 responses and the Grafana alert entered Firing state.
- Alert configuration is exported in grafana/alert-rule.yaml. Recreate the Grafana-managed rule using the exported configuration.

## Evidence
Deployment, application verification, monitoring and alert screenshots are stored in screenshots/.

## Environment Notes
All URLs are local NodePort URLs. Database credentials are demonstration-only. Grafana and Prometheus use non-persistent runtime storage in this lab.

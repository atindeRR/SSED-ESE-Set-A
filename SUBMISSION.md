# Online Bookstore - SSED ESE Set A

## Q1: Kubernetes Deployment

Namespace: bookstore

Container images:
- aasshhi/bookstore-backend:1.0.0
- aasshhi/bookstore-frontend:1.0.0
- postgres:16-alpine

Deployment:
kubectl apply -f k8s/

Verification:
kubectl get deployments,pods,svc,pvc -n bookstore

Application access:
kubectl port-forward -n bookstore svc/frontend 8088:80

Application URL: http://localhost:8088

All five deployments were verified Ready.
All five pods were Running with zero restarts.
PostgreSQL PVC was Bound with 1Gi storage.
Frontend NodePort: 32681.

## Q2: Monitoring and Alerting

Apply Prometheus configuration:
kubectl apply -f prometheus/rbac.yaml
kubectl apply -f prometheus/configmap.yaml
kubectl apply -f prometheus/deployment.yaml

Prometheus access:
kubectl port-forward -n bookstore svc/prometheus 9091:9090

Grafana access:
kubectl port-forward -n bookstore svc/grafana 3001:3000

Dashboard: Online Bookstore Monitoring
Dashboard export: grafana/dashboard.json
Alert export: grafana/alert-rule.yaml

### PromQL Queries

1. HTTP requests per second:
sum(rate(http_requests_total[5m]))

2. HTTP requests grouped by status code:
sum by (status_code) (http_requests_total)

3. Container CPU usage in bookstore namespace:
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore",container!="",container!="POD"}[5m]))

The dashboard filters CPU usage to backend pods.
The optional readiness panel was omitted because no kube-state-metrics pod was found.

### Alert Rule

Name: High HTTP 5xx Error Rate
Threshold: Above 5 percent
Evaluation interval: 1 minute
Pending period: 2 minutes

The denominator is clamped to avoid division by zero.
Missing 5xx counters are treated as zero.
A simulated value of 10 was used to preview the threshold condition.
The original error-rate query was restored.
External email delivery is not required.

### Grafana Setup

kubectl apply -f grafana/deployment.json
kubectl apply -f grafana/service.json

Connect the Prometheus data source using:
http://prometheus:9090

Import the dashboard from grafana/dashboard.json.
Provision the alert using grafana/alert-rule.yaml,
matching the Prometheus data source UID.

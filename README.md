# Online Bookstore - SSED ESE Set A

## Student Details

- Name: Tanishk Gupta
- Branch: CSEAI-D
- Registration No: 202401100300259
- Roll No: 2400291520258

## Project Overview

The Online Bookstore is a React, Node.js and PostgreSQL
application deployed on Kubernetes using Minikube.
Prometheus and Grafana are used for monitoring and alerting.

## Docker Images

- [Frontend](https://hub.docker.com/r/tanishk008/bookstore-frontend)
- [Backend](https://hub.docker.com/r/tanishk008/bookstore-backend)

Both images are tagged 1.0.0 and built for linux/arm64.

## Q1 - Kubernetes Deployment

Start Minikube:

```bash
minikube start --driver=docker --cpus=2 --memory=2200
```

Deploy the application:

```bash
kubectl apply -f k8s/00-namespace.yaml
kubectl apply -f k8s/01-configmap.yaml

if [ ! -f k8s/02-secret.local.yaml ]; then
  (umask 077; sed "s/REPLACE_ME/$(openssl rand -hex 16)/" \
    k8s/02-secret.yaml > k8s/02-secret.local.yaml)
fi

kubectl apply -f k8s/02-secret.local.yaml
kubectl apply -f k8s/03-database-pvc.yaml
kubectl apply -f k8s/04-database.yaml
kubectl rollout status deployment/db -n bookstore
kubectl apply -f k8s/05-backend.yaml
kubectl rollout status deployment/backend -n bookstore
kubectl apply -f k8s/06-frontend.yaml
kubectl rollout status deployment/frontend -n bookstore
```

Verify deployment:

```bash
kubectl get pods,svc,pvc -n bookstore
```

Access the application:

```bash
kubectl port-forward -n bookstore svc/frontend 8080:80
```

Application URL: http://localhost:8080

The book catalogue returns HTTP 200 and demo orders
return HTTP 201.

## Q2 - Prometheus and Grafana

Deploy monitoring:

```bash
kubectl apply -f prometheus/configmap.yaml
kubectl apply -f prometheus/deployment.yaml
kubectl apply -f grafana/deployment.yaml
```

Run the following commands in separate terminals:

```bash
kubectl port-forward -n bookstore svc/prometheus 9090:9090
```

```bash
kubectl port-forward -n bookstore svc/grafana 3001:3000
```

- Prometheus: http://localhost:9090
- Grafana: http://localhost:3001

Configure the Grafana Prometheus data source using:

http://prometheus.bookstore.svc.cluster.local:9090

Recreate dashboard and alert:

```bash
python3 grafana/create_dashboard.py
python3 grafana/create_alert.py
```

## PromQL Queries

HTTP request rate:

```promql
sum(rate(http_requests_total[5m]))
```

HTTP requests grouped by status code:

```promql
sum by (status_code) (http_requests_total)
```

Container CPU usage:

```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore",container!="",container!="POD"}[5m]))
```

## Grafana Dashboard

Dashboard name: Online Bookstore Monitoring

Panels:
- HTTP Request Rate
- HTTP Requests by Status Code
- Backend CPU Usage
- Backend Availability

Backend availability is measured using Prometheus scrape
availability rather than kube-state-metrics.

Dashboard JSON: [grafana/dashboard.json](grafana/dashboard.json)

## Alerting

- Rule: High HTTP 5xx Error Rate
- Threshold: Above 5%
- Pending period: 2 minutes
- Evaluation interval: 30 seconds
- Minimum traffic: 0.1 requests per second

The alert was successfully demonstrated using controlled
HTTP 500 responses.

Alert configuration:
[grafana/alert-rule.json](grafana/alert-rule.json)

## Results

- All five Pods were Running and Ready.
- PostgreSQL PVC was Bound.
- Book catalogue and demo orders were successful.
- Both Prometheus scrape targets were UP.
- All four Grafana panels displayed monitoring data.
- The configured alert successfully entered Firing state.

## Practical Report

The accompanying PDF contains implementation details,
commands, observations and screenshot evidence for Q1 and Q2.

## Limitations

The application images are ARM64 builds.
Grafana and Prometheus use non-persistent runtime storage.
Dashboard and alert configurations are exported for reproduction.
Actual database credentials are excluded from Git.

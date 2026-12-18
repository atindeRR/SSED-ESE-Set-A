# Online Bookstore - SSED AI316B Set A
Student: AMAN SINGH YADAV
Roll: 202401100300031
Branch: CSE (Artificial Intelligence)
Section: A
College: KIET Group of Institutions

## Architecture
React/Vite -> Nginx -> Express -> PostgreSQL

## Docker Images
localhost:5000/bookstore-backend:1.0
localhost:5000/bookstore-frontend:1.0

## Deployment
Build and push images using Dockerfiles, load into Kind, then apply non-empty Kubernetes manifests in order on a fresh cluster.

## URLs
Application: http://localhost:30080
Books API: http://localhost:30080/api/books
Metrics: http://localhost:30080/metrics
Prometheus: http://localhost:9090
Grafana: http://localhost:3001

## PromQL
sum(rate(http_requests_total[5m]))
sum by (status_code) (http_requests_total)
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore",container!="",container!="POD"}[5m]))
Queries measure request rate, status counts and CPU usage.

## Alert
5xx error rate above 5 percent for 2 minutes. Evaluation every minute. Minimum traffic 0.1 requests per second.

## Verification
kubectl get pods,svc,pvc -n bookstore
Dashboard JSON, alert configuration and Prometheus configuration are in prometheus/.
Verification output is in evidence/.
Local URLs require the running cluster and monitoring port-forwards.




## Pull Request
https://github.com/atindeRR/SSED-ESE-Set-A/pull/154

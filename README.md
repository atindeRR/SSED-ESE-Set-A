# Online Bookstore – Kubernetes Deployment and Monitoring

## Project Information

| Detail | Information |
|---|---|
| Student Name | Himanshu Singh |
| University Roll Number | 202401100300125 |
| Course | SSED (AI316B) |
| Project | Online Bookstore Deployment and Monitoring |
| Kubernetes Platform | Minikube |
| Repository | https://github.com/hs8840/SSED-ESE-Set-A |
| Pull Request | https://github.com/atindeRR/SSED-ESE-Set-A/pull/175 |

## 1. Project Overview

This project deploys a full-stack Online Bookstore application using Docker and Kubernetes. It also implements application monitoring, visualization, and alerting using Prometheus and Grafana.

### Technology Stack

- Frontend: React and Vite
- Backend: Node.js and Express
- Database: PostgreSQL
- Containerization: Docker
- Orchestration: Kubernetes (Minikube)
- Monitoring: Prometheus
- Visualization and Alerting: Grafana
- Container metrics: cAdvisor

## 2. Docker Containerization

Separate Dockerfiles are provided for the frontend and backend.

Local Docker image names:

- `bookstore-frontend:1.0`
- `bookstore-backend:1.0`

The frontend uses a multi-stage build, while the backend uses a Node.js image.

**Note:** Docker Hub image links should be added after publishing the images to an accessible registry.

## 3. Kubernetes Deployment

All application resources are deployed in the `bookstore` namespace.

### Kubernetes resources

- Namespace
- Frontend Deployment and NodePort Service
- Backend Deployment and ClusterIP Service
- PostgreSQL Deployment and ClusterIP Service
- ConfigMap and Secret
- PostgreSQL PersistentVolumeClaim
- Prometheus Deployment and Service
- Grafana Deployment and Service

### Deployment verification

```bash
kubectl get pods -n bookstore
kubectl get services -n bookstore
kubectl get pvc -n bookstore
```

Backend health endpoint: `/health`

Backend metrics endpoint: `/metrics`

## 4. Application Access

The frontend is exposed using a Kubernetes NodePort Service.

```bash
minikube service frontend -n bookstore
```

Prometheus:

`http://localhost:9090`

Grafana:

`http://localhost:3001`

These monitoring URLs require their respective port-forward sessions to be running.

## 5. Prometheus Monitoring

Prometheus scrapes backend metrics from:

`backend.bookstore.svc.cluster.local:3000`

### PromQL Queries

**1. HTTP Request Rate**

```promql
sum(rate(http_requests_total[5m]))
```

Calculates the overall HTTP request rate over five minutes.

**2. HTTP Requests by Status Code**

```promql
sum by (status_code) (http_requests_total)
```

Groups HTTP requests according to their response status codes.

**3. Container CPU Usage**

```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```

Measures CPU usage by containers in the bookstore namespace.

## 6. Grafana Dashboard

Dashboard name: **Online Bookstore Monitoring**

The dashboard includes:

1. HTTP Request Rate
2. HTTP Requests by Status Code
3. Backend CPU Usage
4. Backend Pod Availability

Grafana uses Prometheus as its data source.

## 7. Alerting

An alert rule named **High HTTP 5xx Error Rate** has been configured.

- Condition: HTTP 5xx error rate exceeds 5%.
- Minimum traffic condition: Helps prevent alerts when there is insufficient traffic.
- Evaluation interval: 1 minute.
- Pending period: 2 minutes.

The alert was tested using controlled HTTP requests that generated server errors.

## 8. Repository Structure

```text
SSED-ESE-Set-A/
├── backend/
│   ├── Dockerfile
│   └── src/
├── frontend/
│   ├── Dockerfile
│   └── src/
├── k8s/
│   ├── 00-namespace.yaml
│   ├── 01-configmap.yaml
│   ├── 02-secret.yaml
│   ├── 03-database-pvc.yaml
│   ├── 04-database.yaml
│   ├── 05-backend.yaml
│   ├── 06-frontend.yaml
│   ├── 09-prometheus.yaml
│   └── 10-grafana.yaml
└── prometheus/
    └── prometheus.yml
```

## 9. GitHub Submission

- Forked repository: https://github.com/hs8840/SSED-ESE-Set-A
- Pull Request: https://github.com/atindeRR/SSED-ESE-Set-A/pull/175

The project changes have been committed and pushed to the forked repository. The pull request has been created against the original repository.

## 10. Evidence and Screenshots

Include screenshots showing:

- Running Kubernetes Pods and Services.
- Bound PostgreSQL PVC.
- Successful frontend application access.
- Prometheus backend target showing UP.
- PromQL query results.
- Grafana dashboard and its four panels.
- Configured HTTP 5xx alert rule and its firing state.

---

**Project:** Online Bookstore – Kubernetes Deployment and Monitoring  
**Student:** Himanshu Singh  
**University Roll Number:** 202401100300125  
**Course:** SSED (AI316B)
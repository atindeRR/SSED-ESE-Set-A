# Set A – Online Bookstore Kubernetes Deployment and Monitoring

## Student Details
- **Name:** Rudransh Mishra
- **University Roll Number:** 2400291520204
- **Subject:** SSED (AI316B)
- **Project:** Deployment of Fullstack Applications in Kubernetes

## Submission Links
- **GitHub Repository:** https://github.com/Rudranxh2007/SSED-ESE-Set-A
- **Pull Request:** https://github.com/atindeRR/SSED-ESE-Set-A/pull/242

## 1. Project Overview
This project demonstrates the containerization, deployment, and monitoring of a full-stack Online Bookstore application using Docker and Kubernetes.

### Technology Stack
- Frontend: React, Vite, Nginx
- Backend: Node.js, Express
- Database: PostgreSQL
- Containerization: Docker
- Orchestration: Kubernetes using Kind
- Monitoring: Prometheus
- Visualization and Alerting: Grafana

## 2. Application Architecture
The application consists of:
- React frontend served through Nginx
- Node.js backend exposing REST API endpoints
- PostgreSQL database deployed with persistent storage
- Kubernetes Deployments and Services for application components
- Prometheus for backend metrics collection
- Grafana for dashboard visualization and alerting

## 3. Docker Images
- Backend: `rudransh8810/bookstore-api:1.0`
- Frontend: `rudransh8810/bookstore-frontend:1.1`

## 4. Kubernetes Deployment

### Prerequisites
- Docker Desktop
- kubectl
- Kind
- Git

### Create or Start the Kind Cluster
If the cluster does not already exist:

```bash
kind create cluster --name ssed
```

Verify cluster status:

```bash
kubectl cluster-info
kubectl get nodes
```

### Deploy the Application

```bash
kubectl apply -f k8s/01-configmap.yaml
kubectl apply -f k8s/02-secret.yaml
kubectl apply -f k8s/03-database-pvc.yaml
kubectl apply -f k8s/04-database.yaml
kubectl apply -f k8s/05-backend.yaml
kubectl apply -f k8s/06-frontend.yaml
kubectl apply -f k8s/07-ingress.yaml
kubectl apply -f k8s/08-hpa.yaml
```

### Verify Deployment

```bash
kubectl get pods -n bookstore
kubectl get deployments -n bookstore
kubectl get services -n bookstore
kubectl get pvc -n bookstore
kubectl get ingress -n bookstore
kubectl get hpa -n bookstore
```

## 5. Application Access

### Frontend
Start port forwarding:

```bash
kubectl port-forward svc/bookstore-frontend 8090:80 -n bookstore
```

Open:

`http://localhost:8090`

### Backend Health
Start backend port forwarding:

```bash
kubectl port-forward svc/bookstore-backend 3102:3000 -n bookstore
```

Health endpoint:

`http://localhost:3102/health`

### Books API
`http://localhost:3102/api/books`

### Metrics Endpoint
`http://localhost:3102/metrics`

## 6. Prometheus Monitoring

Prometheus is configured to scrape application metrics from the backend `/metrics` endpoint.

### Prometheus Access
`http://localhost:9091`

### Example PromQL Queries

HTTP request rate:

```promql
sum(rate(http_requests_total[1m]))
```

HTTP status code distribution:

```promql
sum by (status_code) (http_requests_total)
```

Backend process CPU usage rate:

```promql
rate(process_cpu_seconds_total{app="bookstore"}[1m])
```

Backend monitoring target availability:

```promql
up{job="bookstore-backend"}
```

## 7. Grafana Dashboard and Alerting

### Grafana Access
`http://localhost:3003`

Dashboard Name:

**Online Bookstore Monitoring**

Dashboard panels include:
- HTTP Request Rate
- HTTP Status Codes
- Backend CPU Usage
- Backend Monitoring Target Availability

### Alert Rule
Alert Name: `BookstoreHigh5xxErrorRate`

The alert is configured to detect a 5xx error rate exceeding 5% for a 2-minute pending period.

The exported dashboard JSON is included in:

`evidence/grafana/`

## 8. Verification Steps
Successful deployment and monitoring were verified through:
- Kubernetes pods running and ready
- Frontend application loading in the browser
- Backend health endpoint returning a healthy response
- Books API returning book data
- Demo order endpoint returning a successful response
- Backend Prometheus metrics endpoint exposing application metrics
- Prometheus scraping backend metrics
- Grafana dashboard panels displaying monitoring data
- Grafana alert rule created and saved

## 9. Evidence
Deployment and monitoring screenshots should be included in the `evidence/` directory.

Suggested evidence:
- Kubernetes pods and deployments running
- Frontend application in browser
- Backend health endpoint
- Books API response
- Demo order API response
- Prometheus metrics endpoint
- Prometheus target status
- Grafana dashboard
- Grafana alert rule
- Kubernetes PVC, Ingress, and HPA resources

## 10. Cleanup
To remove the application namespace after evaluation:

```bash
kubectl delete namespace bookstore
```

This removes the namespace-scoped Kubernetes resources. Persistent storage cleanup and separately created monitoring containers should be checked independently.

---
**Project Submission – SSED AI316B Set A**

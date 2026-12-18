# Online Bookstore – Docker, Kubernetes & Monitoring

**Course:** Software Systems and DevOps Engineering (AI316B)  
**Practical:** ESE – Set A  
**Project:** Deployment and Monitoring of an Online Bookstore

| Detail | Information |
|---|---|
| Student Name | Prateek Baliyan |
| University Roll Number | 240029152016 |
| Repository | [SSED-ESE-Set-A](https://github.com/Prateekbaliyan/SSED-ESE-Set-A) |
| Container Registry | Docker Hub |
| Kubernetes Platform | Minikube |
| Monitoring | Prometheus and Grafana |

---

## 1. Project Overview

This project demonstrates the containerization, deployment, and monitoring of a full-stack Online Bookstore application using Docker and Kubernetes.

The application allows users to view a catalogue of books and submit demo orders. Its infrastructure is monitored using Prometheus and Grafana to observe HTTP requests, application errors, and service health.

### Technology Stack

- Frontend: React.js and Vite
- Backend: Node.js and Express.js
- Database: PostgreSQL
- Containerization: Docker
- Orchestration: Kubernetes and Minikube
- Metrics collection: Prometheus
- Monitoring dashboards and alerting: Grafana

---

# 2. Q1 – Docker Containerization and Kubernetes Deployment

## 2.1 Application Architecture

The application consists of three main components:

1. Frontend – React application served using Nginx.
2. Backend – Node.js/Express REST API.
3. Database – PostgreSQL for persistent book and application data.

The frontend communicates with the backend through Kubernetes Services. The backend connects to PostgreSQL using Kubernetes service DNS.

## 2.2 Docker Containerization

Separate Dockerfiles were created for the frontend and backend.

The frontend uses a multi-stage Docker build:
- React application is built using Node.js.
- Production build is served through Nginx.

The backend uses a Node.js Alpine image and installs production dependencies.

### Docker Hub Images

**Backend Image**

`prateekbaliyan25/ssed-bookstore-backend:latest`

**Frontend Image**

`prateekbaliyan25/ssed-bookstore-frontend:latest`

Docker Hub repositories:

- https://hub.docker.com/r/prateekbaliyan25/ssed-bookstore-backend
- https://hub.docker.com/r/prateekbaliyan25/ssed-bookstore-frontend

## 2.3 Kubernetes Resources

A Kubernetes namespace named `bookstore` was created.

The following resources were configured:

| Resource | Name / Purpose |
|---|---|
| Namespace | bookstore |
| ConfigMap | bookstore-config |
| Secret | bookstore-secret |
| PVC | postgres-pvc |
| Database Deployment | postgres |
| Backend Deployment | backend |
| Frontend Deployment | frontend |
| Backend Service | backend |
| Frontend Service | frontend |
| Database Service | postgres |
| Ingress | bookstore-ingress |
| Horizontal Pod Autoscaler | backend-hpa |

### Important Kubernetes configurations

- Frontend and backend Deployments use two replicas each.
- PostgreSQL uses one replica.
- ClusterIP Services provide internal communication.
- ConfigMap stores non-sensitive configuration.
- Secret stores database credentials.
- PersistentVolumeClaim provides PostgreSQL data storage.
- CPU and memory requests and limits are defined.
- Backend readiness and liveness probes use the `/health` endpoint.
- Horizontal Pod Autoscaler is configured for backend CPU utilization.

## 2.4 Deployment Commands

Apply the Kubernetes configuration files in sequence:

```bash
kubectl apply -f k8s/00-namespace.yaml
kubectl apply -f k8s/01-configmap.yaml
kubectl apply -f k8s/02-secret.yaml
kubectl apply -f k8s/03-database.pvc.yaml
kubectl apply -f k8s/04-database.yaml
kubectl apply -f k8s/05-backend.yaml
kubectl apply -f k8s/06-frontend.yaml
kubectl apply -f k8s/07-ingress.yaml
kubectl apply -f k8s/08-hpa.yaml
```

The Prometheus and Grafana configuration files are also provided in the `k8s` directory.

## 2.5 Application Access

For local testing, use port forwarding:

```bash
kubectl port-forward svc/frontend 8081:80 -n bookstore
```

Application URL:

`http://localhost:8081`

Backend health endpoint:

`http://localhost:3001/health`

Backend API:

`http://localhost:3001/api/books`

The backend port-forward command, when required, is:

```bash
kubectl port-forward svc/backend 3001:3000 -n bookstore
```

The port-forward terminal must remain open during testing.

## 2.6 Q1 Verification

Run the following commands to verify the deployment:

```bash
kubectl get pods -n bookstore
kubectl get deployments -n bookstore
kubectl get services -n bookstore
kubectl get pvc -n bookstore
kubectl get ingress -n bookstore
kubectl get hpa -n bookstore
```

The frontend, backend, and PostgreSQL Pods should be in the Running and Ready state.

---

# 3. Q2 – Monitoring, Dashboarding and Alerting

## 3.1 Backend Metrics

The Node.js backend uses the `prom-client` library to expose Prometheus-compatible metrics.

Metrics endpoint:

`/metrics`

The backend provides:
- HTTP request counter.
- HTTP method and route labels.
- HTTP status code labels.
- Default Node.js process metrics.

Health endpoint:

`/health`

## 3.2 Prometheus Configuration

Prometheus is deployed in the `bookstore` namespace.

Configuration file:

`prometheus/prometheus.yml`

Prometheus scrapes backend metrics through the Kubernetes Service DNS:

`backend.bookstore.svc.cluster.local:3000`

Prometheus also scrapes its own metrics.

Prometheus UI:

`http://localhost:9090`

Target verification:

`http://localhost:9090/targets`

The backend scrape target was verified as **UP**.

## 3.3 PromQL Queries and Interpretations

### Query 1 – HTTP Request Rate

```promql
sum(rate(http_requests_total[5m]))
```

**Interpretation:** Calculates the average number of HTTP requests processed per second over the last five minutes. This helps monitor incoming application traffic.

### Query 2 – HTTP Requests by Status Code

```promql
sum by (status_code) (http_requests_total)
```

**Interpretation:** Groups HTTP requests according to their response status codes, such as 200, 400, and 500. This helps identify successful requests and application errors.

### Query 3 – HTTP 5xx Error Rate

```promql
sum(rate(http_requests_total{status_code=~"5.."}[5m]))
```

**Interpretation:** Measures the rate of HTTP server-side errors. An increase in this metric may indicate backend failures or application problems.

## 3.4 Grafana Configuration

Grafana is deployed in the `bookstore` namespace and connected to Prometheus.

Prometheus datasource URL inside the Kubernetes cluster:

`http://prometheus.bookstore.svc.cluster.local:9090`

Grafana local access:

`http://localhost:3002`

The Grafana Service is exposed locally using:

```bash
kubectl port-forward svc/grafana 3002:3000 -n bookstore
```

A monitoring dashboard was created with the following visualizations:

1. Total HTTP Requests.
2. HTTP Requests Per Second.
3. HTTP 5xx Error Rate.
4. Requests by Status Code.

These panels provide an overview of application traffic and HTTP response behaviour.

## 3.5 Grafana Alerting

A Grafana-managed alert rule was configured.

| Setting | Configuration |
|---|---|
| Rule Name | HighHTTP5xxErrorRate |
| Metric | HTTP 5xx Error Rate |
| Threshold | Above 5% |
| Pending Period | 2 minutes |
| Evaluation Interval | 1 minute |
| Datasource | Prometheus |

Alert expression:

```promql
(
  sum(rate(http_requests_total{status_code=~"5.."}[5m]))
  /
  clamp_min(sum(rate(http_requests_total[5m])), 0.001)
) * 100
```

**Interpretation:** The expression calculates the percentage of HTTP 5xx responses relative to total HTTP requests. The alert condition is designed to detect elevated server-side error rates.

External email notification delivery is not configured.

---

# 4. Project Directory Structure

```text
SSED-ESE-Set-A/
│
├── backend/
│   ├── Dockerfile
│   └── src/
│
├── frontend/
│   ├── Dockerfile
│   ├── nginx.conf
│   └── src/
│
├── k8s/
│   ├── 00-namespace.yaml
│   ├── 01-configmap.yaml
│   ├── 02-secret.yaml
│   ├── 03-database.pvc.yaml
│   ├── 04-database.yaml
│   ├── 05-backend.yaml
│   ├── 06-frontend.yaml
│   ├── 07-ingress.yaml
│   ├── 08-hpa.yaml
│   ├── 09-prometheus.yaml
│   └── 10-grafana.yaml
│
├── prometheus/
│   └── prometheus.yml
│
├── screenshots/
│
├── .env.example
├── docker-compose.yml
└── README.md
```

---

# 5. Screenshots and Evidence

Screenshots demonstrating Docker image publication, Kubernetes deployment, Prometheus target verification, Grafana dashboards, and alert configuration are maintained in the project evidence folder.

Evidence includes:

- Docker Hub backend and frontend repositories.
- Kubernetes Pods, Deployments, and Services.
- PostgreSQL persistence configuration.
- Prometheus Targets showing the backend scrape status.
- Grafana dashboard visualizations.
- Grafana alert rule configuration.

---

# 6. Conclusion

This project demonstrates the deployment of a full-stack Online Bookstore using Docker and Kubernetes.

The application components were containerized, published to Docker Hub, and deployed in a Minikube Kubernetes cluster. Kubernetes resources were used for service discovery, configuration management, persistent storage, health checks, and scaling.

Prometheus was configured to collect backend metrics, while Grafana was used for monitoring dashboards and HTTP error alerting.

The project demonstrates the practical application of containerization, orchestration, monitoring, and observability concepts.

---

# 7. Submission Links

- **GitHub Fork:** https://github.com/Prateekbaliyan/SSED-ESE-Set-A
- **Pull Request:** [Add PR URL after creation]
- **Docker Hub Backend:** https://hub.docker.com/r/prateekbaliyan25/ssed-bookstore-backend
- **Docker Hub Frontend:** https://hub.docker.com/r/prateekbaliyan25/ssed-bookstore-frontend

**Note:** Replace the university roll number placeholder and add the final Pull Request URL before submission.

# Online Bookstore — Kubernetes Deployment and Monitoring

## 1. Project Overview

This project demonstrates the containerization, deployment, and monitoring of a full-stack Online Bookstore application using Docker and Kubernetes.

The application allows users to browse books and place demo orders. It uses PostgreSQL for data storage and Prometheus and Grafana for monitoring application performance.

## 2. Technology Stack

| Component | Technology |
|---|---|
| Frontend | React, Vite |
| Web Server | Nginx |
| Backend | Node.js, Express.js |
| Database | PostgreSQL |
| Containerization | Docker |
| Orchestration | Kubernetes (Kind) |
| Monitoring | Prometheus |
| Visualization | Grafana |
| Container Metrics | cAdvisor |

## 3. Application Architecture

The application follows a containerized microservice-based architecture.

- **Frontend:** Provides the user interface for browsing books and placing orders.
- **Backend:** Handles API requests, business logic, database communication, and application metrics.
- **PostgreSQL:** Stores book and order information.
- **Prometheus:** Collects application and container metrics.
- **Grafana:** Displays monitoring data through dashboards.
- **cAdvisor:** Exposes container resource usage metrics.

### Architecture Flow

```text
                 User
                  |
                  v
          React Frontend
             (Nginx)
                  |
                  v
          Node.js Backend
             (Express)
                  |
                  v
             PostgreSQL

          Monitoring Stack

          Backend /metrics
                  |
                  v
              Prometheus
                  ^
                  |
               cAdvisor
                  |
                  v
               Grafana
```

## 4. Docker Containerization

Separate Dockerfiles were created for the frontend and backend.

### Frontend Dockerfile

- Uses a multi-stage Docker build.
- Builds the React application using Node.js.
- Serves the production build using Nginx.

### Backend Dockerfile

- Uses Node.js Alpine as the base image.
- Installs production dependencies.
- Runs the application using a non-root user.

### Docker Images

The following images were built and pushed to Docker Hub:

| Component | Docker Image |
|---|---|
| Frontend | `aneka16/bookstore-frontend:v1` |
| Backend | `aneka16/bookstore-backend:v1` |

Docker Hub:

- [Frontend Image](https://hub.docker.com/r/aneka16/bookstore-frontend)
- [Backend Image](https://hub.docker.com/r/aneka16/bookstore-backend)

## 5. Kubernetes Deployment

The application is deployed using Kind Kubernetes cluster.

All application resources are created inside the `bookstore` namespace.

### Kubernetes Resources

| Resource | Purpose |
|---|---|
| Namespace | Isolates bookstore resources |
| Deployments | Manages frontend, backend and PostgreSQL Pods |
| Services | Enables internal communication |
| ConfigMap | Stores non-sensitive application configuration |
| Secret | Stores PostgreSQL credentials |
| PersistentVolumeClaim | Provides persistent database storage |
| DaemonSet | Runs cAdvisor on the Kubernetes node |

### Configuration Details

- Namespace: `bookstore`
- Frontend port: `80`
- Backend port: `3000`
- PostgreSQL port: `5432`
- Prometheus port: `9090`
- Grafana port: `3000`

The backend connects to PostgreSQL through Kubernetes Service DNS.

The PostgreSQL connection string is provided through an environment variable.

CPU and memory requests and limits are configured for frontend and backend containers.

Backend liveness and readiness probes use the `/health` endpoint.

### Deployment Commands

Create the Kubernetes cluster:

```bash
kind create cluster --name bookstore
kubectl config use-context kind-bookstore
```

Apply application manifests:

```bash
kubectl apply -f k8s/config.yaml
kubectl apply -f k8s/postgres.yaml
kubectl apply -f k8s/backend.yaml
kubectl apply -f k8s/frontend.yaml
```

Apply monitoring manifests:

```bash
kubectl apply -f k8s/prometheus.yaml
kubectl apply -f k8s/cadvisor.yaml
kubectl apply -f k8s/grafana.yaml
```

Verify the resources:

```bash
kubectl get pods -n bookstore
kubectl get services -n bookstore
kubectl get pvc -n bookstore
```

## 6. Application Access

The services are accessed using Kubernetes port-forwarding.

### Frontend

```bash
kubectl port-forward svc/frontend 8081:80 -n bookstore
```

Application URL: http://localhost:8081

### Prometheus

```bash
kubectl port-forward svc/prometheus 9090:9090 -n bookstore
```

Prometheus URL: http://localhost:9090

### Grafana

```bash
kubectl port-forward svc/grafana 3002:3000 -n bookstore
```

Grafana URL: http://localhost:3002

Keep the respective port-forward terminals running while accessing these URLs.

**Note:** These are local URLs and are accessible while the Kubernetes cluster and port-forward sessions are running.

## 7. Prometheus Monitoring

The backend exposes Prometheus-compatible metrics through the `/metrics` endpoint.

The backend uses the Prometheus client library to collect HTTP request counts and process metrics.

Prometheus is configured with the following scrape targets:

| Target | Endpoint |
|---|---|
| Backend | `backend:3000/metrics` |
| cAdvisor | `cadvisor:8080/metrics` |

Both targets were verified as UP in the Prometheus Targets page.

### PromQL Queries

**Query 1 — HTTP Request Rate**

```promql
sum(rate(http_requests_total[5m]))
```

Calculates the average number of HTTP requests per second over the last five minutes.

**Query 2 — HTTP Requests Grouped by Status Code**

```promql
sum by (status_code) (http_requests_total)
```

Groups HTTP requests according to their response status codes.

**Query 3 — Container CPU Usage**

The question paper provides the following query:

```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```

In the current Kind/cAdvisor environment, the available metrics do not expose the `namespace` and `container` labels. Therefore, the following adjusted query was tested successfully:

```promql
sum(rate(container_cpu_usage_seconds_total{job="cadvisor", id=~".*cri-containerd-.*"}[5m]))
```

This calculates CPU usage using the container ID labels exposed by cAdvisor.

## 8. Grafana Dashboard

A Grafana dashboard named **Online Bookstore Monitoring** was created.

Prometheus is configured as the Grafana data source.

The dashboard is designed to monitor:

1. HTTP Request Rate
2. HTTP Requests by Status Code
3. Backend CPU Usage
4. Backend Pod Availability

The exported dashboard JSON is included in the project repository:

`grafana-dashboard.json`

## 9. Alert Configuration

A Grafana alert rule was created with the name:

**Bookstore High HTTP 5xx Error Rate**

Configuration:

| Setting | Value |
|---|---|
| Alert condition | HTTP 5xx error rate above 5% |
| Pending period | 2 minutes |
| Evaluation interval | 1 minute |
| Folder | Online Bookstore |

The alert rule was successfully saved and its initial evaluation state was Normal.

A controlled alert-trigger demonstration has not yet been verified.

## 10. Verification

The following deployment and monitoring checks were performed:

- Kubernetes application Pods reached Running and Ready state.
- PostgreSQL PersistentVolumeClaim reached Bound state.
- Frontend application was accessed using port-forwarding.
- Backend health endpoint was configured.
- Backend metrics were exposed through `/metrics`.
- Prometheus successfully scraped the backend and cAdvisor targets.
- HTTP request-rate query returned data.
- HTTP status-code query returned data.
- cAdvisor exposed container CPU metrics successfully.
- Grafana Prometheus data source was configured.
- Grafana dashboard and alert rule were created.

## 11. Project Structure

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
│   ├── config.yaml
│   ├── postgres.yaml
│   ├── backend.yaml
│   ├── frontend.yaml
│   ├── prometheus.yaml
│   ├── grafana.yaml
│   └── cadvisor.yaml
│
├── prometheus/
│   └── prometheus.yml
│
├── grafana-dashboard.json
├── README.md
└── .gitignore
```

## 12. Author Details

| Particular | Details |
|---|---|
| Name | Aneka Srivastava |
| Class | CSE-AI |
| Section | A |
| University Roll Number | 202401100300040 |
| Project | Online Bookstore — Kubernetes Deployment and Monitoring |
| Course | SSED (AI316B) |

## 13. Repository and Submission Links

- **GitHub Repository:** [AnekaS16/SSED-ESE-Set-A](https://github.com/AnekaS16/SSED-ESE-Set-A)
- **Pull Request:** [PR #216 – Online Bookstore Deployment](https://github.com/atindeRR/SSED-ESE-Set-A/pull/216)

---

**Project:** Deployment and Monitoring of an Online Bookstore using Docker, Kubernetes, Prometheus and Grafana.

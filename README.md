# Online Bookstore — Kubernetes Deployment and Monitoring

## Student Details

- Name: Nitish Sablok
- University Roll Number: 2400291520163
- Course: AI316B - Software System Engineering and DevOps
- Examination: ESE - Set A

## 1. Project Overview

This project demonstrates the containerization, Kubernetes
deployment, monitoring, alerting and automatic scaling of
a full-stack Online Bookstore application.

The application allows users to browse books and place
demo orders through a REST API.

## 2. Technology Stack

| Component | Technology |
|---|---|
| Frontend | React, Vite, Nginx |
| Backend | Node.js, Express |
| Database | PostgreSQL |
| Containerization | Docker |
| Container Registry | Docker Hub |
| Orchestration | Kubernetes, Minikube |
| Ingress | Nginx Ingress Controller |
| Monitoring | Prometheus |
| Visualization | Grafana |
| Autoscaling | Horizontal Pod Autoscaler |
| Version Control | Git and GitHub |

## 3. Architecture

```mermaid
flowchart TD
    U[User] --> I[Nginx Ingress]
    I --> F[React Frontend]
    I --> B[Express Backend]
    F --> B
    B --> D[PostgreSQL]
    D --> V[Persistent Volume]
    P[Prometheus] --> B
    P --> K[Kubernetes cAdvisor]
    G[Grafana] --> P
    G --> A[Alert Rules]
    M[Metrics Server] --> H[HPA]
    H --> B
```

## 4. Docker Images

| Component | Image |
|---|---|
| Frontend | doomlok/bookstore-frontend:1.0.0 |
| Backend | doomlok/bookstore-backend:1.0.0 |

Docker Hub repositories:

- https://hub.docker.com/r/doomlok/bookstore-frontend
- https://hub.docker.com/r/doomlok/bookstore-backend

## 5. Prerequisites

- Docker Desktop
- Git
- Minikube
- kubectl

## 6. Build and Push Images

```bash
docker build -t doomlok/bookstore-frontend:1.0.0 ./frontend
docker build -t doomlok/bookstore-backend:1.0.0 ./backend

docker push doomlok/bookstore-frontend:1.0.0
docker push doomlok/bookstore-backend:1.0.0
```

## 7. Kubernetes Deployment

Clone the repository:

```bash
git clone https://github.com/Nitish3118/SSED-ESE-Set-A.git
cd SSED-ESE-Set-A
```

Start Minikube and enable required addons:

```bash
minikube start --driver=docker
minikube addons enable metrics-server
minikube addons enable ingress
```

Wait for the Ingress Controller:

```bash
kubectl rollout status deployment/ingress-nginx-controller \
-n ingress-nginx --timeout=300s
```

Deploy the application:

```bash
kubectl apply -f k8s/00-namespace.yaml
kubectl apply -f k8s/
```

Verify deployment:

```bash
kubectl get all -n bookstore
kubectl get pvc -n bookstore
kubectl get ingress -n bookstore
kubectl get hpa -n bookstore
```

## 8. Application and Monitoring URLs

Run each port-forward command in a separate terminal.

### Bookstore Application

```bash
kubectl port-forward svc/frontend 8090:80 -n bookstore
```

URL: http://localhost:8090

### Prometheus

```bash
kubectl port-forward svc/prometheus 9090:9090 -n bookstore
```

URL: http://localhost:9090

### Grafana

```bash
kubectl port-forward svc/grafana 3001:3000 -n bookstore
```

URL: http://localhost:3001

These URLs are local and require an active Kubernetes
cluster and port-forwarding sessions.

## 9. Ingress Routing

Configured hostname: bookstore.local

| Path | Destination |
|---|---|
| / | Frontend Service |
| /api | Backend Service |

On the Windows test environment, port 80 was occupied
by another Nginx service. Ingress routing was therefore
verified using controller port-forwarding.

```bash
kubectl port-forward -n ingress-nginx \
svc/ingress-nginx-controller 8181:80
```

Test routing:

```bash
curl -I -H "Host: bookstore.local" http://127.0.0.1:8181/
curl -H "Host: bookstore.local" http://127.0.0.1:8181/api/books
```

Both frontend and backend routing tests passed.

## 10. Application Verification

Retrieve the book catalogue:

```bash
curl -i http://localhost:8090/api/books
```

Expected result: HTTP 200 OK.

Place a demo order:

```bash
curl -i -X POST http://localhost:8090/api/orders \
-H "Content-Type: application/json" \
-d '{"bookIds":[1]}'
```

Expected result: HTTP 201 Created and Demo order accepted.

The catalogue and demo order functionality were also
successfully verified through the browser.

## 11. Kubernetes Configuration

The deployment includes:

- Dedicated bookstore namespace.
- Frontend, backend and PostgreSQL deployments.
- ClusterIP services for backend and database.
- NodePort and Ingress exposure for frontend.
- ConfigMap for non-sensitive configuration.
- Secret for database credentials.
- PostgreSQL Persistent Volume Claim of 1 GiB.
- CPU and memory requests and limits.
- Backend readiness and liveness probes.
- Kubernetes Service DNS communication.

The database PVC was verified in the Bound state.

## 12. Prometheus Monitoring

The backend uses the prom-client library to expose
HTTP request counters and default process metrics.

Verify the metrics endpoint:

```bash
kubectl port-forward svc/backend 3002:3000 -n bookstore
```

In another terminal:

```bash
curl http://localhost:3002/metrics
```

Prometheus targets verified:

- bookstore-backend: UP
- kubernetes-cadvisor: UP

### Query 1 - HTTP Request Rate

```promql
sum(rate(http_requests_total[5m]))
```

Measures the average number of HTTP requests per second
over the previous five minutes.

### Query 2 - HTTP Requests by Status Code

```promql
sum by (status_code) (http_requests_total)
```

Groups recorded HTTP requests by their response status
codes, such as 200, 201 and 500.

### Query 3 - Container CPU Usage

```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore",container!="",container!="POD"}[5m]))
```

Measures aggregate container CPU consumption in the
bookstore namespace, expressed in CPU cores.

All three queries were executed successfully.

## 13. Grafana Dashboard

Dashboard name: Online Bookstore Monitoring

The dashboard contains four panels:

1. HTTP Request Rate
2. HTTP Requests by Status Code
3. Backend CPU Usage
4. Backend Availability

Backend availability is measured using the Prometheus
scrape status as an availability indicator.

Dashboard export:

grafana/bookstore-dashboard.json

To reproduce the dashboard, configure a Prometheus
data source with UID prometheus and URL:

http://prometheus:9090

Import the exported dashboard JSON through Grafana.

## 14. Grafana Alerting

Alert configuration:

grafana/alerts-rules.yml

### High HTTP 5xx Error Rate

- Threshold: Above 5 percent
- Pending period: 2 minutes
- Evaluation interval: 1 minute

```promql
(
  sum(rate(http_requests_total{status_code=~"5.."}[5m]))
  or vector(0)
)
/
clamp_min(sum(rate(http_requests_total[5m])), 0.001)
* 100
```

The denominator is clamped to avoid division by zero.
The zero-vector fallback handles missing 5xx series
when other request metrics are available.

### Backend Down Alert

```promql
up{job="bookstore-backend"}
```

- Threshold: Below 1
- Pending period: 1 minute
- Evaluation interval: 1 minute

### Alert Testing

The Backend Down Alert was tested by temporarily
scaling the backend deployment to zero before HPA
was enabled.

The HTTP 5xx alert was tested by sending invalid
book price values to the backend API.

Both alerts transitioned through Pending and Firing
states and subsequently recovered to Normal.

External email delivery was not required or verified.

For reproduction, provision the exported alert YAML
through Grafana's alerting provisioning directory,
using the matching Prometheus data source UID.

## 15. Horizontal Pod Autoscaling

An additional CPU-based HPA was implemented.

| Parameter | Value |
|---|---|
| Minimum replicas | 1 |
| Maximum replicas | 5 |
| CPU utilization target | 50% |
| Initial CPU utilization | 8% |
| Observed high-load utilization | 207% |
| Final CPU utilization | 7% |

Autoscaling was verified by generating concurrent
HTTP requests using a temporary BusyBox pod.

Observed scaling sequence:

1 replica -> 3 replicas -> 5 replicas -> 1 replica

The load generator was deleted after testing.

Both automatic scale-up and scale-down were successful.

## 16. Final Verification Results

| Test | Result |
|---|---|
| Docker image builds and registry push | Passed |
| Kubernetes deployments | Passed |
| PostgreSQL PVC | Bound |
| Book catalogue API | HTTP 200 |
| Demo order API | HTTP 201 |
| Browser application testing | Passed |
| Ingress frontend routing | Passed |
| Ingress backend routing | Passed |
| Prometheus targets | UP |
| Three PromQL queries | Passed |
| Grafana dashboard | Four panels |
| Backend Down Alert | Passed |
| HTTP 5xx Alert | Passed |
| HPA scale-up | Passed |
| HPA scale-down | Passed |

At final verification, all five application and
monitoring pods were Running and Ready with zero
restarts.

## 17. Repository Structure

```text
SSED-ESE-Set-A/
├── backend/
├── frontend/
├── grafana/
│   ├── alerts-rules.yml
│   └── bookstore-dashboard.json
├── k8s/
├── prometheus/
│   └── prometheus.yml
├── docker-compose.yml
├── QUESTION_PAPER.md
└── README.md
```

## 18. Conclusion

The Online Bookstore application was successfully
containerized, deployed on Kubernetes, monitored
through Prometheus and visualized using Grafana.

Alerting and automatic horizontal scaling were
demonstrated through controlled functional tests.

## 19. Submission

GitHub Repository:
https://github.com/Nitish3118/SSED-ESE-Set-A

Developer: Nitish Sablok

University Roll Number: 2400291520163

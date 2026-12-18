# Online Bookstore – Kubernetes Deployment and Monitoring

## Student Details

| Particular | Details |
|---|---|
| Name | Arpit Choudhary |
| University Roll Number | 2400291520066 |
| Branch | CSE (Artificial Intelligence) |
| Section | A |
| Subject | SSED (AI316B) |
| Question Paper | Set A |

## 1. Project Overview

The Campus Bookstore is a full-stack application deployed on
Kubernetes with containerized frontend, backend and PostgreSQL
database services. Prometheus collects application and container
metrics, while Grafana provides visualization and alerting.

## 2. Technology Stack

- Frontend – React, Vite and Nginx
- Backend – Node.js and Express
- Database – PostgreSQL 16
- Containerization – Docker
- Orchestration – Kubernetes (Kind)
- Monitoring – Prometheus
- Visualization and Alerting – Grafana
- Environment – Ubuntu 22.04, WSL2

## 3. Docker Images

| Component | Image |
|---|---|
| Frontend | arpit66choudhary/bookstore-frontend:1.0 |
| Backend | arpit66choudhary/bookstore-backend:1.0 |

- [Frontend Docker Hub](https://hub.docker.com/r/arpit66choudhary/bookstore-frontend)
- [Backend Docker Hub](https://hub.docker.com/r/arpit66choudhary/bookstore-backend)

## 4. Kubernetes Deployment

Cluster name – bookstore

Namespace – bookstore

| Resource | Configuration |
|---|---|
| Frontend | Deployment and NodePort |
| Backend | Deployment and ClusterIP |
| PostgreSQL | Deployment and ClusterIP |
| ConfigMap | settings |
| Secret | db-login |
| Persistent Volume Claim | books-data, 1Gi |
| Health probes | /health |
| Monitoring | Prometheus and Grafana |

CPU and memory requests and limits are configured for the
frontend and backend. PostgreSQL uses persistent storage.
The backend connects to PostgreSQL using Kubernetes Service DNS.

## 5. Setup Instructions

Prerequisites include Docker, Kind, kubectl and Git.

### Clone Repository

```bash
git clone https://github.com/Arpit11-svg/SSED-ESE-Set-A.git
cd SSED-ESE-Set-A
```

### Build Docker Images

```bash
docker build -t arpit66choudhary/bookstore-backend:1.0 backend
docker build -t arpit66choudhary/bookstore-frontend:1.0 frontend
```

### Create Kubernetes Cluster

```bash
kind create cluster --name bookstore --wait 120s
kubectl get nodes
```

### Deploy Application

```bash
kubectl apply -f k8s/00-namespace.yaml
kubectl apply -f k8s/01-configmap.yaml
kubectl apply -f k8s/02-secret.yaml
kubectl apply -f k8s/03-database-pvc.yaml
kubectl apply -f k8s/04-database.yaml
kubectl rollout status deployment/postgres -n bookstore
kubectl apply -f k8s/05-backend.yaml
kubectl apply -f k8s/06-frontend.yaml
```

### Configure Monitoring

```bash
kubectl apply -f k8s/monitoring.yaml
```

### Verify Deployment

```bash
kubectl get pods,svc,pvc,configmap,secret -n bookstore
kubectl logs deployment/backend -n bookstore
```

### Access Services

Run each command in a separate terminal.

```bash
kubectl port-forward svc/frontend 8080:80 -n bookstore
kubectl port-forward svc/backend 3001:3000 -n bookstore
kubectl port-forward svc/prometheus 9090:9090 -n bookstore
kubectl port-forward svc/grafana 3002:3000 -n bookstore
```

## 6. Application URLs

| Service | Local URL |
|---|---|
| Bookstore | http://localhost:8080 |
| Books API | http://localhost:8080/api/books |
| Backend Health | http://localhost:3001/health |
| Metrics | http://localhost:8080/metrics |
| Prometheus | http://localhost:9090 |
| Prometheus Targets | http://localhost:9090/targets |
| Grafana | http://localhost:3002 |
| Dashboard | http://localhost:3002/d/bookstore |
| Alert Rules | http://localhost:3002/alerting/list |

These URLs are accessible locally while port forwarding is active.

## 7. Application Verification

- Successfully retrieved the book catalogue.
- Successfully submitted demo orders with HTTP 201.
- Verified PostgreSQL connectivity.
- Verified all five Kubernetes pods were Running.
- Verified the PostgreSQL PVC was Bound.
- Verified backend metrics availability.

The starter application's demo order endpoint returns an
acknowledgement without persisting orders.

## 8. Prometheus Monitoring

Prometheus collects backend application metrics and Kubernetes
container metrics through cAdvisor.

| Scrape Target | Verified Status |
|---|---|
| bookstore | UP |
| cadvisor | UP |

### Query 1 – HTTP Request Rate

```promql
sum(rate(http_requests_total[5m]))
```

Calculates the average HTTP requests per second over five minutes.

### Query 2 – HTTP Requests by Status Code

```promql
sum by (status_code) (http_requests_total)
```

Groups cumulative HTTP requests according to response status code.

### Query 3 – Container CPU Usage

```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```

Calculates total container CPU consumption in CPU cores
within the bookstore namespace.

## 9. Grafana Dashboard

Dashboard name – Online Bookstore Monitoring

The dashboard contains four panels.

1. HTTP request rate.
2. HTTP requests grouped by status code.
3. Backend CPU usage.
4. Backend scrape availability.

The availability panel uses Prometheus scrape status as
a proxy for backend availability.

[Exported Grafana Dashboard](grafana/bookstore-dashboard.json)

## 10. Alert Configuration

| Parameter | Configuration |
|---|---|
| Rule | Bookstore HTTP 5xx above 5 percent |
| Threshold | Greater than 5% |
| Evaluation interval | 30 seconds |
| Pending period | 2 minutes |
| Minimum traffic | 0.1 requests/second |
| Data source | Prometheus |
| Verification status | Firing successfully demonstrated |

Controlled HTTP 500 responses were generated using invalid
numeric input against the local books API.

The observed five-minute HTTP error rate reached approximately
68.12%. Grafana successfully triggered the alert after the
configured pending period.

[Alert Configuration](grafana/alerting.yaml)

## 11. Deployment Troubleshooting

Docker Hub returned HTTP 429 during Kubernetes image pulls.
Images were downloaded through authenticated Docker and
imported directly into the Kind node.

Example for an AMD64 environment:

```bash
docker pull postgres:16-alpine
docker save --platform linux/amd64 postgres:16-alpine | docker exec -i bookstore-control-plane ctr -n k8s.io images import --platform linux/amd64 -
```

The same method was used for the remaining required images.

The Grafana evaluation interval was adjusted to 30 seconds
to satisfy its scheduler requirements.

## 12. Submission Evidence

- [Deployment and monitoring screenshots](evidence/screenshots/)
- [Backend image push evidence](evidence/push-backend.txt)
- [Frontend image push evidence](evidence/push-frontend.txt)
- [Kubernetes manifests](k8s/)
- [Prometheus configuration](prometheus/prometheus.yml)
- [PromQL queries](prometheus/queries.txt)
- [Grafana dashboard export](grafana/bookstore-dashboard.json)
- [Grafana alert configuration](grafana/alerting.yaml)

## 13. Conclusion

The Online Bookstore was successfully containerized, deployed
and monitored using Kubernetes, Prometheus and Grafana.
Application connectivity, persistent storage, metrics collection,
dashboard visualization and HTTP error alerting were verified.

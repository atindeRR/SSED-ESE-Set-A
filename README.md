# Online Bookstore — Kubernetes Deployment and Monitoring

**Name:** Pratham Mishra  
**Roll No.:** 2400291520179  
**Section:** C  
**Branch:** CSE-AI  
**Set:** SSES-ESE-Set-1

## 1. Project Overview

This project deploys a React/Vite frontend, Node.js/Express backend and PostgreSQL database on Minikube using Docker and Kubernetes. Prometheus collects application and container metrics, while Grafana provides monitoring dashboards.

## 2. Repository and Submission Links

- **Fork:** https://github.com/pratham19092006/SSED-ESE-Set-A
- **Pull Request:** https://github.com/atindeRR/SSED-ESE-Set-A/pull/203
- **Frontend Docker Hub:** https://hub.docker.com/r/prathamm1124/bookstore-frontend
- **Backend Docker Hub:** https://hub.docker.com/r/prathamm1124/bookstore-backend

## 3. Technology Stack

- React, Vite and Nginx
- Node.js and Express
- PostgreSQL 16
- Docker and Kubernetes
- Minikube
- Prometheus and Grafana

## 4. Docker Images

- `prathamm1124/bookstore-frontend:v1`
- `prathamm1124/bookstore-backend:v1`

The frontend uses a multi-stage Docker build. The backend uses a Node.js Alpine image.

## 5. Prerequisites and Setup

Install Docker Desktop, kubectl and Minikube. Clone the repository:

```bash
git clone https://github.com/pratham19092006/SSED-ESE-Set-A.git
cd SSED-ESE-Set-A
minikube start --driver=docker
```

## 6. Kubernetes Deployment

Apply the application manifests:

```bash
kubectl apply -f k8s/00-namespace.yaml
kubectl apply -f k8s/01-configmap.yaml
kubectl apply -f k8s/02-secret.yaml
kubectl apply -f k8s/03-database-pvc.yaml
kubectl apply -f k8s/04-database.yaml
kubectl apply -f k8s/05-backend.yaml
kubectl apply -f k8s/06-frontend.yaml
kubectl apply -f k8s/07-ingress.yaml
kubectl apply -f k8s/08-hpa.yaml
```

Enable the required Minikube addons:

```bash
minikube addons enable ingress
minikube addons enable metrics-server
```

Apply monitoring resources:

```bash
kubectl apply -f k8s/11-prometheus-rbac.yaml
kubectl apply -f k8s/09-prometheus.yaml
kubectl apply -f k8s/10-grafana.yaml
```

Configure Prometheus:

```bash
kubectl create configmap prometheus-config -n bookstore --from-file=prometheus.yml=prometheus/prometheus.yml --from-file=alerts.yml=prometheus/alerts.yml --dry-run=client -o yaml | kubectl apply -f -

kubectl rollout restart deployment/prometheus -n bookstore
```

Check deployments:

```bash
kubectl get pods -n bookstore
kubectl get deployments -n bookstore
kubectl get services -n bookstore
kubectl get pvc -n bookstore
```

## 7. Application and Monitoring URLs

Run each port-forward command in a separate terminal and keep it running.

| Service | URL | Command |
|---|---|---|
| Frontend | http://localhost:8080 | `kubectl port-forward svc/frontend 8080:80 -n bookstore` |
| Backend | http://localhost:3000 | `kubectl port-forward svc/backend 3000:3000 -n bookstore` |
| Prometheus | http://localhost:9090 | `kubectl port-forward svc/prometheus 9090:9090 -n bookstore` |
| Grafana | http://localhost:3001 | `kubectl port-forward svc/grafana 3001:3000 -n bookstore` |

Grafana login configured for this deployment:

- Username: `admin`
- Password: `admin`

## 8. Application Verification

Check Kubernetes resources:

```bash
kubectl get pods -n bookstore
kubectl get deployments -n bookstore
kubectl get svc -n bookstore
kubectl get pvc -n bookstore
kubectl get ingress -n bookstore
kubectl get hpa -n bookstore
```

Verify backend endpoints:

```bash
curl http://localhost:3000/health
curl http://localhost:3000/api/books
curl http://localhost:3000/metrics
```

The health endpoint should return an OK status. The books endpoint should return the catalogue. Open the frontend URL, verify that books are displayed, and place a demo order.

## 9. Prometheus Monitoring

Prometheus scrapes the backend Service and container metrics.

Open:

http://localhost:9090/targets

Verify the Prometheus and bookstore backend targets.

### Query 1 — HTTP Request Rate

```promql
sum(rate(http_requests_total[5m]))
```

### Query 2 — HTTP Requests by Status Code

```promql
sum by (status_code) (http_requests_total)
```

### Query 3 — Container CPU Usage

```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```

Backend process CPU can also be inspected with:

```promql
rate(process_cpu_seconds_total[5m])
```

## 10. Grafana Dashboard

Open:

http://localhost:3001

Prometheus data-source URL:

`http://prometheus.bookstore.svc.cluster.local:9090`

Dashboard name: **Online Bookstore Monitoring**

Dashboard panels:

1. HTTP Request Rate
2. Requests by Status Code
3. Backend Process CPU Usage
4. Backend Container CPU Usage

Dashboard export:

`grafana/dashboard.json`

## 11. Alerting

Prometheus alert rule:

`HighHTTP5xxErrorRate`

The rule detects HTTP 5xx responses exceeding 5% of total requests for two minutes. A minimum request-rate condition prevents false alerts when there is no traffic.

Alert configuration:

`prometheus/alerts.yml`

View rules:

http://localhost:9090/alerts

## 12. Repository Structure

```text
backend/
  Dockerfile
  src/

frontend/
  Dockerfile
  nginx.conf
  src/

grafana/
  dashboard.json

k8s/
  00-namespace.yaml
  01-configmap.yaml
  02-secret.yaml
  03-database-pvc.yaml
  04-database.yaml
  05-backend.yaml
  06-frontend.yaml
  07-ingress.yaml
  08-hpa.yaml
  09-prometheus.yaml
  10-grafana.yaml
  11-prometheus-rbac.yaml

prometheus/
  prometheus.yml
  alerts.yml

README.md
```

## 13. Useful Troubleshooting Commands

```bash
kubectl describe pods -n bookstore
kubectl logs deployment/backend -n bookstore
kubectl logs deployment/prometheus -n bookstore
kubectl logs deployment/grafana -n bookstore
kubectl top nodes
kubectl top pods -n bookstore
```

## 14. Final Submission

- Forked repository: https://github.com/pratham19092006/SSED-ESE-Set-A
- Pull Request: https://github.com/atindeRR/SSED-ESE-Set-A/pull/203
- Frontend image: https://hub.docker.com/r/prathamm1124/bookstore-frontend
- Backend image: https://hub.docker.com/r/prathamm1124/bookstore-backend

The repository contains the application source code, Dockerfiles, Kubernetes manifests, Prometheus configuration, alert rules and Grafana dashboard export. Deployment screenshots and verification evidence are included in the Moodle report.

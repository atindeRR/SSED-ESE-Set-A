# SSED ESE Set A (AI316B)

## Practical Examination Report

**Student name:** [ADD STUDENT NAME]

**University roll number:** [ADD UNIVERSITY ROLL NUMBER]

**Subject:** SSED (AI316B)

**Examination:** ESE Set A

**Project:** Online Bookstore Deployment and Monitoring

**Repository:** https://github.com/akull07/SSED-ESE-Set-A

**Submission target:** https://github.com/atindeRR/SSED-ESE-Set-A

---

## 1. Abstract

This project deploys an existing Online Bookstore application consisting of a React and Vite frontend, a Node.js and Express backend, and PostgreSQL. Docker containerization, Docker Compose, Kubernetes, Prometheus, Grafana, and provisioned Grafana alerting were implemented. The runtime was verified using Docker Desktop and a Minikube Kubernetes cluster.

## 2. Objectives

- Containerize the frontend and backend.
- Deploy application workloads and PostgreSQL in Kubernetes.
- Persist PostgreSQL data using a PersistentVolumeClaim.
- Expose application and monitoring services.
- Instrument and scrape backend HTTP metrics.
- Display application and container monitoring in Grafana.
- Demonstrate a 5xx alert under controlled test traffic.

## 3. Technology Stack

- React 18 and Vite
- Node.js 20
- Express
- PostgreSQL 16
- Nginx
- Docker and Docker Compose
- Kubernetes and Minikube
- Prometheus
- Grafana
- Prometheus `prom-client`

## 4. System Architecture

The browser connects to the frontend Nginx service. The frontend proxies `/api` and `/metrics` requests to the backend ClusterIP Service. The backend connects to PostgreSQL by Kubernetes DNS at `postgres.bookstore.svc.cluster.local:5432`. Prometheus discovers and scrapes the backend Service. Grafana uses Prometheus as a provisioned datasource.

## 5. Docker Containerization

### Frontend

[frontend/Dockerfile](/D:/SSED-ESE-Set-A/frontend/Dockerfile) uses a Node build stage and an Nginx runtime stage. [frontend/nginx.conf](/D:/SSED-ESE-Set-A/frontend/nginx.conf) forwards API and metrics traffic to the backend.

### Backend

[backend/Dockerfile](/D:/SSED-ESE-Set-A/backend/Dockerfile) installs production dependencies and runs the Express server with Node 20.

### Images

- `docker.io/akull07/bookstore-backend:latest`
- `docker.io/akull07/bookstore-frontend:latest`

Both images were built locally and pushed successfully to Docker Hub. Local image IDs were:

- Backend: `sha256:a616b608340a9a4bce43e0dd24d48c4b` (initial verified build)
- Frontend: `sha256:20179b401fa0f0ad5fc7a1156192450d8f76ba96f6`

## 6. Kubernetes Deployment

The application resources use the `bookstore` namespace.

| Resource | Implementation |
|---|---|
| Namespace | `k8s/00-namespace.yaml` |
| ConfigMap | `k8s/01-configmap.yaml` |
| Secret template | `k8s/02-secret.yaml` |
| PostgreSQL PVC | `k8s/03-database-pvc.yaml`, 1Gi |
| PostgreSQL | `k8s/04-database.yaml` |
| Backend | `k8s/05-backend.yaml` |
| Frontend | `k8s/06-frontend.yaml` |
| Frontend exposure | NodePort 30080 |
| Prometheus | `k8s/09-prometheus.yaml` |
| Monitoring RBAC | `k8s/10-monitoring-rbac.yaml` |
| Grafana | `k8s/11-grafana.yaml` |
| Provisioned dashboard | `k8s/12-grafana-dashboard.yaml` |

The backend has CPU and memory requests and limits. It uses `/health` for liveness and readiness probes. PostgreSQL storage is mounted at `/var/lib/postgresql/data`.

Verified runtime:

- Five application/monitoring Pods were `Running`.
- PostgreSQL PVC was `Bound`.
- Backend, frontend, Grafana and Prometheus Deployments were available.
- Backend and PostgreSQL used ClusterIP Services.
- Frontend used NodePort `30080`.
- Grafana used NodePort `30300`.
- Prometheus used NodePort `9090`.

Direct NodePort access from this host was unavailable. Runtime verification was completed through existing `kubectl port-forward` processes and verified service endpoints.

## 7. PostgreSQL Verification

PostgreSQL reported:

```text
/run/postgresql:5432 - accepting connections
```

The backend returned two seeded books and successfully accepted a demo order.

## 8. Prometheus Monitoring

The backend exposes Prometheus metrics at `/metrics`, including `http_requests_total` and process metrics from `prom-client`.

The backend target was verified at:

```text
http://10.244.0.18:3000/metrics
State: UP
```

cAdvisor was also UP.

### Required PromQL Queries

1. HTTP request rate:

```promql
sum(rate(http_requests_total[5m]))
```

This returned a live positive request-rate value.

2. HTTP requests grouped by status code:

```promql
sum by (status_code) (http_requests_total)
```

This returned live 200, 201 and 500 status counts, including 50 controlled test 500 responses.

3. Container CPU usage:

```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```

This returned a live container CPU value.

## 9. Grafana

The provisioned datasource uses:

```text
http://prometheus.bookstore.svc.cluster.local:9090
```

Dashboard name:

```text
Online Bookstore Monitoring
```

Four panels are included:

1. HTTP Request Rate Over Time
2. HTTP Requests Grouped by Status Code
3. Backend CPU Usage
4. Backend Pod Availability / Readiness

The HTTP availability panel uses `sum(up{job="bookstore-backend"})`.

## 10. Alerting

Alert name:

```text
Online Bookstore High HTTP 5xx Error Rate
```

Configuration:

- Evaluation interval: 1 minute
- Duration: 2 minutes
- Threshold: 5xx percentage greater than 5%
- Minimum traffic: total rate greater than `0.001` requests/second
- Normal/no-traffic behavior: minimum traffic check prevents false firing

A controlled `/api/test/5xx` test route was used to generate 50 5xx responses. The Grafana rule transitioned from Normal/NoData to Pending and then Alerting/Firing. After normal traffic replaced 5xx traffic, it recovered to Normal.

## 11. Testing and Verification

Verified commands included:

```powershell
kubectl get pods -n bookstore
kubectl get svc -n bookstore
kubectl get pvc -n bookstore
kubectl get deployments -n bookstore
kubectl wait --namespace bookstore --for=condition=Ready pod --all --timeout=300s
Invoke-RestMethod http://localhost:3004/health
Invoke-RestMethod http://localhost:3004/api/books
Invoke-RestMethod http://localhost:3004/metrics
```

Actual results:

- Health: `{"status":"ok"}`
- Catalogue: Two books
- Demo order: Accepted
- PostgreSQL: Accepting connections
- Prometheus backend target: UP
- Grafana health: Database OK
- Alert: Demonstrated firing and recovery

The frontend was verified at `http://localhost:8090` and showed the catalogue with both books.

## 12. Screenshots

### Figure 1: Frontend

![Campus Bookstore frontend](../screenshots/01-frontend-bookstore.png)

Figure 1 shows the verified React catalogue at localhost:8090.

### Figure 2: Prometheus Targets

![Prometheus targets](../screenshots/08-prometheus-targets.png)

Figure 2 shows the backend and cAdvisor targets in UP state.

### Figure 3: Prometheus Query

![Prometheus query](../screenshots/09-prometheus-queries.png)

Figure 3 shows the HTTP request-rate query with a live result.

### Figure 4: Grafana Dashboard

![Grafana dashboard](../screenshots/10-grafana-dashboard.png)

Figure 4 shows the provisioned Online Bookstore Monitoring dashboard.

### Figure 5: Grafana Alert

![Grafana alert](../screenshots/11-grafana-alert.png)

Figure 5 shows the provisioned alert rule in Grafana.

Missing command-line Docker and Kubernetes screenshots are listed in `SUBMISSION-CHECKLIST.md`. They must be captured from the live terminal if required for the physical submission.

## 13. Challenges and Solutions

- Local application image names were not initially in the Minikube cache. The images were loaded with `minikube image load`.
- Docker host ports conflicted with existing services. Verification used separate free ports.
- Direct Minikube NodePort access was unavailable from this host. Kubernetes services were verified by existing port-forwards and Pod/Service state.
- Grafana alert expressions initially used time-series reductions incorrectly. Reduce and math expressions were provisioned and successfully evaluated.
- Ingress addon and Metrics Server were disabled. Their absence is documented and not represented as verified functionality.

## 14. Conclusion

The project implementation and core Kubernetes, application, Prometheus, Grafana and alerting verification were completed. Docker Hub pushes were confirmed. Remaining items are genuine terminal/UI screenshots, optional addon setup, and personal submission information.

## 15. References

- React: https://react.dev/
- Express: https://expressjs.com/
- PostgreSQL: https://www.postgresql.org/
- Docker: https://docs.docker.com/
- Kubernetes: https://kubernetes.io/docs/
- Prometheus: https://prometheus.io/docs/
- Grafana: https://grafana.com/docs/
- Project fork: https://github.com/akull07/SSED-ESE-Set-A
- Submission repository: https://github.com/atindeRR/SSED-ESE-Set-A

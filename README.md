### PromQL Queries and Interpretation

**Query 1 — HTTP Request Rate**

`sum(rate(http_requests_total[5m]))`

Calculates the total HTTP requests per second over the last five minutes.

**Query 2 — HTTP Status Codes**

`sum by (status_code) (http_requests_total)`

Displays cumulative HTTP request counts grouped by HTTP status code.

**Query 3 — Container CPU Usage**

`sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))`

Calculates total CPU usage in cores for application containers in the bookstore namespace.

### Verification Commands

```bash
kubectl get pods -n bookstore
kubectl get svc -n bookstore
kubectl get pvc -n bookstore
kubectl get pods,svc -n monitoring
```

### Docker Hub Registry

- https://hub.docker.com/r/satyam7916/bookstore-frontend
- https://hub.docker.com/r/satyam7916/bookstore-backend

### Known Limitations

Backend scrape availability is displayed instead of Kubernetes Pod readiness because kube-state-metrics was not configured. The HTTP 5xx alert was configured, but its firing demonstration was not performed due to time constraints.
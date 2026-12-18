# PromQL Queries and Explanations

## Query 1 — HTTP Request Rate

```promql
sum(rate(http_requests_total[5m]))
```

**Explanation:** Calculates the per-second rate of HTTP requests served by the backend over a 5-minute window, summed across all HTTP methods, routes, and status codes (excluding `/metrics` scrapes).

## Query 2 — HTTP Requests Grouped by Status Code

```promql
sum by (status_code) (http_requests_total)
```

**Explanation:** Aggregates the cumulative `http_requests_total` counter grouped by the `status_code` label (`200`, `201`, `500`, `503`, etc.) to inspect traffic and error counts per response status.

## Query 3 — Container CPU Usage (`bookstore` namespace)

```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```

**Explanation:** Computes the total CPU usage in cores per second across active application containers (`backend`, `frontend`, `postgres`) in the `bookstore` namespace over a 5-minute window, excluding pod pause/root cgroups. Collected on Minikube via kubelet `/api/v1/nodes/<node>/proxy/metrics/cadvisor`.

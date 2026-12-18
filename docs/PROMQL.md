# PromQL Queries and Explanations

## Query 1 — HTTP Request Rate
```promql
sum(rate(http_requests_total[5m]))
```
Calculates the per-second rate of `http_requests_total` over a 5-minute sliding window (`rate()` handles counter resets automatically) and sums across all routes, methods, and status codes. This gives overall Bookstore backend traffic throughput in requests/second.

## Query 2 — HTTP Requests Grouped by Status Code
```promql
sum by (status_code) (http_requests_total)
```
Aggregates the cumulative `http_requests_total` counter across all routes and methods while preserving the `status_code` label (`200`, `201`, `404`, `500`, etc.). This makes it easy to spot elevated client (`4xx`) or server (`5xx`) error counts relative to successful (`2xx`) responses.

## Query 3 — Bookstore Namespace Container CPU Usage
```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```
Computes total CPU usage (in vCPU cores/second) across all application containers in the `bookstore` namespace over a 5-minute window. Filtering `container!=""` and `container!="POD"` excludes pod-level cgroup rollups and pause containers so only real workload containers (frontend, backend, postgres) are summed.

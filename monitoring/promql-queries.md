# Mandatory PromQL Queries — Online Bookstore (SSED ESE Set A)

## Query 1 — HTTP Request Rate
```promql
sum(rate(http_requests_total{namespace="bookstore", service="backend"}[5m]))
```
- **Measures:** Total per-second rate of HTTP requests handled by the Online Bookstore backend over a 5-minute sliding window.
- **Units:** Requests per second (req/s).
- **Label Note:** Scoped with `namespace="bookstore", service="backend"` (also works identically with `sum(rate(http_requests_total[5m]))` since only the bookstore backend exposes `http_requests_total`).

## Query 2 — HTTP Requests Grouped by Status Code
```promql
sum by (status_code) (http_requests_total{namespace="bookstore", service="backend"})
```
- **Measures:** Cumulative HTTP request count partitioned by HTTP response `status_code` (e.g., `200`, `201`, `404`, `500`).
- **Units:** Total requests (count).

## Query 3 — CPU Usage for Containers in the `bookstore` Namespace
```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```
- **Measures:** Total CPU core consumption across all application containers (`backend`, `frontend`, `postgres`) in the `bookstore` namespace, excluding pause (`POD`) and cgroup parent containers.
- **Units:** CPU cores (CPU seconds per second).
- **Backend-only variant (Dashboard Panel 3):**
```promql
sum by (pod) (rate(container_cpu_usage_seconds_total{namespace="bookstore", container="backend"}[5m]))
```

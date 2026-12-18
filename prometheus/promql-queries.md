# Required PromQL Queries – Online Bookstore

All queries are evaluated against Prometheus scraping `backend.bookstore.svc.cluster.local:3000/metrics`, `kubernetes-cadvisor`, and `kube-state-metrics`.

---

## Query 1 — HTTP Request Rate

```promql
sum(rate(http_requests_total[5m]))
```

### Explanation
- `http_requests_total` is a Prometheus `Counter` instrumented in `backend/src/server.js` using `prom-client`.
- `rate(http_requests_total[5m])` calculates the per-second average rate of increase of HTTP requests over a 5-minute sliding window, automatically handling counter resets on Pod restarts.
- `sum(...)` aggregates across all routes, methods, and status codes to produce the overall requests-per-second (`req/s`) throughput of the Online Bookstore backend.

---

## Query 2 — HTTP Requests Grouped by Status Code

```promql
sum by (status_code) (http_requests_total)
```

### Explanation
- Each completed HTTP response increments `http_requests_total` with labels `method`, `route`, and `status_code` (`200`, `201`, `400`, `404`, `500`, etc.).
- `sum by (status_code) (...)` aggregates total cumulative requests per HTTP status code, allowing immediate visibility into normal `2xx` responses versus `4xx` client errors and `5xx` server failures.

---

## Query 3 — CPU Usage for Containers in the `bookstore` Namespace

```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```

### Explanation
- `container_cpu_usage_seconds_total` is a cumulative CPU time counter (in CPU-seconds) exposed by Kubernetes kubelet/cAdvisor (`/api/v1/nodes/<node>/proxy/metrics/cadvisor`).
- Filtering `namespace="bookstore", container!="", container!="POD"` isolates real application containers (`backend`, `frontend`, `postgres`) while excluding cgroup parent/pause containers (`POD`).
- `rate(...[5m])` converts cumulative CPU-seconds into CPU cores per second, and `sum(...)` reports total CPU consumption across the `bookstore` namespace.
- For backend-only CPU usage in Grafana Panel 3, the query narrows to `container="backend"`:
  ```promql
  sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container="backend"}[5m]))
  ```

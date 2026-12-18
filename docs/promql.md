# PromQL Queries & Explanations

## Target Verification

Prometheus target `serviceMonitor/monitoring/bookstore-backend/0` (`http://10.244.0.11:3000/metrics`) is **UP**.

---

## Query 1 — HTTP Request Rate

```promql
sum(rate(http_requests_total[5m]))
```

### Observed Output

```json
{
  "metric": {},
  "value": [1797571692.629, "0.010431555555555555"]
}
```

### Explanation
`http_requests_total` is a monotonically increasing counter incremented on every HTTP request handled by the Express backend. `rate(...[5m])` calculates the per-second average rate of increase over the last 5 minutes for each label combination (`method`, `route`, `status_code`), and `sum(...)` aggregates them into the total requests per second across all routes and pods (~`0.0104 req/s`).

---

## Query 2 — HTTP Requests Grouped by Status Code

```promql
sum by (status_code) (http_requests_total)
```

### Observed Output

```json
[
  { "metric": { "status_code": "200" }, "value": [1797571692.633, "184"] },
  { "metric": { "status_code": "304" }, "value": [1797571692.633, "1"] },
  { "metric": { "status_code": "201" }, "value": [1797571692.633, "6"] }
]
```

### Explanation
`sum by (status_code)` aggregates the cumulative `http_requests_total` counter across all methods and routes, grouping by `status_code`. This shows `184` HTTP `200` responses (`/health`, `/metrics`, `/api/books`), `1` HTTP `304`, and `6` HTTP `201` responses (`POST /api/orders`).

---

## Query 3 — CPU Usage for Containers in `bookstore` Namespace

```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```

### Observed Output

```json
{
  "metric": {},
  "value": [1797571692.635, "0.0063724437971607335"]
}
```

### Explanation
`container_cpu_usage_seconds_total` is a cAdvisor counter measuring cumulative CPU seconds consumed per container. Filtering `namespace="bookstore"` and excluding pause/infra containers (`container!=""`, `container!="POD"`) isolates the actual application containers (`postgres`, `backend`, `frontend`). `rate(...[5m])` converts cumulative CPU seconds into CPU cores/second, and `sum(...)` gives total CPU usage across the namespace (~`0.00637` CPU cores).

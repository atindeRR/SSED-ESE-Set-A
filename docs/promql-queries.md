# PromQL Queries & Explanations

## Query 1 — HTTP Request Rate

```promql
sum(rate(http_requests_total[5m]))
```

- **Purpose:** Measures total HTTP requests per second (`req/s`) served across all Online Bookstore backend pods over a 5-minute rolling window.
- **Interpretation:** `rate()` computes per-second counter growth while safely handling pod restarts/counter resets; `sum()` aggregates across all `method`, `route`, `status_code`, and `pod` series.

## Query 2 — HTTP Requests by Status Code

```promql
sum by (status_code) (http_requests_total)
```

- **Purpose:** Shows cumulative HTTP requests grouped by response status code (`200`, `201`, `400`, `404`, `500`).
- **Interpretation:** Enables instant visibility into healthy (`2xx`) versus client-error (`4xx`) and server-error (`5xx`) traffic volumes.

## Query 3 — Container CPU Usage in `bookstore` Namespace

```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```

- **Purpose:** Measures total CPU cores consumed by all application containers (`backend`, `frontend`, `db`) in the `bookstore` namespace.
- **Interpretation:** Filters out empty aggregate cgroups (`container!=""`) and Kubernetes pause sandbox containers (`container!="POD"`). `rate(...[5m])` converts cumulative CPU seconds into cores/sec (e.g., `0.01` = 10 millicores).

## Panel 4 Query — Backend Pod Availability (`kube-state-metrics`)

```promql
kube_deployment_status_replicas_available{namespace="bookstore", deployment="backend"}
```

and

```promql
sum(kube_pod_status_ready{namespace="bookstore", pod=~"backend-.*", condition="true"})
```

- **Purpose:** Tracks the number of Ready and Available `backend` pods in `bookstore`.

## Alert Query — HTTP 5xx Error Percentage

```promql
(sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0))
/
clamp_min(sum(rate(http_requests_total[5m])), 0.001) * 100
```

with minimum traffic guard:

```promql
sum(rate(http_requests_total[5m])) or vector(0) > 0.01
```

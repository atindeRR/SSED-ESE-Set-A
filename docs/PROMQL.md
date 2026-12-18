# PromQL Queries — Online Bookstore

All three queries are executed against the Prometheus instance installed by
`kube-prometheus-stack` in the `monitoring` namespace
(`kubectl port-forward -n monitoring svc/monitoring-kube-prometheus-prometheus 9090:9090`).

Label names matched the exam specification exactly — **no renaming was needed**:

- `http_requests_total` is a `prom-client` Counter with labels `method`, `route`, `status_code`.
- `namespace="bookstore"` is attached to `container_cpu_usage_seconds_total` by Prometheus
  from the kubelet/cAdvisor scrape target, so the namespace filter works unchanged.

---

## Query 1 — HTTP request rate

```promql
sum(rate(http_requests_total[5m]))
```

`rate(...[5m])` converts the monotonic request counter into a per-second average over the last
5 minutes, and `sum(...)` adds every method/route/status series into one number. The result is the
overall throughput of the backend API in requests per second (req/s); it rises when traffic is
generated and decays smoothly to zero about 5 minutes after traffic stops.

**Observed output** (`evidence/05_q2_promql_query1.txt`, during generated traffic):

```text
{} => 3.230876695906433      # ≈ 3.23 requests/second
```

---

## Query 2 — HTTP requests grouped by status code

```promql
sum by (status_code) (http_requests_total)
```

This keeps the raw, cumulative counter values but groups all series that share the same
`status_code` label into one line per code (200, 201, 500, ...). Because `by (status_code)` is used
instead of summing everything, it shows how responses are distributed across success (`2xx`) and
error (`4xx`/`5xx`) outcomes — the same split the alert rule uses, but expressed as running totals
rather than a rate.

**Observed output** (`evidence/06_q2_promql_query2.txt`):

```text
status_code="200" => 643     # GET /api/books, /health, /metrics
status_code="201" => 402     # POST /api/orders
status_code="500" => 101     # GET /api/test-error (demo)
```

---

## Query 3 — CPU usage of containers in the `bookstore` namespace

```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```

`container_cpu_usage_seconds_total` is the cAdvisor counter of CPU-seconds consumed by each
container. `rate(...[5m])` turns it into CPU cores being used, the filters drop the empty
sandbox (`container=""`) and pause (`container="POD"`) series, and `sum(...)` adds the bookstore
containers (frontend, backend, postgres) together. The value is in **cores** (e.g. `0.05` = 5% of
one core); to narrow it to the API container alone add `container="backend"`, which is what the
Grafana dashboard panel "Backend CPU Usage (cores) by Pod" does.

**Observed output** (`evidence/07_q2_promql_query3.txt`):

```text
{} => 0.03379351931783627    # ≈ 0.034 CPU cores for frontend + backend + postgres
```

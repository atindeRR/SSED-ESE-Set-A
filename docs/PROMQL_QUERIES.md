# PromQL Queries & Interpretation — Online Bookstore (Q2)

**Student:** Vidisha Goel (`2400291520277`)
**Namespace Monitored:** `bookstore`
**Prometheus Endpoint:** `http://localhost:9090` (via `kubectl port-forward -n monitoring svc/prometheus 9090:9090`)

---

## Query 1 — HTTP Request Rate

```promql
sum(rate(http_requests_total[5m]))
```

- **Observed Result:** `~0.60 – 0.65 req/s` under baseline `hey` + Kubernetes probe traffic (`0.6467` in [03-promql-queries.txt](file:///Users/vidishagoel/SSED-ESE-Set-A/evidence/q2/03-promql-queries.txt)).
- **What It Measures:** The per-second rate of all HTTP requests handled by the Express backend averaged over a 5-minute sliding window, summed across all `method`, `route`, and `status_code` label combinations.
- **Interpretation:** Because `http_requests_total` is a cumulative Prometheus Counter (only increases or resets on Pod restart), `rate(...[5m])` converts raw counts into requests per second (`req/s`). At rest (with Kubernetes readiness/liveness probes hitting `/health` every 5–10s and Prometheus scraping `/metrics` every 15s), baseline rate is roughly `0.3–0.4 req/s`, rising smoothly during user/load traffic.

---

## Query 2 — HTTP Requests Grouped by Status Code

```promql
sum by (status_code) (http_requests_total)
```

- **Observed Result:**
  - `status_code="200"`: `181` (catalogue `GET /api/books`, `GET /health`, `GET /metrics`)
  - `status_code="201"`: `2` (`POST /api/orders`, `POST /api/books`)
  - During the controlled 5xx test: `status_code="500"` increases alongside `200`/`201`.
- **What It Measures:** Total cumulative HTTP responses served by the backend since the Pod started, aggregated into buckets by HTTP `status_code`.
- **Interpretation:** Grouping by `status_code` lets operators separate successful responses (`200`, `201`) from client errors (`400`) and server failures (`500`). Notice that `sum by (status_code)` drops `method` and `route` labels so all `200` responses across `/health`, `/metrics`, and `/api/books` combine cleanly.

---

## Query 3 — CPU Usage for Containers in the `bookstore` Namespace

```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```

- **Observed Result:** `~0.0107` CPU cores (`~10.7m` / millicores) across all containers in `bookstore`.
- **What It Measures:** Total CPU core-seconds consumed per second (i.e., CPU cores used) by application containers (`backend`, `frontend`, `postgres`) in the `bookstore` namespace, scraped from Kubernetes cAdvisor via the API server proxy (`/api/v1/nodes/<node>/proxy/metrics/cadvisor`).
- **Interpretation:** Filtering `container!=""` and `container!="POD"` excludes cgroup parent slices and Pod pause-sandbox containers so CPU is not double-counted. A value of `0.0107` means all `bookstore` containers together use ~1.1% of one CPU core at light load, well within configured limits (`500m` backend, `200m` frontend, `500m` postgres).

---

## Alert Rule Expression — HTTP 5xx Error Rate > 5%

```promql
(
  sum(rate(http_requests_total{status_code=~"5.."}[5m]))
  /
  clamp_min(sum(rate(http_requests_total[5m])), 0.001)
) * 100
```

- **Condition:** Error percentage (`$A`) > `5` **AND** active minimum traffic (`$B = sum(rate(http_requests_total[5m]))`) > `0.02 req/s`, sustained `for: 2m` (evaluation interval `1m`).
- **Zero-Traffic Safety:** `clamp_min(..., 0.001)` prevents division by zero, `$B > 0.02` suppresses alerts during idle traffic, and `noDataState: OK` / `execErrState: OK` keeps the rule in `Normal` when no 5xx time series exists yet.

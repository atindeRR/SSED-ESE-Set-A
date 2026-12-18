# PromQL Queries & Verification — Online Bookstore

All queries were executed against Prometheus (`http://prometheus.monitoring.svc.cluster.local:9090`) scraping the `bookstore-backend`, `kube-state-metrics`, and `kubernetes-cadvisor` targets.

---

## Query 1 — HTTP Request Rate

**PromQL:**
```promql
sum(rate(http_requests_total[5m]))
```

**Purpose:**
Measures the total per-second rate of HTTP requests handled by the Online Bookstore backend across all methods, routes, and status codes, averaged over a 5-minute sliding window.

**Actual Observed Result:**
- Value: `0.12619133333333332` requests/second (after generating 20 `GET /api/books` and 5 `POST /api/orders` requests alongside Kubernetes health probes).

**Interpretation:**
`rate()` calculates the per-second average increase of the counter `http_requests_total` over `[5m]` while automatically handling counter resets on Pod restarts. `sum(...)` aggregates across all label combinations (`method`, `route`, `status_code`).

---

## Query 2 — HTTP Requests by Status Code

**PromQL:**
```promql
sum by (status_code) (http_requests_total)
```

**Purpose:**
Breaks down total cumulative HTTP requests by `status_code` to show the distribution of successful responses (`200`, `201`), client errors (`4xx`), and server errors (`5xx`).

**Actual Observed Result:**
- `status_code="200"`: `101` (health probes + `GET /api/books` requests)
- `status_code="201"`: `5` (`POST /api/orders` demo orders)

**Interpretation:**
No `4xx` or `5xx` responses occurred during normal operation, confirming healthy API behavior. Note that `/metrics` scrapes are excluded in `backend/src/server.js` so Prometheus polling does not inflate application request counts.

---

## Query 3 — CPU Usage for Containers in `bookstore` Namespace

**PromQL:**
```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```

**Purpose:**
Measures total CPU core utilization across all application containers (`postgres`, `backend`, `frontend`) in the `bookstore` namespace, excluding pause (`POD`) and empty aggregate cgroup entries.

**Actual Observed Result:**
- Value: `0.0063596612997148015` CPU cores (~6.36 millicores).

**Interpretation:**
The `bookstore` workload consumes roughly 6.4m CPU at baseline/light traffic, well below the configured container CPU requests and limits (`100m`–`500m`).

---

## Bonus Verification — Pod Readiness (`kube-state-metrics`)

**PromQL:**
```promql
kube_pod_status_ready{namespace="bookstore", condition="true"}
```

**Actual Observed Result:**
- `backend-74c785bdb7-llrp5`: `1`
- `frontend-754bf89566-rgh5b`: `1`
- `postgres-7976fbf4cb-fw9bt`: `1`

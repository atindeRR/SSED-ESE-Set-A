# Phase 6 — Backend Prometheus Metrics Verification Report

- **Student:** Shreya Mittal (Roll Number: 240)
- **Service:** `backend` in namespace `bookstore` (`shreyamittal28/bookstore-backend:v1`, `f3eaeb2ceb7a`)
- **Library:** `prom-client@^15.1.3` (`backend/package.json`)
- **Metrics Files:** `backend/src/metrics.js`, `backend/src/server.js`

---

## 1. Configured Metrics

| Metric Name | Type | Labels | Purpose |
|---|---|---|---|
| `http_requests_total` | Counter | `method`, `route`, `status_code` | Total HTTP requests processed by route and status code |
| `http_request_duration_seconds` | Histogram | `method`, `route`, `status_code` | HTTP request latency distribution (buckets `0.005s` to `5s`) |
| `bookstore_app_info` | Gauge | `version`, `node_version` | Application version and Node.js runtime metadata (`1`) |
| Default `prom-client` process & Node.js metrics | Counter / Gauge / Histogram | `service="bookstore-backend"` | `process_cpu_seconds_total`, `process_resident_memory_bytes`, `nodejs_version_info`, event loop lag, heap/GC metrics |

### Cardinality & Middleware Policy
- Route labels use `req.route?.path` (e.g., `/api/books/:id`) rather than raw URLs (e.g., `/api/books/9999`), and unmatched paths normalize to `unmatched` so label cardinality stays bounded.
- `/metrics` requests are skipped by `metricsMiddleware` so Prometheus scrapes do not pollute application request counters.
- Both `finish` and premature `close` events are handled with a single-record guard (`499` recorded if a client disconnects before the response completes).

---

## 2. Live Verification Results (`GET /metrics` via `svc/backend:3000`)

### Traffic Generated
- **2xx:** `GET /health` (`200`), `GET /api/books` (`200`), `GET /api/books/1` (`200`), `GET /api/orders` (`200`)
- **4xx:** `GET /api/books/9999` (`404`), `POST /api/orders` (`{"bookIds":[]}` -> `400`), `GET /nonexistent` (`404`)
- **5xx (controlled test route):** `GET /api/debug/error` x2 -> `500` (`{"error":"Controlled simulated 500 error for monitoring verification"}`)

### Observed Output Excerpt
- **HTTP Content-Type:** `text/plain; version=0.0.4; charset=utf-8` (`200 OK`)
- **Process & Runtime Metrics:**
  - `process_cpu_seconds_total{service="bookstore-backend"} 0.514568`
  - `process_resident_memory_bytes{service="bookstore-backend"} 74518528`
  - `nodejs_version_info{version="v22.24.0",major="22",minor="24",patch="0",service="bookstore-backend"} 1`
  - `bookstore_app_info{version="1.0.0",node_version="v22.24.0"} 1`
- **Request Counters (`http_requests_total`):**
  - `http_requests_total{method="GET",route="/health",status_code="200"} 9`
  - `http_requests_total{method="GET",route="/api/books",status_code="200"} 1` -> incremented to `2` after one additional request
  - `http_requests_total{method="GET",route="/api/books/:id",status_code="200"} 1`
  - `http_requests_total{method="GET",route="/api/orders",status_code="200"} 1`
  - `http_requests_total{method="GET",route="/api/books/:id",status_code="404"} 1`
  - `http_requests_total{method="POST",route="/api/orders",status_code="400"} 1`
  - `http_requests_total{method="GET",route="unmatched",status_code="404"} 1`
  - `http_requests_total{method="GET",route="/api/debug/error",status_code="500"} 2`
- **Duration Histogram (`http_request_duration_seconds_count`):** Matched every `http_requests_total` label tuple accurately.
- **Self-Scrape Exclusion:** `route="/metrics"` produced `NONE` (0 lines).

# Phase 10 — Grafana Alerting Verification Report

- **Student:** Shreya Mittal (Roll Number: 240)
- **Grafana Version:** `11.5.2` (Namespace: `monitoring`)
- **Provisioned Config:** `monitoring/grafana/alerting-configmap.yaml` (`grafana-alerting`)

---

## 1. Alert Rule Configuration

- **Rule Name:** `Online Bookstore - High HTTP 5xx Error Rate`
- **Rule UID:** `online-bookstore-high-5xx-rate`
- **Folder / Group:** `Online Bookstore` / `Online Bookstore Alerts`
- **Data Source:** `Prometheus` (`uid: prometheus`, `http://prometheus.monitoring.svc.cluster.local:9090`)
- **Evaluation Interval:** `30s`
- **Pending Period (`for`):** `2m`
- **Threshold & Minimum-Traffic Condition (`C`):**
  - Query `A` (5xx Error Percentage):
    ```promql
    (
      (sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0))
      /
      clamp_min(sum(rate(http_requests_total[5m])), 0.001)
    ) * 100
    ```
  - Query `B` (Total Request Rate):
    ```promql
    sum(rate(http_requests_total[5m])) or vector(0)
    ```
  - Math Condition `C`:
    ```
    $A > 5 && $B > 0.05
    ```
- **No-Traffic / No-Data / Execution-Error Policy:**
  - `or vector(0)` prevents empty `NoData` evaluations when zero `5..` errors have occurred yet.
  - `$B > 0.05` enforces a minimum traffic threshold (> `0.05 req/s`) so stray errors or near-zero traffic cannot trigger false alerts.
  - `noDataState: OK` ensures missing/no-traffic data stays `Normal` (`OK`) rather than firing false alerts.
  - `execErrState: Error` explicitly marks rule execution errors separately without firing false 5xx pages.

---

## 2. Live Controlled Lifecycle Demonstration

Traffic was generated against `svc/backend` (`200` via `GET /api/books`, controlled `500` via `GET /api/debug/error`) and Grafana's live evaluation state was polled via `/api/prometheus/grafana/api/v1/rules`:

| Stage | UTC Timestamp | Request Rate | 5xx Error % | Grafana Alert State | Health |
|---|---|---:|---:|---|---|
| 1 & 2. Normal 200 traffic (< 5%) | `05:41:34Z` (eval `05:41:10Z`) | `0.4151 req/s` | `0.0%` | `inactive` (Normal) | `ok` |
| 3 & 4. Controlled 500 spike (> 5%) | `05:41:52Z` (eval `05:41:40Z`) | `0.6128 req/s` | `33.33%` | `pending` | `ok` |
| Holding > 5% (eval +30s) | `05:42:22Z` (eval `05:42:10Z`) | `0.6640 req/s` | `38.46%` | `pending` | `ok` |
| Holding > 5% (eval +60s) | `05:42:52Z` (eval `05:42:40Z`) | `0.6980 req/s` | `41.46%` | `pending` | `ok` |
| Holding > 5% (eval +90s) | `05:43:24Z` (eval `05:43:10Z`) | `0.7321 req/s` | `44.19%` | `pending` | `ok` |
| **5. Pending 2m elapsed -> FIRING** | `05:43:54Z` (eval `05:43:40Z`) | `0.7661 req/s` | `47.37%` | **`firing`** | `ok` |
| Stop 500s, send 200 recovery traffic | `05:44:58Z` (eval `05:44:40Z`) | `3.4742 req/s` | `10.84%` | `firing` | `ok` |
| Continuing 200 recovery traffic | `05:46:02Z` (eval `05:45:40Z`) | `5.8751 req/s` | `6.09%` | `firing` | `ok` |
| **6. Error rate < 5% -> RECOVERED** | `05:46:45Z` (eval `05:46:40Z`) | `7.2878 req/s` | `2.11%` | **`inactive` (Normal)** | `ok` |

**Result:** `pending_seen=1`, `firing_seen=1`, `recovered=1` — **PASS**.

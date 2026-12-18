# Grafana Alerting Documentation – Online Bookstore HTTP 5xx Error Rate

## Alert Rule Configuration

- **Rule Name:** `High HTTP 5xx Error Rate (>5%)`
- **Folder / Group:** `Online Bookstore Alerts` / `bookstore-api-alerts`
- **Data Source:** Prometheus (`uid: prometheus`)
- **Evaluation Interval:** `30s`
- **Pending Period (`for`):** `2m` (must breach for two consecutive minutes before transitioning from `Pending` to `Alerting` / Firing)
- **No-Data / Error Handling:** `noDataState: OK`, `execErrState: Alerting`

## Alert Condition & Minimum-Traffic Safeguard

### PromQL Expression (Query `A`)

```promql
(
  (
    sum(rate(http_requests_total{status_code=~"5.."}[5m]))
    /
    clamp_min(sum(rate(http_requests_total[5m])), 0.001)
  ) * 100
) and (sum(rate(http_requests_total[5m])) > 0.05)
```

### Threshold Expression (`B` / `C`)

- Reduce `A` (`Last`) -> `B`
- Threshold `C`: `B > 5` (exceeds **5%** HTTP 5xx error rate)

### How False Positives Are Prevented

1. **`clamp_min(..., 0.001)`** prevents division-by-zero when request rate is zero.
2. **`and (sum(rate(http_requests_total[5m])) > 0.05)`** enforces a minimum traffic floor (> 0.05 req/s, i.e., > 3 requests/minute). When the bookstore is idle or serving negligible traffic, the intersection returns no data (`OK` state), avoiding false alarms from a single stray error or zero-traffic window.

## Controlled Verification Procedure

1. Generate baseline healthy `200` traffic (`GET /api/books` and `GET /health`).
2. Trigger genuine HTTP `500` responses via `GET /api/error-test` (which routes through Express error middleware) at a rate > 5% of total traffic (while keeping overall rate > 0.05 req/s).
3. Observe the alert rule state in Grafana (`Alerting -> Alert rules`):
   - `Normal` -> `Pending` (immediately when > 5% breached)
   - `Pending` -> `Alerting` (after `2m` consecutive evaluation breach)
4. Stop `/api/error-test` traffic and keep sending normal `GET /api/books` requests so the 5xx rate drops below 5% and the alert recovers to `Normal`.

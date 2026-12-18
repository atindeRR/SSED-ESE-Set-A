# Grafana Alerting Configuration & Verification

## 1. Alert Rule Summary
- **Rule Name:** `Online Bookstore - High HTTP 5xx Error Rate`
- **Rule Group / Folder:** `bookstore-alerts` / `Bookstore Alerts`
- **UID:** `dg7m3duwn3qiob`
- **Evaluation Interval:** `10s`
- **Pending Period (`for`):** `2m` (2 consecutive minutes)
- **No-Data State:** `OK`
- **Execution Error State:** `OK`
- **Exported Rule Definition:** [alert-rule.json](alert-rule.json)

## 2. PromQL Expression & Minimum-Traffic Protection
```promql
(
  (sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0))
  /
  sum(rate(http_requests_total[5m]))
) * 100
and (sum(rate(http_requests_total[5m])) > 0.05)
```

- **5xx Percentage Detection:** Computes `(5xx rate / total request rate) * 100` and triggers when threshold `> 5` (5%).
- **No-5xx Baseline:** `or vector(0)` ensures that when zero `5xx` series exist, the error rate evaluates to `0%` (`Normal`/`inactive`).
- **Minimum-Traffic Protection:** `and (sum(rate(http_requests_total[5m])) > 0.05)` suppresses evaluation when total request rate is `<= 0.05 req/s`. Combined with `noDataState: "OK"`, this prevents false alerts during idle/zero-traffic periods.

## 3. Controlled Test & Recovery Verification
1. **Initial State:** `inactive (health=ok)`
2. **Controlled 5xx Trigger:** Sent 30 HTTP 500 requests via the testing-only `/api/test-error` endpoint (gated behind `ENABLE_TEST_ENDPOINTS=true` and disabled by default in production).
3. **Observed State Transitions:**
   - `04:40:21Z` – `04:41:35Z`: `inactive (health=ok)` (waiting for Prometheus scrape)
   - `04:41:51Z` – `04:43:43Z`: `pending (health=ok)` (2-minute pending window)
   - `04:43:59Z`: `firing (health=ok)` (`SUCCESS: Alert entered FIRING state!`)
4. **Recovery Verification:**
   - Stopped `/api/test-error` traffic and sent 650 normal `GET /api/books` (`200 OK`) requests so the 5xx ratio dropped below 5%.
   - `04:45:03Z`: `firing (health=ok)`
   - `04:45:13Z`: `inactive (health=ok)` (`SUCCESS: Alert recovered to INACTIVE (Normal)!`)
5. **Production Hardening:**
   - Updated `backend/src/server.js` so `/api/test-error` is only registered when `ENABLE_TEST_ENDPOINTS === 'true'`.
   - Rebuilt, pushed, and rolled out `yashkalra9/bookstore-backend:1.0`, and verified `GET /api/test-error` returns `404` in production.

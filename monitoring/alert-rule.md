# Grafana Alert Rule: HTTP 5xx Error Rate

## Alert Overview

| Field | Value |
|---|---|
| **Alert name** | `BookstoreHighHTTP5xxRate` |
| **Folder** | `Bookstore Alerts` |
| **Group** | `bookstore-http` |
| **Data source** | Prometheus (`http://prometheus:9090`) |
| **Evaluation interval** | `1m` (evaluated once per minute) |
| **Pending period ("for")** | `2m` (must breach for 2 consecutive minutes) |
| **Labels** | `severity="warning"`, `service="bookstore-backend"`, `namespace="bookstore"` |
| **Contact point** | Grafana default (email / webhook / Slack as configured) |

## Alert Rule Configuration (UI)

Create in Grafana: **Alerting → Alert rules → New alert rule**.

### 1. Query A — 5xx request rate

- **Data source:** Prometheus
- **Query type:** Range (instant also works; the threshold expression is evaluated per evaluation tick)
- **Expression:**

```promql
sum(rate(http_requests_total{status_code=~"5.."}[5m]))
```

### 2. Query B — Total request rate

```promql
sum(rate(http_requests_total[5m]))
```

### 3. Condition — 5xx ratio > 5% with minimum-traffic safeguard

Use **Reduce + Math** (or a single Math expression):

```promql
(
  sum(rate(http_requests_total{status_code=~"5.."}[5m]))
  /
  clamp_min(sum(rate(http_requests_total[5m])), 1e-9)
) > 0.05
and
sum(rate(http_requests_total[5m])) > 0.1
```

> **Why the safeguards?**
> - `clamp_min(..., 1e-9)` prevents division by zero while no traffic is flowing.
> - `and sum(rate(http_requests_total[5m])) > 0.1` ensures the alert only fires when there is meaningful traffic (more than 0.1 req/s over 5 minutes). Without this, a single 500 response on an otherwise idle system could produce a misleading 100% error rate.

### Grafana UI exact values

| Setting | Value |
|---|---|
| Evaluation interval | `1m` |
| Pending period | `2m` |
| Query A expression | `sum(rate(http_requests_total{status_code=~"5.."}[5m]))` |
| Query B expression | `sum(rate(http_requests_total[5m]))` |
| Condition (Math) | `$A / clamp_min($B, 1e-9) > 0.05` |
| Second condition | `and $B > 0.1` |
| Threshold | `> 0.05` (5%) |
| Contact point | Default / configured email |

### Equivalent Prometheus Alerting Rule (optional reference)

```yaml
groups:
  - name: bookstore-http
    interval: 1m
    rules:
      - alert: BookstoreHighHTTP5xxRate
        expr: |
          (
            sum(rate(http_requests_total{status_code=~"5.."}[5m]))
            /
            clamp_min(sum(rate(http_requests_total[5m])), 1e-9)
          ) > 0.05
          and
          sum(rate(http_requests_total[5m])) > 0.1
        for: 2m
        labels:
          severity: warning
          service: bookstore-backend
          namespace: bookstore
        annotations:
          summary: "Bookstore backend 5xx error rate above 5%"
          description: "The HTTP 5xx error ratio has exceeded 5% for 2 minutes (traffic > 0.1 req/s)."
```

## How to Trigger a Simulated 5xx Condition (for screenshots)

The backend intentionally exposes `GET /api/debug/500`, which always returns HTTP 500, so you can force the error ratio above 5% without touching production code paths.

```bash
# 1. Start background traffic that generates healthy 200s (optional but realistic)
kubectl port-forward -n bookstore svc/backend-service 3000:3000 &
PF_PID=$!

# 2. Generate a mix of 200 and 500 requests: ~20% 5xx for 3 minutes
for i in $(seq 1 300); do
  curl -s -o /dev/null http://localhost:3000/api/books
  curl -s -o /dev/null http://localhost:3000/api/debug/500
  curl -s -o /dev/null http://localhost:3000/api/books
  curl -s -o /dev/null http://localhost:3000/api/books
  sleep 0.5
done &
TRAFFIC_PID=$!

# 3. Wait ~3 minutes (evaluation 1m + pending 2m), then screenshot the firing alert in Grafana
sleep 180
kill $TRAFFIC_PID 2>/dev/null
kill $PF_PID 2>/dev/null
```

If you are using the frontend NodePort or `kubectl port-forward` to a different port, replace `3000` in the URLs above accordingly.

## Verify the alert fires

In Grafana go to **Alerting → Alert rules → BookstoreHighHTTP5xxRate** and confirm:

1. State transitions to **Pending** after the first evaluation showing > 5%.
2. State becomes **Firing** after 2 consecutive minutes.
3. The alert appears in **Alerting → Alerting history** and the contact point receives the notification.

## Cleanup

Stop sending 500 requests and wait ~5 minutes for the 5m rate window to decay below the threshold; the alert returns to **Normal**.

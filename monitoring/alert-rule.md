# HTTP 5xx alert rule

Alert when the HTTP 5xx error percentage exceeds 5% for 2 consecutive minutes.

## Expression

```promql
(
  sum(rate(http_requests_total{status_code=~"5.."}[5m]))
  /
  clamp_min(sum(rate(http_requests_total[5m])), 0.001)
) * 100 > 5
```

## Evaluation

- Evaluation interval: `15s` or `30s`
- Pending period: `2m`
- Minimum traffic: `clamp_min(..., 0.001)` prevents division by zero. At zero traffic, the expression evaluates to `0` and does not fire.

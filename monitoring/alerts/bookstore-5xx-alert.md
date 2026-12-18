# Bookstore HTTP 5xx Alert

Rule: BookstoreHighHTTP5xxErrorRate
Data source: Prometheus
Folder: Online Bookstore
Evaluation group: bookstore-alerts
Evaluation interval: 1 minute
Pending period: 2 minutes
Condition: Above 5%

PromQL:

(
  100 *
  (sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0))
  /
  clamp_min(sum(rate(http_requests_total[5m])), 0.001)
)
*
(sum(rate(http_requests_total[5m])) > bool 0.1)

Minimum traffic requirement: 0.1 requests/sec.
External email notification is not required.

Test evidence: Controlled HTTP 500 responses generated.

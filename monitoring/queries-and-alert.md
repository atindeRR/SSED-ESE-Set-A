# PromQL and Alert

1. Request rate: `sum(rate(http_requests_total[5m]))`
2. Status distribution: `sum by (status_code) (http_requests_total)`
3. Namespace CPU: `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore",container!="",container!="POD"}[5m]))`

Grafana alert query:
```promql
(
 sum(rate(http_requests_total{status_code=~"5.."}[5m]))
 /
 clamp_min(sum(rate(http_requests_total[5m])), 1)
) * 100
```
Set threshold **above 5**, pending period **2m**, evaluation interval **1m**. Add a separate minimum-traffic condition `sum(rate(http_requests_total[5m])) > 1` to avoid no-traffic false alerts. The CPU query needs kubelet/cAdvisor scraping; the Pod readiness panel needs kube-state-metrics, neither is installed by this minimal monitoring bundle.

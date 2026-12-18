# PromQL
## HTTP request rate
`sum(rate(http_requests_total[5m]))`

Requests per second averaged over five minutes. Zero indicates no recent traffic.

## HTTP status counts
`sum by (status_code) (http_requests_total)`

Cumulative requests per response status since process start. Compare codes to identify failures.

## Container CPU
`sum(rate(container_cpu_usage_seconds_total{namespace="bookstore",container!="",container!="POD"}[5m]))`

Average CPU cores consumed across bookstore containers. A value of 1 means one core in use. Availability depends on kubelet cAdvisor metrics.

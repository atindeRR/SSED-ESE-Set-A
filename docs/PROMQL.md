# PromQL verification

## HTTP request rate

```promql
sum(rate(http_requests_total[5m]))
```

Returns aggregate HTTP requests per second across backend instances and shows recent traffic volume.

## HTTP requests by status code

```promql
sum by (status_code) (http_requests_total)
```

Returns cumulative request counts grouped by HTTP status code, distinguishing success and error responses.

## Backend/container CPU usage

```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```

Returns container CPU cores used per second in the bookstore namespace and identifies sustained CPU pressure.

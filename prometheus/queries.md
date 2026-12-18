# PromQL Queries

## Query 1: HTTP Request Rate

    sum(rate(http_requests_total[5m]))

Calculates the average HTTP requests per second
over a five-minute window.

## Query 2: Requests Grouped by Status Code

    sum by (status_code) (http_requests_total)

Groups cumulative HTTP request counts by response status.

## Query 3: Container CPU Usage

    sum(rate(container_cpu_usage_seconds_total{namespace="bookstore",container!="",container!="POD"}[5m]))

Measures total container CPU consumption in the
bookstore namespace in CPU cores.

## Backend CPU Usage

    sum(rate(container_cpu_usage_seconds_total{namespace="bookstore",pod=~"backend-.*",container="backend"}[5m]))

Measures CPU utilization of the backend container.

## Backend Scrape Availability

    up{job="bookstore-backend"}

Returns 1 when the scrape succeeds and 0 otherwise.

# Required PromQL queries

Run these in the Prometheus expression browser at `http://localhost:9090` after
port-forwarding the `prometheus` Service. The five-minute rate queries need
multiple scrapes (at least five minutes) for useful results.

1. **HTTP request rate**

   ```promql
   sum(rate(http_requests_total[5m]))
   ```

   Average completed application requests per second over the last five
   minutes. `/metrics` scrapes are excluded from this counter.

2. **HTTP requests by status code**

   ```promql
   sum by (status_code) (http_requests_total)
   ```

   Cumulative application request count grouped by HTTP response status code.

3. **Container CPU usage in the bookstore namespace**

   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```

   CPU cores consumed per second by non-infrastructure containers in the
   bookstore namespace. This depends on the Prometheus kubelet/cAdvisor scrape.

# Prometheus screenshots
Run each in Prometheus after at least two scrapes. Use Table for current values and Graph for changes over time.

1. `sum(rate(http_requests_total{job="bookstore-api"}[5m]))` estimates HTTP requests per second over the last five minutes, including probes and scrapes counted by the app.
2. `sum by (status_code) (http_requests_total{job="bookstore-api"})` groups cumulative requests since process startup by response status. Generate a real 201 order before capturing it.
3. `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore",container!="",container!="POD"}[5m]))` measures CPU seconds consumed per second, in cores, across application containers in the bookstore namespace. The dashboard narrows this to the backend container. This series comes from kubelet/cAdvisor.


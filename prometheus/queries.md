
## 4. Bookstore container CPU usage

    sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))

This measures CPU cores consumed by bookstore containers over five minutes.

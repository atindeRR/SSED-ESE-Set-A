# Online Bookstore PromQL Queries

## Query 1: HTTP request rate
sum(rate(http_requests_total[5m]))

Interpretation: Average HTTP requests per second over 5 minutes.

## Query 2: HTTP requests grouped by status
sum by (status_code) (http_requests_total)

Interpretation: Total requests grouped by HTTP response status.

## Query 3: Backend CPU usage
sum(rate(container_cpu_usage_seconds_total{
  container_label_io_kubernetes_pod_namespace="bookstore",
  container_label_io_kubernetes_container_name="backend",
  container_label_io_cri_containerd_kind="container"
}[5m]))

Interpretation: Backend CPU usage in CPU cores.
Note: cAdvisor exposes Kubernetes metadata through container_label_* labels.

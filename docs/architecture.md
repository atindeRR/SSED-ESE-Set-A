# Online Bookstore Architecture

Browser → Nginx/Frontend NodePort → `/api/*` proxy → Backend ClusterIP → PostgreSQL ClusterIP/PVC.

Prometheus discovers the backend Kubernetes endpoints and scrapes `/metrics`. Grafana uses Prometheus as its data source.

All application traffic stays inside the same cluster where possible. The frontend uses same-origin API URLs, avoiding browser dependency on Kubernetes DNS.

## Container CPU monitoring

Prometheus also scrapes Docker Desktop kubelet cAdvisor data through the authenticated Kubernetes API node proxy at:

`/api/v1/nodes/docker-desktop/proxy/metrics/cadvisor`

The cAdvisor target is available and `container_cpu_usage_seconds_total` contains the namespace and pod labels. Docker Desktop exposes pod-level series in this environment, so Prometheus copies `pod` to `container` with metric relabeling. This enables the required container CPU query while retaining the backend process CPU metric as a fallback.
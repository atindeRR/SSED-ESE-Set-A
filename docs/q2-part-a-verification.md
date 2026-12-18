# Q2 Part A Verification Evidence — Prometheus Monitoring

## 1. Monitoring Components Deployed (`monitoring` Namespace)

- [prometheus/prometheus.yml](file:///d:/SSED-ESE-Set-A/prometheus/prometheus.yml) (synced into `k8s/monitoring/03-prometheus-configmap.yaml`):
  - `bookstore-backend`: scrapes `backend.bookstore.svc.cluster.local:3000/metrics`
  - `kube-state-metrics`: scrapes `kube-state-metrics.monitoring.svc.cluster.local:8080/metrics`
  - `kubernetes-cadvisor`: scrapes `/api/v1/nodes/${1}/proxy/metrics/cadvisor` over HTTPS using ServiceAccount RBAC (`k8s/monitoring/02-prometheus-rbac.yaml`)
  - `prometheus`: self-scrapes `localhost:9090/metrics`
- `k8s/monitoring/00-namespace.yaml`: Namespace `monitoring`
- `k8s/monitoring/01-kube-state-metrics.yaml`: `kube-state-metrics` (`registry.k8s.io/kube-state-metrics/kube-state-metrics:v2.13.0`) + RBAC + ClusterIP Service (`8080`)
- `k8s/monitoring/04-prometheus.yaml`: Prometheus (`prom/prometheus:latest`) + NodePort Service (`9090:30090/TCP`)

## 2. Pod & Target Status

```text
NAME                                  READY   STATUS    RESTARTS   AGE
kube-state-metrics-57bc5db7b7-mg7mv   1/1     Running   0          3m58s
prometheus-fd7755fcb-kz68v            1/1     Running   0          3m58s
```

All 4 Prometheus targets (`/api/v1/targets`) reported `health: up` with empty `lastError`:

- `bookstore-backend` (`http://backend.bookstore.svc.cluster.local:3000/metrics`) — `up`
- `kube-state-metrics` (`http://kube-state-metrics.monitoring.svc.cluster.local:8080/metrics`) — `up`
- `kubernetes-cadvisor` (`https://kubernetes.default.svc:443/api/v1/nodes/minikube/proxy/metrics/cadvisor`) — `up`
- `prometheus` (`http://localhost:9090/metrics`) — `up`

## 3. Prometheus Browser URL

Exposed via `minikube service prometheus -n monitoring --url`:
- **Prometheus UI URL (active tunnel):** `http://127.0.0.1:8545`

## 4. Required PromQL Queries & Actual Results

Traffic generated before querying: 15 `GET /api/books` + 3 `POST /api/orders` requests through the Bookstore frontend (`http://127.0.0.1:7207`), alongside Kubernetes probe and scrape traffic.

1. **HTTP request rate:**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   - **Observed result:** `0.3668969166666667` requests/second
   - **Interpretation:** Average per-second rate of all HTTP requests handled by the backend over the last 5 minutes (including `/api/books`, `/api/orders`, `/health` probes, and `/metrics` scrapes).

2. **HTTP requests grouped by status code:**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   - **Observed result:** `status_code="200": 289`, `status_code="201": 4`
   - **Interpretation:** Cumulative HTTP request counts broken down by response status code (`200` for book catalogue, health checks, and metrics; `201` for accepted demo orders; `0` 5xx errors).

3. **CPU usage for containers in the `bookstore` namespace:**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   - **Observed result:** `0.013213540345821343` CPU cores (~13.2 millicores)
   - **Interpretation:** Combined CPU consumption rate across all active application containers (`backend`, `frontend`, `postgres`) in the `bookstore` namespace, excluding pause/pod-level cgroups.

- **Pod Readiness check (`kube-state-metrics`):** `kube_pod_status_ready{namespace="bookstore", condition="true"}` returned `1` for all 3 pods (`backend`, `postgres`, `frontend`).

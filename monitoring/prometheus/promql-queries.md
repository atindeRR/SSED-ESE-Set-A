# PromQL Queries — Online Bookstore Monitoring

- **Student:** Shreya Mittal (Roll Number: 240)
- **Prometheus Version:** `prom/prometheus:v3.2.1` (Namespace: `monitoring`)
- **Active Scrape Jobs:** `bookstore-backend` (`backend.bookstore.svc.cluster.local:3000/metrics`), `kubernetes-cadvisor` (`https://kubernetes.default.svc:443/api/v1/nodes/<node>/proxy/metrics/cadvisor`), `prometheus` (`localhost:9090/metrics`)

---

## Query 1 — HTTP Request Rate

- **Purpose:** Measure the overall per-second rate of HTTP requests served by the Online Bookstore backend over a 5-minute sliding window.
- **PromQL Expression:**
  ```promql
  sum(rate(http_requests_total[5m]))
  ```
- **Metric Names:** `http_requests_total` (cumulative `Counter` exported by `backend/src/metrics.js` via `prom-client`).
- **Label Interpretation:**
  - `rate(...[5m])` computes the per-second increase across each `{method, route, status_code}` time series while automatically handling counter resets on Pod restarts.
  - `sum(...)` aggregates all route/method/status series into a single cluster-wide request throughput figure (requests/second).
- **Actual Query Result (from Prometheus `/api/v1/query`):**
  ```json
  {"status":"success","data":{"resultType":"vector","result":[{"metric":{},"value":[1797571739.629,"0.2933058477143538"]}]}}
  ```
  - Observed throughput: **`0.2933 req/s`** after generating 2xx, 4xx, and controlled 5xx traffic.

---

## Query 2 — HTTP Requests by Status Code

- **Purpose:** Track total HTTP request counts grouped by response HTTP status code to distinguish healthy `2xx` traffic from client `4xx` errors and server `5xx` failures.
- **PromQL Expression:**
  ```promql
  sum by (status_code) (http_requests_total)
  ```
- **Metric Names:** `http_requests_total` (`Counter`).
- **Label Interpretation:**
  - `status_code` is a low-cardinality string label (`"200"`, `"201"`, `"400"`, `"404"`, `"500"`, etc.) recorded in `metricsMiddleware` (`backend/src/metrics.js`).
  - `sum by (status_code)` collapses `method` and `route` dimensions so each HTTP status code has one total count.
- **Actual Query Result (from Prometheus `/api/v1/query`):**
  ```json
  {"status":"success","data":{"resultType":"vector","result":[{"metric":{"status_code":"200"},"value":[1797571739.644,"164"]},{"metric":{"status_code":"404"},"value":[1797571739.644,"5"]},{"metric":{"status_code":"400"},"value":[1797571739.644,"4"]},{"metric":{"status_code":"500"},"value":[1797571739.644,"5"]}]}}
  ```
  - Observed totals: `200 = 164`, `404 = 5`, `400 = 4`, `500 = 5`.

---

## Query 3 — CPU Usage for Containers in the `bookstore` Namespace

- **Purpose:** Measure total CPU core utilization across all application containers (`backend`, `frontend`, `postgres`) in the `bookstore` namespace.
- **PromQL Expression:**
  ```promql
  sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
  ```
- **Metric Names:** `container_cpu_usage_seconds_total` (cumulative CPU time in seconds exposed by kubelet cAdvisor at `/metrics/cadvisor`).
- **Label Interpretation:**
  - `namespace="bookstore"` restricts metrics to the Online Bookstore Kubernetes namespace.
  - `container!=""` excludes Pod-level cgroup aggregates, and `container!="POD"` excludes pause/sandbox infrastructure containers so only real workload containers are summed.
  - `rate(...[5m])` converts cumulative CPU seconds into CPU cores consumed per second (e.g., `0.006` = ~6 millicores).
- **Environment Configuration Applied:**
  - Added `monitoring/prometheus/rbac.yaml` (`ServiceAccount`, `ClusterRole`, `ClusterRoleBinding`) and configured the `kubernetes-cadvisor` scrape job in `monitoring/prometheus/prometheus.yml` and `monitoring/prometheus/configmap.yaml` to scrape kubelet cAdvisor via the Kubernetes API server proxy (`/api/v1/nodes/${1}/proxy/metrics/cadvisor`). No modification to the assignment PromQL expression was needed.
- **Actual Query Result (from Prometheus `/api/v1/query`):**
  ```json
  {"status":"success","data":{"resultType":"vector","result":[{"metric":{},"value":[1797571739.659,"0.0060206923163936"]}]}}
  ```
  - Observed namespace CPU usage: **`0.006021` CPU cores** (~`6.02m`).
  - Per-container breakdown (`sum by (container) (rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))`):
    - `backend`: `0.003435` cores (~`3.43m`)
    - `postgres`: `0.002547` cores (~`2.55m`)
    - `frontend`: `0.000041` cores (~`0.04m`)

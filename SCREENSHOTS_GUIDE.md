# Screenshots Guide

Take these screenshots manually (suggested folder: `screenshots/`) and attach them to the
Moodle submission. Every screenshot below has a **file name**, the **exact command or URL**, and
**what must be visible**. Save as PNG.

## Before you start

Open two PowerShell windows and keep these port-forwards running while taking screenshots:

```powershell
kubectl port-forward -n monitoring svc/monitoring-kube-prometheus-prometheus 9090:9090
kubectl port-forward -n monitoring svc/monitoring-grafana 3000:80
```

For dashboard data, run traffic in a third window while taking the Grafana screenshots:

```powershell
powershell -File monitoring\traffic.ps1 -BaseUrl http://localhost:30080 -DurationSeconds 600
```

Grafana login: **admin / bookstore-grafana-pass**.

---

## Q1 — Containerization and deployment

### 01 — `screenshots/01_q1_kubectl_resources.png`

- **Command:** `kubectl get pods,svc,pvc,ingress -n bookstore`
- **Must be visible:** all three pods `1/1 Running` (`backend` on `ayushpandeyap975/bookstore-backend:v2`),
  `service/backend` and `service/postgres` `ClusterIP`, `service/frontend` `NodePort 80:30080/TCP`,
  PVC `postgres-data` status **`Bound`**, Ingress `bookstore` class `nginx` host `bookstore.local`.
- Run from a terminal so the command itself is visible above the output.

### 02 — `screenshots/02_q1_kubectl_deployments_images.png`

- **Command:** `kubectl get deployment -n bookstore -o wide`
- **Must be visible:** `backend 1/1` image `ayushpandeyap975/bookstore-backend:v2`,
  `frontend 1/1` image `ayushpandeyap975/bookstore-frontend:v1`, `postgres 1/1` image `postgres:16-alpine`.

### 03 — `screenshots/03_q1_dockerhub_images.png`

- **URL:** <https://hub.docker.com/r/ayushpandeyap975/bookstore-frontend/tags> and
  <https://hub.docker.com/r/ayushpandeyap975/bookstore-backend/tags> (two screenshots are fine:
  `03a_q1_dockerhub_frontend.png`, `03b_q1_dockerhub_backend.png`)
- **Must be visible:** repository name `ayushpandeyap975/bookstore-frontend` with tag `v1`, and
  `ayushpandeyap975/bookstore-backend` with tags `v1` and `v2` (pushed recently).

### 04 — `screenshots/04_q1_curl_books_and_order.png`

- **Commands:**
  ```powershell
  curl.exe -s -w "`nHTTP %{http_code}`n" http://localhost:30080/api/books
  curl.exe -s -w "`nHTTP %{http_code}`n" -X POST http://localhost:30080/api/orders -H "Content-Type: application/json" -d "{\"bookIds\":[1,2]}"
  ```
- **Must be visible:** the JSON array with *The Kubernetes Book* and *Designing Data-Intensive
  Applications* + `HTTP 200`, and `"message":"Demo order accepted"` with an `orderId` + `HTTP 201`.

### 05 — `screenshots/05_q1_frontend_catalogue.png`

- **URL:** <http://localhost:30080>
- **Must be visible:** the **Campus Bookstore** page with both book cards (title, author, price,
  "Place demo order" buttons) — catalogue loaded from the backend. Browser address bar showing
  `localhost:30080` is a bonus.

### 06 — `screenshots/06_q1_frontend_order_placed.png`

- **URL:** <http://localhost:30080>, click **Place demo order** on any book.
- **Must be visible:** the browser alert dialog `Demo order accepted (order ORD-...)` over the
  catalogue page. (Take quickly, before dismissing.)

### 07 — `screenshots/07_q1_ingress.png`

- **Command:**
  ```powershell
  curl.exe -s -i http://localhost:30081/api/books -H "Host: bookstore.local"
  curl.exe -s -o NUL -w "%{http_code}" http://localhost:30081/ -H "Host: bookstore.local"
  ```
- **Must be visible:** `HTTP/1.1 200 OK` with the books JSON from the Ingress port, and `200` for
  the Ingress frontend root.

### 08 — `screenshots/08_q1_probes_and_resources.png`

- **Command:**
  ```powershell
  kubectl describe deployment backend -n bookstore
  ```
  (scroll to the container section, or run
  `kubectl get deployment backend -n bookstore -o yaml | Select-String -Pattern "Probes|requests|limits|memory|cpu|httpGet|path|port" -Context 0,2`)
- **Must be visible:** `Liveness:` `http-get http://:http/health`, `Readiness:` `http-get
  http://:http/health`, `Startup: tcp-socket :http`, and `Limits: cpu 500m, memory 256Mi` /
  `Requests: cpu 100m, memory 128Mi`.

---

## Q2 — Monitoring, dashboard and alerting

### 09 — `screenshots/09_q2_metrics_endpoint.png`

- **Command:**
  ```powershell
  curl.exe -s http://localhost:30080/metrics | Select-String -Pattern "^http_requests_total|^process_cpu_seconds_total|^process_resident_memory_bytes"
  ```
- **Must be visible:** `http_requests_total{method="GET",route="/api/books",status_code="200"}`,
  a `status_code="201"` line for `/api/orders`, a `status_code="500"` line for `/api/test-error`,
  and default process metrics (`process_cpu_seconds_total`, `process_resident_memory_bytes`).

### 10 — `screenshots/10_q2_prometheus_target_up.png`

- **URL:** <http://localhost:9090/targets>
- **Must be visible:** in the `serviceMonitor/monitoring/bookstore-backend/0` group, endpoint
  `http://<pod-ip>:3000/metrics` with a blue **UP** health badge, labels `job=backend`,
  `namespace=bookstore`, `service=backend`, `endpoint=http`. Use the browser find (Ctrl+F)
  `bookstore` to scroll to it.

### 11 — `screenshots/11_q2_promql_query1.png`

- **URL:** <http://localhost:9090/graph> → paste query → **Execute**
- **Query:** `sum(rate(http_requests_total[5m]))`
- **Must be visible:** the query text, result type `vector`, and a non-zero value (~`3.x`
  req/s) with its graph. If the result is `NaN`/empty, generate traffic first.

### 12 — `screenshots/12_q2_promql_query2.png`

- **URL:** <http://localhost:9090/graph> → paste query → **Execute**
- **Query:** `sum by (status_code) (http_requests_total)`
- **Must be visible:** three rows: `status_code="200"`, `status_code="201"`,
  `status_code="500"` with increasing counts.

### 13 — `screenshots/13_q2_promql_query3.png`

- **URL:** <http://localhost:9090/graph> → paste query → **Execute** (Table tab is clearest)
- **Query:** `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))`
- **Must be visible:** a non-zero scalar value (~`0.03` cores) and the graph.

### 14 — `screenshots/14_q2_grafana_dashboard.png`

- **URL:** <http://localhost:3000/d/online-bookstore-monitoring> (login `admin` /
  `bookstore-grafana-pass`)
- **Must be visible:** the dashboard title exactly **Online Bookstore Monitoring** and all four
  panels with data and time-series/bars:
  - **HTTP Request Rate (req/s)** — line above zero
  - **HTTP Requests by Status Code** — bars for 200, 201, 500
  - **Backend CPU Usage (cores) by Pod** — line for the backend pod
  - **Backend Pod Availability (Available Replicas)** — green stat showing `1`
- Use a time range of **Last 15 minutes** (default). Run traffic for 2–3 minutes beforehand.
  A second screenshot after clicking a panel → Inspect → Data is optional.

### 15 — `screenshots/15_q2_alert_rule_config.png`

- **URL:** <http://localhost:3000/alerting/grafana/bookstore-high-5xx/view>
- **Must be visible:** rule name **Bookstore High 5xx Error Rate**, folder `Bookstore`, evaluation
  group `bookstore-alerts` with evaluation interval `1m`, pending period `2m`, and the query
  condition showing `$A > 5 && $B > 0.05` plus the A query with
  `http_requests_total{status_code=~"5.."}` and the `clamp_min(...)` denominator.

### 16 — `screenshots/16_q2_alert_normal.png`

- **URL:** <http://localhost:3000/alerting/list>
- **Must be visible:** the rule **Bookstore High 5xx Error Rate** in state **Normal** (green)
  before starting error traffic. This is the "before" state.

### 17 — `screenshots/17_q2_alert_pending.png`

- **URL:** <http://localhost:3000/alerting/list> (or the rule view)
- **Do this:** start `powershell -File monitoring\traffic.ps1 -BaseUrl http://localhost:30080 -DurationSeconds 480 -ErrorEvery 4`,
  then within the first ~1 minute screenshot.
- **Must be visible:** the same rule in state **Pending** (yellow/orange).

### 18 — `screenshots/18_q2_alert_firing.png`

- **URL:** <http://localhost:3000/alerting/list> (or the rule view)
- **Do this:** wait ~2 more minutes while error traffic continues.
- **Must be visible:** the same rule in state **Firing** (red) with the alert instance listed.

### 19 — `screenshots/19_q2_alert_back_to_normal.png`

- **Do this:** stop the traffic script, wait ~5–6 minutes for the errors to leave the 5-minute
  `rate()` window, then screenshot <http://localhost:3000/alerting/list>.
- **Must be visible:** the rule back in state **Normal**.

### 20 — `screenshots/20_q2_monitoring_pods.png`

- **Commands:**
  ```powershell
  helm list -n monitoring
  kubectl get pods,svc -n monitoring
  kubectl get servicemonitor -n monitoring
  ```
- **Must be visible:** Helm release `monitoring` status `deployed`; pods
  `monitoring-grafana`, `monitoring-kube-prometheus-operator`, `monitoring-kube-state-metrics`,
  `monitoring-prometheus-node-exporter` and
  `prometheus-monitoring-kube-prometheus-prometheus-0` all Ready; service
  `monitoring-kube-prometheus-prometheus` port 9090 and `monitoring-grafana` port 80;
  ServiceMonitor `bookstore-backend`.

---

## Optional extra screenshots

| File name | Command / URL | What to show |
|---|---|---|
| `screenshots/21_q1_secret_configmap.png` | `kubectl get configmap bookstore-config -n bookstore -o yaml` and `kubectl get secret bookstore-db-secret -n bookstore` | ConfigMap with `DB_HOST: postgres.bookstore.svc.cluster.local`, Secret listed (values not printed) |
| `screenshots/22_q2_alert_firing_rule_view.png` | <http://localhost:3000/alerting/grafana/bookstore-high-5xx/view> while firing | Firing badge + alert instance with labels `severity=warning`, `service=bookstore` |
| `screenshots/23_q2_prometheus_config.png` | <http://localhost:9090/config> | `job_name: serviceMonitor/monitoring/bookstore-backend/0` with `metrics_path: /metrics` |
| `screenshots/24_q2_grafana_datasource.png` | <http://localhost:3000/connections/datasources> | Prometheus datasource `http://monitoring-kube-prometheus-prometheus.monitoring:9090/` |

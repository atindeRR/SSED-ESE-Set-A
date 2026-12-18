# Bookstore monitoring

## Deploy

Use `export KUBECONFIG="$PWD/.local/kubeconfig"` before the commands below when using this repository's dedicated Kind cluster.

Run from the repository root. The `bookstore` namespace, backend Deployment/Service (`backend:3000`), a default dynamic StorageClass, and Secret `grafana-admin` with key `admin-password` must already exist. No password is committed. Grafana user is **admin**; the Secret supplies the initial password. Existing Grafana PVC databases retain their password even if the Secret changes.

```sh
kubectl apply -k monitoring/
kubectl -n bookstore rollout status deployment/prometheus --timeout=180s
kubectl -n bookstore rollout status deployment/kube-state-metrics --timeout=180s
kubectl -n bookstore rollout status deployment/grafana --timeout=180s
```

In separate terminals, using the same kubeconfig as the application:

```sh
kubectl -n bookstore port-forward --address 127.0.0.1 svc/prometheus 9090:9090
kubectl -n bookstore port-forward --address 127.0.0.1 svc/grafana 3002:3000
```

Prometheus: http://127.0.0.1:9090 ; targets: http://127.0.0.1:9090/targets

Grafana: http://127.0.0.1:3002 ; dashboard: http://127.0.0.1:3002/d/bookstore-monitoring

All Services are ClusterIP. Grafana authentication is mandatory; anonymous access and signup are disabled. Prometheus has no built-in login here: keep port-forwards loopback-only and do not expose it publicly.

## Contents and resource budget

- Prometheus `prom/prometheus:v3.8.0`: 100m CPU/192Mi requested, 500m/384Mi limit. `prometheus-data` PVC 1Gi; retention 24h and 512MB. The smaller retention bound wins.
- Grafana `grafana/grafana:12.3.1`: 100m/128Mi requested, 500m/256Mi limit. `grafana-data` PVC 512Mi; dashboard, datasource and alert files are provisioned through generated ConfigMaps.
- kube-state-metrics `registry.k8s.io/kube-state-metrics/kube-state-metrics:v2.17.0`: 25m/32Mi requested, 100m/64Mi limit. Only bookstore Pods/Deployments and three readiness/replica metrics are collected.
- Deployment/Service names: `prometheus` (9090), `grafana` (3000), `kube-state-metrics` (8080). Each Deployment has one replica and bounded resources. PVCs use the cluster's default StorageClass. A cluster without dynamic storage requires suitable PVs or an explicit StorageClass before applying.
- Prometheus ServiceAccount `prometheus` uses ClusterRole/ClusterRoleBinding `bookstore-prometheus` for node discovery and API-server node proxy access. Node proxy access is powerful; this is a local single-node lab configuration, not a multi-tenant RBAC boundary. TLS verifies the API server's service-account CA. Only bookstore CPU series are retained from cAdvisor.
- kube-state-metrics uses namespace-scoped Role/RoleBinding and ServiceAccount `kube-state-metrics`. It needs no cluster-wide workload permissions.

## Scrape paths

`job="bookstore-backend"` scrapes `backend.bookstore.svc.cluster.local:3000/metrics` every 15s. The backend excludes `/health` and `/metrics` from `http_requests_total`, so neither probes nor monitoring traffic inflate request rates or suppress the error ratio. Traffic must actually reach application API routes.

`job="kubernetes-cadvisor"` discovers nodes and scrapes `https://kubernetes.default.svc/api/v1/nodes/<node>/proxy/metrics/cadvisor`. These are real container CPU counters from the Kind node's kubelet, not a Node.js process CPU substitute or native macOS CPU statistics. The retained `namespace`, `pod`, and `container` labels support the CPU dashboard. `job="kube-state-metrics"` scrapes actual Kubernetes readiness state.

## Three required PromQL queries

Execute these in Prometheus and save the real outputs/screenshots after generating API traffic and allowing several scrapes:

**1. HTTP request rate (requests/second, five-minute smoothed rate)**

```promql
sum(rate(http_requests_total[5m]))
```

**2. HTTP requests grouped by status code (cumulative counters, reset on restart)**

```promql
sum by (status_code) (http_requests_total)
```

**3. All container CPU usage in the bookstore namespace (CPU cores)**

```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```

One CPU core means one CPU-second consumed per second. This third query includes monitoring and database containers too; the dashboard deliberately narrows it to backend Pods:

```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore",pod=~"backend-.*",container!="",container!="POD"}[5m]))
```

The dashboard's request panels scope the first two queries to `job="bookstore-backend"`. Its fourth panel is actual ready backend Pod count:

```promql
sum(kube_pod_status_ready{namespace="bookstore",pod=~"backend-.*",condition="true"})
```

The dashboard title is exactly **Online Bookstore Monitoring**, UID `bookstore-monitoring`, datasource UID `prometheus`. Exported JSON is `grafana/dashboards/online-bookstore.json`.

## Unified alert

Rule UID **bookstore-high-5xx**, group **bookstore-http**, folder **Bookstore**. Condition: 5xx ratio strictly above 5%, with total application traffic at least 0.1 requests/second, continuously for **2m**. Evaluates every **15s**. The alert uses a **one-minute** rate window for a responsive controlled demonstration; the required request/CPU dashboard queries retain their five-minute windows.

Query A produces the guarded error percentage:

```promql
(
  (
    (sum(rate(http_requests_total{job="bookstore-backend",status_code=~"5.."}[1m])) or vector(0))
    / clamp_min(sum(rate(http_requests_total{job="bookstore-backend"}[1m])), 0.001)
  ) * 100
  and on() (sum(rate(http_requests_total{job="bookstore-backend"}[1m])) >= 0.1)
) or vector(0)
```

B reduces A with `last`; C is a threshold expression `B > 5`. The outer `or vector(0)` supplies a normal zero during idle/insufficient-traffic periods; the inner one handles the absence of any 5xx series. Upstream scrape availability must be verified separately: this ratio rule intentionally does not function as a backend-down alert. Evaluation errors use Error state. External email delivery is not required and no delivery channel credentials are provisioned.

**Important Grafana 12.3.1 detail:** default scheduler ticks are 10s, so 15s evaluation is not valid with defaults. `grafana/grafana.ini` explicitly enables `configurableSchedulerTick`, sets `scheduler_tick_interval=15s` and `min_interval=15s`. Merely setting a 15s rule interval is not enough. This exact configuration was exercised against the pinned Grafana image and its provisioned group API returned `interval: 15`.

### Controlled live demonstration

The parent application must have `ENABLE_TEST_ERRORS=true` to enable `/api/test-error`. Do not replace metrics with fabricated series for the live demonstration. Port-forward backend only to a loopback test port:

```sh
kubectl -n bookstore port-forward --address 127.0.0.1 svc/backend 13000:3000
```

Generate success traffic first; for a bounded firing test run one API request every 0.5 seconds for three minutes (errors are intentional):

```sh
python3 - <<'PY'
import time, urllib.request, urllib.error
end = time.monotonic() + 180
while time.monotonic() < end:
    try:
        urllib.request.urlopen('http://127.0.0.1:13000/api/test-error', timeout=3).close()
    except urllib.error.HTTPError as exc:
        if exc.code != 500:
            raise
        exc.close()
    time.sleep(0.5)
PY
```

Observe Normal -> Pending -> Alerting in Grafana; capture actual state, health and rule definition. To recover, stop error traffic and send successful `/api/books` requests for at least 90 seconds. Depending on scrape/evaluation phase, transitions take additional seconds; do not infer firing from elapsed time alone. Disable `ENABLE_TEST_ERRORS` when finished if no longer needed.

For authenticated API evidence use user `admin` and the locally protected password (do not commit credentials):
- `/api/v1/provisioning/alert-rules/bookstore-high-5xx` for definition.
- `/api/prometheus/grafana/api/v1/rules` for evaluated Grafana-managed state.
- `/api/dashboards/uid/bookstore-monitoring` for the loaded dashboard.
- `/api/datasources/uid/prometheus/health` for the datasource connection.

## Validation performed and reproducible checks

`kubectl kustomize monitoring/` renders all resources and ConfigMap references. Every YAML and dashboard JSON was parsed. Prometheus 3.8.0 `promtool check config` passed with placeholder service-account files mounted only for offline configuration validation. Six real promtool expression tests pass: 10% errors, no 5xx series, insufficient traffic, zero traffic, exactly 5%, and all traffic failing. These are explicitly **unit tests**, not cluster telemetry.

```sh
docker run --rm --network none --entrypoint promtool \
  -v "$PWD/monitoring:/tests:ro" prom/prometheus:v3.8.0 \
  test rules /tests/alert-expression-tests.yaml
```

A temporary real Grafana 12.3.1 container returned healthy database, the provisioned datasource UID, all four dashboard panels, the file-provisioned alert with `for=2m`, rule-group interval=15, and HTTP 401 for unauthenticated dashboard API requests. That validation container was removed. Those isolated checks alone do not prove cluster health: verify live scrape status, cAdvisor labels/data, readiness vectors and alert transitions on each fresh deployment using the procedure below.

## Automated live evidence

With the application and monitoring port-forwards running (frontend 8080, Prometheus 9090, Grafana 3002):

```sh
python3 scripts/collect-monitoring.py
python3 scripts/alert-demo.py
# Optional browser capture using locally installed Google Chrome:
uv run --with playwright python scripts/screenshots.py
```

The bounded alert demonstration takes approximately 13 minutes, generates actual HTTP requests, patches only the lab ConfigMap flag and restarts the backend to enable/disable controlled errors, records evaluated states every 15 seconds, and asserts Pending/Firing/recovered transitions. It restores `ENABLE_TEST_ERRORS=false` in a `finally` block. A forced process kill can bypass cleanup: check the ConfigMap and disabled endpoint manually after interruption. Backend port-forwards attach to a Pod and may need restarting after rollout; the demo uses frontend nginx so it does not depend on a stale backend port-forward.

The December 18, 2026 cluster run completed with all three scrape targets UP, real cAdvisor CPU vectors, actual backend readiness, and Normal -> Pending -> Firing -> Normal alert transitions. See `evidence/alert-test.json`, `evidence/q2-verification.json`, the live dashboard export and screenshots. A historical unit test is never substituted for those live samples.

Official version-matched references consulted:
- Grafana provisioning sample: https://github.com/grafana/grafana/blob/v12.3.1/conf/provisioning/alerting/sample.yaml
- Grafana scheduler configuration implementation: https://github.com/grafana/grafana/blob/v12.3.1/pkg/setting/setting_unified_alerting.go
- kube-state-metrics image/probes: https://github.com/kubernetes/kube-state-metrics/blob/v2.17.0/examples/standard/deployment.yaml

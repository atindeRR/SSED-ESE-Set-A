# Q2 Part B & C Verification Evidence — Grafana Dashboard & Alerting

## 1. Deployed Grafana & Provisioned Files

- [k8s/monitoring/05-grafana-config.yaml](file:///d:/SSED-ESE-Set-A/k8s/monitoring/05-grafana-config.yaml): Prometheus data source (`http://prometheus.monitoring.svc.cluster.local:9090`, `uid: prometheus`, default) and dashboard provider
- [k8s/monitoring/05b-grafana-dashboard-cm.yaml](file:///d:/SSED-ESE-Set-A/k8s/monitoring/05b-grafana-dashboard-cm.yaml): Dashboard ConfigMap synced from [grafana/online-bookstore-monitoring.json](file:///d:/SSED-ESE-Set-A/grafana/online-bookstore-monitoring.json)
- [k8s/monitoring/05c-grafana-alerting-cm.yaml](file:///d:/SSED-ESE-Set-A/k8s/monitoring/05c-grafana-alerting-cm.yaml): Alerting ConfigMap synced from [grafana/alert-rules.yaml](file:///d:/SSED-ESE-Set-A/grafana/alert-rules.yaml)
- [k8s/monitoring/06-grafana.yaml](file:///d:/SSED-ESE-Set-A/k8s/monitoring/06-grafana.yaml): Grafana Deployment (`grafana/grafana:11.4.0`) + NodePort Service (`3000:30300/TCP`)
- Exported Dashboard JSON: [grafana/online-bookstore-monitoring.json](file:///d:/SSED-ESE-Set-A/grafana/online-bookstore-monitoring.json)
- Alert Rule Definition: [grafana/alert-rules.yaml](file:///d:/SSED-ESE-Set-A/grafana/alert-rules.yaml)

## 2. Monitoring Namespace Status (`kubectl get pods,svc -n monitoring`)

```text
NAME                                      READY   STATUS    RESTARTS      AGE
pod/grafana-785bf586db-x2kn7              1/1     Running   0             5m26s
pod/kube-state-metrics-57bc5db7b7-mg7mv   1/1     Running   2 (15m ago)   37m
pod/prometheus-fd7755fcb-kz68v            1/1     Running   1 (15m ago)   37m

NAME                         TYPE        CLUSTER-IP      EXTERNAL-IP   PORT(S)          AGE
service/grafana              NodePort    10.98.58.81     <none>        3000:30300/TCP   13m
service/kube-state-metrics   ClusterIP   10.97.31.127    <none>        8080/TCP         37m
service/prometheus           NodePort    10.98.193.167   <none>        9090:30090/TCP   37m
```

## 3. Grafana Browser Access & Local Credentials

- **Grafana URL (active `minikube service grafana -n monitoring --url` tunnel):** `http://127.0.0.1:6689`
- **Local Login Credentials:** Username `admin`, Password `admin` (configured for local Minikube use via `GF_SECURITY_ADMIN_USER` / `GF_SECURITY_ADMIN_PASSWORD`)

## 4. Dashboard: `"Online Bookstore Monitoring"`

Verified all 4 panels via Grafana API (`/api/dashboards/uid/online-bookstore-monitoring` and `/api/datasources/proxy/uid/prometheus/api/v1/query`):

| Panel ID | Title | Type | PromQL Query | Observed Value |
|---:|---|---|---|---|
| 1 | `HTTP Request Rate` | `timeseries` | `sum(rate(http_requests_total[5m]))` | `2.795` req/s |
| 2 | `HTTP Requests by Status Code` | `timeseries` | `sum by (status_code) (http_requests_total)` | `200`: `1021`, `500`: `55` |
| 3 | `Backend CPU Usage` | `timeseries` | `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container="backend"}[5m]))` | `0.0189` cores |
| 4 | `Backend Pod Readiness` | `stat` | `kube_pod_status_ready{namespace="bookstore", pod=~"backend-.*", condition="true"}` | `1` (`Ready`) |

## 5. Alert Rule & Verified State Lifecycle

- **Rule Name:** `High HTTP 5xx Error Rate` (`uid: bookstore-high-5xx-rate`, group `bookstore-alerts`, evaluation interval `20s`, pending duration `for: 2m`)
- **Expression A (5xx error %):** `((sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100`
- **Expression B (minimum traffic guard):** `sum(rate(http_requests_total[5m]))`
- **Condition C:** `$A > 5 && $B > 0.1` (requires both >5% 5xx rate and >0.1 req/s total traffic to avoid false alerts when idle)

### Controlled Test & Observed Transitions
1. **Initial State (`Normal`):** `state: inactive`, `health: ok` (`0%` 5xx rate).
2. **Error Injection:** Sent controlled `POST /api/books` requests with invalid `price` (`"invalid"`), triggering HTTP `500` responses (`30` + `25` = `55` errors) while `GET /api/books` continued returning HTTP `200` with 2 seeded books.
3. **`Pending` Transition (`2026-12-18T05:26:00Z`):** `5xx Error Rate`: `20.49%`, `Total req/s`: `0.46`, rule state: `pending` (`state: Pending`).
4. **`Firing` Transition (`2026-12-18T05:28:00Z`):** After 2 continuous minutes above 5%, rule state became `firing` (`state: Alerting`), Alertmanager active alerts: `1` (`19.72%` 5xx, `0.46 req/s`).
5. **Recovery to `Normal` (`2026-12-18T05:29:20Z`):** Stopped error injection and sent `700` normal `GET /api/books` (`200 OK`) requests; 5xx error rate dropped to `3.07%` (`Total req/s`: `2.79`) and rule returned to `inactive` (`state: Normal`, `0` active Alertmanager alerts).

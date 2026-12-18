# Manual Screenshots Checklist

Save the following screenshots in this directory (`./screenshots/`) before submitting your Pull Request and Moodle submission:

1. `01-bookstore-frontend.png` — Frontend UI at `http://localhost:30081` showing loaded books and a demo order confirmation.
2. `02-k8s-resources.png` — Terminal output of `kubectl get pods,svc,pvc -n bookstore` and `kubectl get pods,svc -n monitoring`.
3. `03-backend-metrics.png` — `/metrics` endpoint output (`http://localhost:30081/metrics`) showing `http_requests_total` and `process_cpu_seconds_total`.
4. `04-prometheus-targets.png` — Prometheus UI (`http://localhost:30090/targets`) showing `bookstore-backend`, `kubernetes-cadvisor`, `kube-state-metrics`, and `prometheus` all `UP`.
5. `05-promql-query1.png` — Prometheus UI executing `sum(rate(http_requests_total[5m]))`.
6. `06-promql-query2.png` — Prometheus UI executing `sum by (status_code) (http_requests_total)`.
7. `07-promql-query3.png` — Prometheus UI executing `sum(rate(container_cpu_usage_seconds_total{id="/kubepods"}[5m]))`.
8. `08-grafana-dashboard.png` — Grafana UI (`http://localhost:30300`) showing `"Online Bookstore Monitoring"` with all 4 panels populated.
9. `09-grafana-alert-rule.png` — Grafana Alerting UI (`http://localhost:30300/alerting/list`) showing `"Bookstore High 5xx Error Rate"` rule and state (`Pending` / `Firing`).

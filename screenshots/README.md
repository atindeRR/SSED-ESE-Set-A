# Screenshots & Evidence Checklist

Capture and save the following screenshots inside this `screenshots/` directory before submitting your Pull Request and Moodle upload:

## Q1 — Docker & Kubernetes Evidence
1. `01-docker-images.png` — Output of `docker images "priyeshthinks/*"` showing `bookstore-frontend:v1` and `bookstore-backend:v1`.
2. `02-docker-hub-push.png` — `docker push` output and Docker Hub repository page (`priyeshthinks/bookstore-frontend` & `priyeshthinks/bookstore-backend`).
3. `03-k8s-resources.png` — Output of `kubectl get pods,svc,pvc,cm,secret,ingress -n bookstore` showing all pods `Running` and PVC `Bound`.
4. `04-bookstore-ui-order.png` — Online Bookstore frontend in browser (`http://localhost:18081`) displaying book catalogue and successful `"Demo order accepted"` alert.

## Q2 — Prometheus, Grafana & Alerting Evidence
5. `05-prometheus-targets.png` — Prometheus **Status -> Targets** showing `serviceMonitor/monitoring/bookstore-backend/0` as `UP`.
6. `06-promql-query1-rate.png` — Prometheus Graph output for `sum(rate(http_requests_total[5m]))`.
7. `07-promql-query2-status.png` — Prometheus Graph output for `sum by (status_code) (http_requests_total)`.
8. `08-promql-query3-cpu.png` — Prometheus Graph output for `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))`.
9. `09-grafana-datasource.png` — Grafana **Connections -> Data sources** showing `Prometheus` configured and working.
10. `10-grafana-dashboard.png` — Grafana **Online Bookstore Monitoring** dashboard displaying all 4 panels with data.
11. `11-grafana-alert-rule.png` — Grafana **Alerting -> Alert rules** showing `BookstoreHighHTTP5xxErrorRate` configuration (`> 5%`, `for: 2m`, min-traffic guard).
12. `12-grafana-alert-firing.png` — Grafana Alert rule in `Firing` / `Alerting` state during controlled 5xx test.

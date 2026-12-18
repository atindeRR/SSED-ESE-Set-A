# Evidence Index — SSED ESE Set A (Online Bookstore)

- **Student:** Shreya Mittal (Roll Number: 240, KIET)
- **Repository:** `Shreya-82/SSED-ESE-Set-A`

## Verification Reports & Command Evidence
- [`q1-verification.md`](q1-verification.md) — Q1 end-to-end Kubernetes deployment, health probes, order placement, PostgreSQL PVC persistence, resource limits, and Docker registry audit.
- [`metrics-verification.md`](metrics-verification.md) — Phase 6 backend `/metrics` instrumentation verification across 2xx, 4xx, and 5xx requests.
- [`alerting-verification.md`](alerting-verification.md) — Phase 10 controlled HTTP 5xx alert lifecycle trace (`Normal -> Pending -> Firing (after 2m) -> Normal`).
- [`q2-verification.md`](q2-verification.md) — Requirement-by-requirement Q2 PASS/FAIL matrix and audit.
- [`command-outputs.md`](command-outputs.md) — Fresh live `kubectl`, `curl`, Prometheus, Grafana, and `docker image ls` outputs.

## Captured UI Screenshots (`screenshots/`)
- `screenshots/frontend-catalogue.png` — Campus Bookstore UI displaying 4 seeded books and persisted PostgreSQL demo orders (`ORD-1797570978585-631`, `ORD-1797570818352-458`).
- `screenshots/prometheus-targets.png` — Prometheus Target Health showing `bookstore-backend`, `kubernetes-cadvisor`, and `prometheus` all `UP`.
- `screenshots/prometheus-query-rate.png` — PromQL Query 1 (`sum(rate(http_requests_total[5m]))`).
- `screenshots/prometheus-query-status.png` — PromQL Query 2 (`sum by (status_code) (http_requests_total)`).
- `screenshots/prometheus-query-cpu.png` — PromQL Query 3 (`sum(rate(container_cpu_usage_seconds_total{namespace="bookstore",container!="",container!="POD"}[5m]))`).

## Remaining Manual Browser Screenshots (Optional)
Grafana authentication is enabled (`grafana-admin-secret`), so automated unauthenticated headless captures stop at the login screen. To capture Grafana UI screenshots manually after starting `kubectl port-forward -n monitoring svc/grafana 30300:3000` and logging in with your `.env.grafana` credentials:
1. Open **Dashboards -> Online Bookstore Monitoring** and save `evidence/screenshots/grafana-dashboard.png`.
2. Open **Alerting -> Alert rules -> Online Bookstore - High HTTP 5xx Error Rate** and save `evidence/screenshots/grafana-alert-rule.png` (and optional firing state during the `/api/debug/error` test).

# Deployment evidence

Screenshots in this folder were captured from the running Minikube deployment and live Grafana/Prometheus interfaces. They are genuine captures; no images or application responses were synthesized.

## Captured evidence

- `02-bookstore-frontend-catalogue.png` — deployed frontend loaded through the frontend Service port-forward; both catalogue entries are visible.
- `05-prometheus-backend-targets-up.png` — backend scrape targets are UP (2/2).
- `06-promql-http-request-rate.png` — live HTTP request rate query result.
- `07-promql-requests-by-status.png` — live request rate grouped by status code, including controlled test traffic.
- `08-promql-container-cpu.png` — live backend container CPU query.
- `09-grafana-dashboard-upper.png` and `10-grafana-dashboard-lower.png` — the four live dashboard panels across two captures: HTTP request rate, status code groups, backend CPU, and backend Pod readiness (2).
- `11-grafana-alert-firing.png` — Grafana alert list during the controlled firing demonstration.
- `12-grafana-alert-configuration-and-firing.png`, `13-grafana-alert-evaluation.png`, and `14-grafana-alert-pending-period.png` — managed alert details and its 5% threshold, minimum traffic condition, evaluation, and 2-minute pending duration.

## Demo order evidence limitation

`03-bookstore-demo-order.png` is **not present**. The backend implements `POST /api/orders` and the original submission was separately verified as HTTP 201, returning order ID `ORD-1`. It does not implement a GET order lookup/status route, and the original POST response was not retained for a new screenshot. The separate [`03-bookstore-order-persistence.txt`](03-bookstore-order-persistence.txt) evidence file contains the actual output of a read-only PostgreSQL query for `ORD-1`: book IDs `{1}`, created at `2026-12-18 06:03:33 UTC`. This confirms database persistence; it is not a screenshot of the original HTTP response. A genuine terminal screenshot could not be captured because the desktop screenshot bridge did not expose the terminal window. No order was created for this evidence request, and no screenshot was fabricated.

To obtain the missing API response screenshot, a future verification would need a read-only order retrieval endpoint or the original HTTP 201 response retained from the initial POST. Adding an endpoint or creating another order was outside this evidence-only request.

## Kubernetes workload evidence limitation

A separate Kubernetes status screenshot was not captured in this run. Final live `kubectl get pods,svc,pvc -n bookstore -o wide` output showed the backend and frontend replicas, Grafana, Prometheus, kube-state-metrics, and PostgreSQL Ready; the original `postgres-data` 2 GiB PVC remains Bound to its existing PV. The command output was verified in the terminal tool but no desktop terminal window was available for a genuine UI screenshot.

See [`local-setup-verification.md`](local-setup-verification.md) for observed results and command details.

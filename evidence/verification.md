# Local deployment evidence

Captured from the local Minikube deployment on 2026-12-18. No credentials are included.

- Published branch: `Akash030807/SSED-ESE-Set-A` (`codex/akash-gupta-set-a-complete`).
- Pull request: https://github.com/atindeRR/SSED-ESE-Set-A/pull/61.

## Deployment

- Cluster: `minikube` using Docker driver.
- Namespace: `bookstore`.
- Workloads: PostgreSQL, 2 backend replicas, 2 frontend replicas, Prometheus, and Grafana reported `Running` and `Ready`.
- PostgreSQL PVC `postgres-data`: `Bound`, 2 GiB (`standard` StorageClass).
- Services: backend and PostgreSQL are `ClusterIP`; frontend and Grafana are `NodePort`; Prometheus is `ClusterIP`.
- Images built and published as `akashkr03/bookstore-api:1.0.0` (`sha256:aa5a595667c3493459993e08822ce3f1134639c103f2085140a76a4e3074875b`) and `akashkr03/bookstore-frontend:1.0.0` (`sha256:3a447c1ef74d9c5bd8d34aa8f04f2be7df0ef70e43fe56277235b39ef7161896`); the same tags are loaded into Minikube.

## Application checks

- `GET /api/books`: HTTP 200; returned two seeded books.
- `POST /api/orders` with `{"bookIds":[1]}`: HTTP 201, `Demo order accepted`.
- `GET /metrics`: HTTP 200 and includes `http_requests_total`.
- Frontend screenshot: `bookstore-frontend.png`.

## Prometheus and Grafana

- Prometheus Targets page showed 2/2 `bookstore-backend` targets `UP`, cAdvisor `UP`, and Prometheus `UP`. Screenshot: `prometheus-targets.png`.
- Grafana screenshot `grafana-dashboard.png` shows all four provisioned panels with request-rate, status-code, cAdvisor CPU, and backend scrape availability data. The temporary read-only view setting used to capture it was removed; unauthenticated Grafana API access returned HTTP 401 afterward, while authenticated health returned HTTP 200.
- `sum(rate(http_requests_total[5m]))`: returned data.
- `sum by (status_code) (http_requests_total)`: returned separate status-code series.
- `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))`: returned data.
- Grafana `/api/health`: `ok`; Grafana 11.3.1.
- Grafana provisioned the `Online Bookstore Monitoring` dashboard with four panels and alert rule `Bookstore HTTP 5xx rate above 5 percent` (`for: 2m`, 30-second group interval, no-data treated as OK).
- The alert was demonstrated with 100 invalid-price book API requests. All returned HTTP 500 and inserted no book records; Prometheus reached `firing` and Grafana reported the alert active. The rule requires traffic above 0.05 requests/second to avoid alerting during idle periods. Screenshots: `prometheus-alert.png` and `grafana-alert-rule.png`.

## Local environment note

The optional HPA manifest is included but not applied in this host setup because Minikube's `metrics-server` could not reach the node kubelet. This does not affect the required Prometheus CPU dashboard panel, which was populated from cAdvisor through the Kubernetes API proxy. The dashboard JSON export is also included in `grafana/dashboards/`.

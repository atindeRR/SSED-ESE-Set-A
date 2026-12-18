# SSED ESE Set A submission

| Student | University roll number | Branch | Section |
|---|---|---|---|
| Abhishek Tripathi | `202401100300010` | CSE AI | A |

- [Personal GitHub fork](https://github.com/AbhishekTripathi2005/SSED-ESE-Set-A)
- [Mandatory pull request #3](https://github.com/atindeRR/SSED-ESE-Set-A/pull/3) from `AbhishekTripathi2005:codex/set-a-bookstore` to `atindeRR:main`
- [Bookstore](http://127.0.0.1:8080/), [Prometheus](http://127.0.0.1:9090/targets), [Grafana dashboard](http://127.0.0.1:3001/d/bookstore-monitoring/online-bookstore-monitoring), and [Grafana alert](http://127.0.0.1:3001/alerting/grafana/bookstore-http-5xx/view)
- [Frontend image](https://hub.docker.com/r/abhishektri2005/bookstore-frontend/tags) and [backend image](https://hub.docker.com/r/abhishektri2005/bookstore-backend/tags), both tagged `v1.0`
- [Setup and reproduction](README.md#set-a-implementation), [source and evidence index](evidence/README.md)

The application uses Minikube v1.39.0 with Kubernetes v1.37.0. `bookstore` holds the application and `bookstore-monitoring` holds its monitoring workloads. The primary URLs use loopback port-forwards. The storefront also worked at `http://192.168.49.2:31213/` from WSL.

## Q1 — Containerization and Kubernetes deployment

| Component | Marks available | Verification |
|---|---:|---|
| Frontend and backend Dockerfiles and builds | 6 | Both builds succeeded. Compose brought up Nginx, Express, and PostgreSQL and returned the catalogue. [Compose smoke test](evidence/compose-smoke.txt) |
| Image tagging and registry push | 4 | Docker Hub returned HTTP 200 for anonymous requests for both `v1.0` manifests, with digests matching the pushes. [Registry verification](evidence/docker-registry-verification.txt) |
| Namespace, Deployments and Services | 10 | All three application Deployments reported `1/1`. PostgreSQL and backend Services used ClusterIP. [Deployment verification](evidence/verification.txt) |
| ConfigMap and Secret | 4 | The ConfigMap held the host, DB name and ports. The verification records the Secret key names and lengths. [Deployment verification](evidence/verification.txt) |
| PostgreSQL PVC and persistence | 4 | The 1 GiB PVC was Bound. The PostgreSQL system identifier and two catalogue rows persisted across Pod replacement. [Persistence check](evidence/postgres-persistence.txt) |
| Frontend access and API connectivity | 4 | The storefront and same-origin API worked through the NodePort and port-forward. [NodePort check](evidence/nodeport.txt) |
| Resources and health probes | 4 | Frontend and backend had CPU and memory requests and limits. Backend readiness and liveness used `/health`. [Deployment verification](evidence/verification.txt) |
| Demonstration and deployment evidence | 4 | The UI rendered two seeded books. A demo order for book ID `1` returned HTTP 201 with an order ID. [Catalogue screenshot](evidence/catalogue.jpg) · [API response](evidence/verification.txt) |
| Documentation and submission | 4 | The original exam paper, setup commands, manifests, evidence and reproduction instructions are included. [README](README.md) |

The NodePort was used for external storefront access. The optional Ingress template is available for clusters with an Nginx controller.

## Q2 — Monitoring and alerting

| Component | Marks available | Verification |
|---|---:|---|
| Backend metrics and instrumentation | 6 | `/metrics` returned `http_requests_total` with status labels and default process metrics. [Metrics output](evidence/verification.txt) |
| Prometheus configuration and target verification | 6 | The backend Service, authenticated kubelet cAdvisor endpoint and kube-state-metrics target were all `UP`. [Targets screenshot](evidence/prometheus-targets.jpg) |
| Three live PromQL queries and interpretation | 8 | All three queries returned series. [Request rate](evidence/promql-request-rate.jpg) is measured in requests per second. [Counts by status](evidence/promql-status-count.jpg) are cumulative for the current process. [Container CPU](evidence/promql-container-cpu.jpg) is measured in cores. |
| Grafana data source and dashboard | 15 | The Grafana data source API reported `OK`. The live dashboard rendered the rate, status counts, cAdvisor backend CPU and one Ready backend Pod from kube-state-metrics. [Dashboard screenshot](evidence/grafana-dashboard.jpg) · [Importable JSON](grafana/bookstore-dashboard.json) |
| Grafana alert and demonstration | 10 | The Grafana-managed rule evaluates every 30 seconds and alerts when the 5xx share exceeds 5% for two minutes with at least 0.05 application requests/sec. [Rule screenshot](evidence/grafana-alert-rule.jpg) · [Firing screenshot](evidence/grafana-alert-firing.jpg) · [Provisioning](grafana/alerts.yaml) |
| Verification and documentation | 5 | The verification script checks the full deployment, an HTTP 201 order, all three PromQL queries, panel data, and Grafana alert configuration. [Initial verification](evidence/verification.txt) · [Post-demo verification](evidence/final-verification.txt) |

The Prometheus screenshots recorded about `0.196` HTTP requests per second, `60` HTTP 200 responses, `1` HTTP 201 response, `2` HTTP 400 responses, and about `4.95` millicores across the bookstore application containers. The request rate includes probes and scrapes. The HTTP counts represent counter values at the time of capture.

For the alert test, requests to the temporary loopback-only route produced real HTTP 503 responses. On 18 December 2026, Grafana began Pending at `04:23:40 UTC`, became Firing at `04:25:40 UTC`, and returned to Normal at `04:32:10 UTC`. Prometheus measured a 57.07% application error rate and a 503 counter of 354 during the firing window. The Grafana dashboard screenshot includes this test traffic and the brief overlap of Ready Pods during the rollout. After cleanup the test route returned HTTP 404 and the end-to-end checks passed. [Alert evaluation](evidence/alert-demonstration.txt) · [Prometheus sample](evidence/alert-live-metrics.txt) · [Post-demo checks](evidence/final-verification.txt) · [Recovery](evidence/alert-recovery.txt)

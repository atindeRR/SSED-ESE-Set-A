# Screenshot and Evidence Checklist

Genuine captures are saved under `artifacts/evidence/`. Kubernetes execution output is in `artifacts/execution/kubernetes-verification.txt`.

| Filename | Command or screen | Expected evidence | Requirement |
|---|---|---|---|
| `01-docker-build.png` | `docker compose build` | Both images build successfully | Q1 Dockerfiles |
| `02-compose-services.png` | `docker compose ps` | db, backend, frontend, Prometheus and Grafana running | Q1 deployment |
| `03-book-catalogue.png` | Open `http://localhost:8080` | Two starter books displayed | Q1 catalogue |
| `04-demo-order.png` | Click **Place demo order** | Accepted order message and order ID | Q1 order |
| `05-k8s-pods.png` | `kubectl get pods -n bookstore -o wide` | All application Pods Ready | Q1 Kubernetes |
| `06-k8s-services-pvc.png` | `kubectl get svc,pvc,ingress -n bookstore` | Services, Bound PVC and Ingress | Q1 resources |
| `07-api-tests.png` | GET books and POST order with curl | JSON catalogue and HTTP 201 order | Q1 connectivity |
| `08-metrics.png` | Open `/metrics` on backend port-forward | `http_requests_total` and process metrics | Q2 metrics |
| `09-prometheus-target.png` | Prometheus **Status > Target health** | `bookstore-backend` is UP | Q2 scrape |
| `10-promql-rate.png` | Run `sum(rate(http_requests_total[5m]))` | Non-empty request rate | Q2 query 1 |
| `11-promql-status.png` | Run `sum by (status_code) (http_requests_total)` | Counts grouped by code | Q2 query 2 |
| `12-promql-cpu.png` | Run required container CPU query | CPU series for bookstore containers | Q2 query 3 |
| `13-grafana-dashboard.png` | Grafana dashboard | Four required panels with data | Q2 Grafana |
| `14-grafana-alert-rule.png` | Grafana Alerting rule details | 5%, 2 minute condition and evaluation | Q2 alert |
| `15-alert-firing.png` | Generate controlled errors for over 2 minutes | Alert Pending/Firing; stop test afterward | Q2 alert demo |
| `16-k8s-book-catalogue.png` | Open Kubernetes port-forward at `http://localhost:18080` | Live Kubernetes catalogue | Q1 Kubernetes application |
| `17-k8s-prometheus-targets.png` | Kubernetes Prometheus **Target health** | Two backend and cAdvisor targets UP | Q2 Kubernetes scrape |
| `18-k8s-alert-firing.png` | Kubernetes Prometheus Alerts | `BookstoreHigh5xxErrorRate` FIRING | Q2 Kubernetes alert |
| `19-k8s-grafana-dashboard.png` | In-cluster Grafana dashboard | Four populated required panels | Q2 Kubernetes Grafana |
| `20-k8s-promql-request-rate.png` | Required request-rate PromQL | Live Kubernetes request rate | Q2 query 1 |
| `21-k8s-promql-status-code.png` | Required status-code PromQL | Live counts grouped by status | Q2 query 2 |
| `22-k8s-promql-container-cpu.png` | Required namespace CPU PromQL | Live cAdvisor container CPU result | Q2 query 3 |
| `23-k8s-grafana-alert-rule.png` | In-cluster Grafana Alerting page | Provisioned Grafana and Prometheus alert rules | Q2 alert configuration |

Controlled alert traffic (PowerShell):

```powershell
1..260 | ForEach-Object {
  curl.exe -s -o NUL http://localhost:18080/api/test-error
  Start-Sleep -Milliseconds 500
}
```

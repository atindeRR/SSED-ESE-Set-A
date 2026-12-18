# Submission Evidence Checklist

## Q1 — Docker & Kubernetes Deployment

| Deliverable / Evidence | Status | File / Path |
|---|---|---|
| Frontend multi-stage Dockerfile & `.dockerignore` | Complete | [`frontend/Dockerfile`](../frontend/Dockerfile), [`frontend/.dockerignore`](../frontend/.dockerignore) |
| Backend optimized Dockerfile & `.dockerignore` | Complete | [`backend/Dockerfile`](../backend/Dockerfile), [`backend/.dockerignore`](../backend/.dockerignore) |
| Kubernetes Namespace (`bookstore`) | Complete | [`k8s/00-namespace.yaml`](../k8s/00-namespace.yaml) |
| ConfigMap & Secret template (no real secrets committed) | Complete | [`k8s/01-configmap.yaml`](../k8s/01-configmap.yaml), [`k8s/secret.example.yaml`](../k8s/secret.example.yaml), [`k8s/02-secret.yaml`](../k8s/02-secret.yaml) |
| PostgreSQL PVC, Deployment & ClusterIP Service | Complete | [`k8s/03-database-pvc.yaml`](../k8s/03-database-pvc.yaml), [`k8s/04-database.yaml`](../k8s/04-database.yaml) |
| Backend Deployment & ClusterIP Service (probes + resources) | Complete | [`k8s/05-backend.yaml`](../k8s/05-backend.yaml) |
| Frontend Deployment & NodePort Service | Complete | [`k8s/06-frontend.yaml`](../k8s/06-frontend.yaml) |
| Ingress & HPA manifests | Complete | [`k8s/07-ingress.yaml`](../k8s/07-ingress.yaml), [`k8s/08-hpa.yaml`](../k8s/08-hpa.yaml) |
| Screenshot 1: Docker build & images | Complete | [`screenshots/q1/01-docker-build.png`](../screenshots/q1/01-docker-build.png) |
| Screenshot 2: Docker Hub frontend image | Complete | [`screenshots/q1/02-dockerhub-frontend.png`](../screenshots/q1/02-dockerhub-frontend.png) |
| Screenshot 3: Docker Hub backend image | Complete | [`screenshots/q1/03-dockerhub-backend.png`](../screenshots/q1/03-dockerhub-backend.png) |
| Screenshot 4: Kubernetes Pods | Complete | [`screenshots/q1/04-k8s-pods.png`](../screenshots/q1/04-k8s-pods.png) |
| Screenshot 5: Kubernetes Services | Complete | [`screenshots/q1/05-k8s-services.png`](../screenshots/q1/05-k8s-services.png) |
| Screenshot 6: PVC status (`Bound`) | Complete | [`screenshots/q1/06-k8s-pvc.png`](../screenshots/q1/06-k8s-pvc.png) |
| Screenshot 7: Running frontend | Complete | [`screenshots/q1/07-running-frontend.png`](../screenshots/q1/07-running-frontend.png) |
| Screenshot 8: Book catalogue | Complete | [`screenshots/q1/08-book-catalogue.png`](../screenshots/q1/08-book-catalogue.png) |
| Screenshot 9: Successful demo order | Complete | [`screenshots/q1/09-successful-demo-order.png`](../screenshots/q1/09-successful-demo-order.png) |

## Q2 — Prometheus, Grafana & Alerting

| Deliverable / Evidence | Status | File / Path |
|---|---|---|
| Backend `/metrics` instrumentation (`prom-client`) | Complete | [`backend/src/server.js`](../backend/src/server.js) |
| Prometheus scrape config & Kubernetes manifests | Complete | [`prometheus/prometheus.yml`](../prometheus/prometheus.yml), [`monitoring/prometheus/manifest.yaml`](../monitoring/prometheus/manifest.yaml) |
| `kube-state-metrics` manifests | Complete | [`monitoring/kube-state-metrics/manifest.yaml`](../monitoring/kube-state-metrics/manifest.yaml) |
| Grafana provisioning & exported dashboard JSON | Complete | [`monitoring/grafana/manifest.yaml`](../monitoring/grafana/manifest.yaml), [`monitoring/grafana/dashboards/online-bookstore-monitoring.json`](../monitoring/grafana/dashboards/online-bookstore-monitoring.json) |
| Grafana alert rule provisioning (`BookstoreHighHTTP5xxRate`) | Complete | [`monitoring/grafana/alerts/bookstore-alerts.yaml`](../monitoring/grafana/alerts/bookstore-alerts.yaml) |
| Screenshot 1: Backend `/metrics` | Complete | [`screenshots/q2/01-backend-metrics.png`](../screenshots/q2/01-backend-metrics.png) |
| Screenshot 2: Prometheus Targets UP | Complete | [`screenshots/q2/02-prometheus-targets-up.png`](../screenshots/q2/02-prometheus-targets-up.png) |
| Screenshot 3: PromQL HTTP request rate | Complete | [`screenshots/q2/03-promql-http-request-rate.png`](../screenshots/q2/03-promql-http-request-rate.png) |
| Screenshot 4: PromQL HTTP status codes | Complete | [`screenshots/q2/04-promql-http-status-code.png`](../screenshots/q2/04-promql-http-status-code.png) |
| Screenshot 5: PromQL CPU usage | Complete | [`screenshots/q2/05-promql-cpu-usage.png`](../screenshots/q2/05-promql-cpu-usage.png) |
| Screenshot 6: Grafana dashboard (`Online Bookstore Monitoring`) | Complete | [`screenshots/q2/06-grafana-dashboard.png`](../screenshots/q2/06-grafana-dashboard.png) |
| Screenshot 7: All four Grafana panels | Complete | [`screenshots/q2/07-grafana-four-panels.png`](../screenshots/q2/07-grafana-four-panels.png) |
| Screenshot 8: Alert rule configuration | Complete | [`screenshots/q2/08-grafana-alert-rule.png`](../screenshots/q2/08-grafana-alert-rule.png) |
| Screenshot 9: Alert evaluation/firing status | Complete | [`screenshots/q2/09-grafana-alert-firing.png`](../screenshots/q2/09-grafana-alert-firing.png) |

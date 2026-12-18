# Marking checklist

## Q1 - Containerization and Kubernetes (50 marks)

| Marking row | Marks | Evidence |
|---|---:|---|
| Dockerfiles and builds | 6 | `backend/Dockerfile`, `frontend/Dockerfile`, `.dockerignore` files, `docs/evidence/q1/docker-compose.txt` |
| Image tags and registry push | 4 | Image tags and Docker Hub links in `README.md`; `docs/screenshots/dockerhub-backend.png`, `dockerhub-frontend.png` |
| Namespace, Deployments, Services | 10 | `k8s/00-namespace.yaml`, `k8s/04-database.yaml`, `k8s/05-backend.yaml`, `k8s/06-frontend.yaml`; `docs/evidence/q1/resources.txt` |
| ConfigMap and Secret | 4 | `k8s/01-configmap.yaml`, `k8s/02-secret.yaml`; `docs/evidence/q1/resources.txt` |
| PVC and persistence | 4 | `k8s/03-database-pvc.yaml`, `k8s/04-database.yaml`, `docs/evidence/q1/persistence.txt` |
| Ingress, NodePort, connectivity | 4 | `k8s/06-frontend.yaml`, `k8s/07-ingress.yaml`; `docs/evidence/q1/frontend.txt`, `books.txt`, `order.txt`, `health.txt` |
| Resource limits and health probes | 4 | `k8s/05-backend.yaml`, `k8s/06-frontend.yaml`; `docs/evidence/q1/backend-describe.txt` |
| Demonstration and evidence | 4 | `docs/evidence/q1/*.txt`; `docs/screenshots/q1-pods.png`, `q1-svc-pvc.png`, `q1-order-success.png`; remaining screenshots listed in `README.md` |
| Documentation and submission quality | 4 | `README.md`, `docs/CHECKLIST.md`, `docs/PROMQL.md`, `scripts/deploy-all.sh` |

## Q2 - Monitoring, Dashboarding and Alerting (50 marks)

| Marking row | Marks | Evidence |
|---|---:|---|
| Backend metrics and instrumentation | 6 | `backend/src/server.js`, `docs/evidence/q1/metrics.txt`, `docs/screenshots/q2-backend-metrics.png` |
| Prometheus scrape configuration and target verification | 6 | `prometheus/prometheus.yml`, `k8s/10-prometheus.yaml`, `docs/evidence/q2/targets.json`, `docs/screenshots/q2-prom-targets-up.png` |
| Three PromQL queries and interpretations | 8 | `docs/PROMQL.md`, `docs/evidence/q2/promql-http-rate.json`, `promql-status.json`, `promql-cpu.json`, `docs/screenshots/q2-promql-1.png`, `q2-promql-2.png`, `q2-promql-3.png` |
| Grafana source and dashboard panels | 15 | `k8s/12-grafana.yaml`, `grafana/online-bookstore-dashboard.json`, live Grafana API, `docs/screenshots/q2-dashboard-all-panels.png` |
| Alert rule and demonstration | 10 | `grafana/provisioning/alerting/bookstore-alert.yaml`, `docs/evidence/q2/grafana-alert-rules.json`, `docs/screenshots/q2-alert-firing.png`; rule and normal-state screenshots are still required |
| Documentation and evidence | 5 | `README.md`, `docs/CHECKLIST.md`, `scripts/generate-traffic.sh`, Q2 evidence outputs |

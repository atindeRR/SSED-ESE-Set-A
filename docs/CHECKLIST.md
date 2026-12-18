# Marking checklist

| Marking area | Evidence |
|---|---|
| Backend Dockerfile | `backend/Dockerfile` |
| Frontend Dockerfile | `frontend/Dockerfile` |
| Docker ignores | `.dockerignore`, `backend/.dockerignore`, `frontend/.dockerignore` |
| Image tags and pushes | Docker Hub links in `README.md` |
| Docker Compose | `docker-compose.yml`, `docs/evidence/q1/frontend.txt`, `docs/evidence/q1/books.txt` |
| Namespace | `k8s/00-namespace.yaml` |
| PostgreSQL/PVC | `k8s/03-database-pvc.yaml`, `k8s/04-database.yaml`, `docs/evidence/q1/persistence.txt` |
| Backend probes/resources | `k8s/05-backend.yaml`, `docs/evidence/q1/backend-describe.txt` |
| Frontend/NodePort | `k8s/06-frontend.yaml` |
| Ingress | `k8s/07-ingress.yaml` |
| ConfigMap/Secret | `k8s/01-configmap.yaml`, `k8s/02-secret.yaml` |
| Kubernetes evidence | `docs/evidence/q1/resources.txt` |
| Catalogue/order evidence | `docs/evidence/q1/books.txt`, `docs/evidence/q1/order.txt`, `docs/evidence/q1/health.txt` |
| Backend metrics | `backend/src/server.js` |
| Prometheus | `prometheus/prometheus.yml`, `k8s/10-prometheus.yaml`, `docs/evidence/q2/targets.json` |
| Kube-state-metrics | `k8s/11-kube-state-metrics.yaml` |
| PromQL | `docs/PROMQL.md`, `docs/evidence/q2/promql-*.json` |
| Grafana dashboard | `k8s/12-grafana.yaml`, `grafana/online-bookstore-dashboard.json` |
| Alert rule | `grafana/provisioning/alerting/bookstore-alert.yaml`, `docs/evidence/q2/grafana-alert-rules.json` |
| Traffic generator | `scripts/generate-traffic.sh` |
| Screenshots | `docs/screenshots/*.png` |

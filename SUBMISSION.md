# SSED (AI316B) ESE Set-A — Submission Summary

## Student Details

| Field | Details |
|---|---|
| **Name** | Adarsh Kumar |
| **Roll Number** | 202401100300012 |
| **Branch** | CSE AI |
| **Year** | Third Year |
| **College** | KIET Group of Institutions |

## Submission Links

- **GitHub Repository:** https://github.com/Adarsh165787/SSED-ESE-Set-A
- **Pull Request:** https://github.com/atindeRR/SSED-ESE-Set-A/pull/71
- **Docker Hub Backend:** https://hub.docker.com/r/adarsh165787/bookstore-backend (`1.0.0`, `latest`)
- **Docker Hub Frontend:** https://hub.docker.com/r/adarsh165787/bookstore-frontend (`1.0.0`, `latest`)
- **Final PDF:** [SSED_ESE_Set_A_Final_Submission.pdf](SSED_ESE_Set_A_Final_Submission.pdf)

## Application and Monitoring URLs (Local Minikube Environment)

- **Online Bookstore Application:** http://127.0.0.1:8880 (NodePort `30180`, Ingress `bookstore.local`)
- **Grafana Dashboard (`Online Bookstore Monitoring`):** http://127.0.0.1:3001/d/online-bookstore-monitoring/online-bookstore-monitoring
- **Grafana Alert Rules:** http://127.0.0.1:3001/alerting/list
- **Grafana Alert Rule View:** http://127.0.0.1:3001/alerting/grafana/bookstore-5xx-alert/view
- **Prometheus Query Interface:** http://127.0.0.1:9091/graph
- **Prometheus Targets Page:** http://127.0.0.1:9091/targets

## Repository Deliverables

- **Dockerfiles & Compose:** `backend/Dockerfile`, `frontend/Dockerfile`, `docker-compose.yml`
- **Kubernetes Manifests:** `k8s/00-namespace.yaml` through `k8s/08-hpa.yaml`, plus `k8s/monitoring/`
- **Prometheus Configuration:** `prometheus/prometheus.yml`
- **Grafana Dashboard Export:** `grafana/online-bookstore-dashboard.json`
- **Screenshots:** `submission/screenshots/`
- **Command Outputs & Evidence:** `submission/evidence/`

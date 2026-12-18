# Submission Evidence Checklist

## Genuine screenshots available

| File | Status | Evidence |
|---|---|---|
| `01-frontend-bookstore.png` | Available | React catalogue at `http://localhost:8090` |
| `08-prometheus-targets.png` | Available | Prometheus backend and cAdvisor targets UP |
| `09-prometheus-queries.png` | Available | Live Prometheus HTTP request-rate query |
| `10-grafana-dashboard.png` | Available | Provisioned Grafana dashboard |
| `11-grafana-alert.png` | Available | Provisioned Grafana alert rule |

## Genuine screenshots still required

| File | Capture method |
|---|---|
| `02-docker-images.png` | Run `docker image ls` and show the two bookstore image names and IDs. |
| `03-kubernetes-pods.png` | Run `kubectl get pods -n bookstore -o wide`. |
| `04-kubernetes-services.png` | Run `kubectl get svc -n bookstore`. |
| `05-postgresql-pvc.png` | Run `kubectl get pvc -n bookstore` and `kubectl exec -n bookstore deployment/postgres -- pg_isready -U bookstore -d bookstore`. |
| `06-backend-health.png` | Use `Invoke-RestMethod http://localhost:3004/health` or the active backend port-forward. |
| `07-backend-metrics.png` | Open `/metrics` or save its relevant `http_requests_total` output. |

Do not use screenshots for items that were not actually executed.

## Submission items

- [ ] Student name inserted
- [ ] University roll number inserted
- [ ] All genuine missing terminal screenshots captured
- [ ] Docker Hub links checked
- [ ] Kubernetes evidence included
- [ ] Prometheus target screenshot included
- [ ] All three query screenshots or command evidence included
- [ ] Grafana dashboard screenshot included
- [ ] Alert pending/firing and normal screenshots included
- [ ] Report reviewed
- [ ] PR description reviewed

## Git submission

- Origin: `akull07/SSED-ESE-Set-A`
- Base: `atindeRR/SSED-ESE-Set-A`
- Branch: `main`
- PR title: `SSED ESE Set A - Online Bookstore Deployment and Monitoring`

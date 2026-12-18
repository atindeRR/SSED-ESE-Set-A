# Online Bookstore — Kubernetes Deployment & Monitoring

**Student:** Honey Priya  
**University Roll Number:** 202401100300127  
**Course:** SSED (AI316B), ESE Set A  

This project containerizes a React/Vite frontend and Node.js/Express API backed by PostgreSQL, deploys the components on Minikube, then monitors requests and container CPU with Prometheus and Grafana.

## Repository and image links

- Fork: [Honey186/SSED-ESE-Set-A](https://github.com/Honey186/SSED-ESE-Set-A)
- Upstream: [atindeRR/SSED-ESE-Set-A](https://github.com/atindeRR/SSED-ESE-Set-A)
- Backend image: [honeypriya186/bookstore-backend:v1](https://hub.docker.com/r/honeypriya186/bookstore-backend)
- Frontend image: [honeypriya186/bookstore-frontend:v1](https://hub.docker.com/r/honeypriya186/bookstore-frontend)
- Pull request: https://github.com/atindeRR/SSED-ESE-Set-A/pull/185

## Prerequisites

Docker Desktop, Git, kubectl, Minikube, a configured Docker Hub account, and an available local internet connection.

## Q1 — Build and deploy

From the repository root:

```powershell
docker build -t bookstore-backend:v1 ./backend
docker build -t bookstore-frontend:v1 ./frontend
docker tag bookstore-backend:v1 honeypriya186/bookstore-backend:v1
docker tag bookstore-frontend:v1 honeypriya186/bookstore-frontend:v1
docker push honeypriya186/bookstore-backend:v1
docker push honeypriya186/bookstore-frontend:v1
minikube start -p bookstore-lab --driver=docker
kubectl config use-context bookstore-lab
kubectl apply -f k8s/bookstore.yaml
kubectl rollout status deployment/postgres -n bookstore --timeout=180s
kubectl rollout status deployment/backend -n bookstore --timeout=180s
kubectl rollout status deployment/frontend -n bookstore --timeout=180s
kubectl get pods,svc,pvc -n bookstore
```

If backend startup encounters an unavailable database, wait until PostgreSQL is ready and run `kubectl rollout restart deployment/backend -n bookstore`.

The frontend's Nginx server proxies same-origin API requests to the backend service. The API uses PostgreSQL service DNS and a connection string built from its ConfigMap and Secret. PostgreSQL uses a 1 Gi PVC. The example password in the manifest is **only for the disposable lab environment**.

## Q2 — Monitoring

```powershell
kubectl apply -f k8s/prometheus.yaml
kubectl apply -f k8s/grafana.yaml
kubectl rollout status deployment/prometheus -n bookstore --timeout=180s
kubectl rollout status deployment/grafana -n bookstore --timeout=180s
```

Run each port-forward in its own terminal and keep it open:

| Component | Command | Local URL |
|---|---|---|
| Frontend | `kubectl port-forward -n bookstore svc/frontend 8080:80` | http://localhost:8080 |
| API | `kubectl port-forward -n bookstore svc/backend 3003:3000` | http://localhost:3003/health |
| Metrics | Same backend port-forward | http://localhost:3003/metrics |
| Prometheus | `kubectl port-forward -n bookstore svc/prometheus 9091:9090` | http://localhost:9091/targets |
| Grafana | `kubectl port-forward -n bookstore svc/grafana 3002:3000` | http://localhost:3002 |

If a port is occupied by an unrelated project, choose another free local port. These URLs are local, not publicly hosted.

Open the catalogue and click **Place demo order**. Prometheus targets should show both bookstore-backend and kubernetes-cadvisor as UP.

### Required PromQL queries

```promql
sum(rate(http_requests_total[5m]))
sum by (status_code) (http_requests_total)
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore",container!="",container!="POD"}[5m]))
```

### Grafana

The Prometheus datasource is provisioned by `k8s/grafana.yaml`. Import `grafana/dashboard.json` to create **Online Bookstore Monitoring**, containing HTTP request rate, status code counts, backend CPU, and backend scrape availability. The last panel is a scrape reachability proxy, not a direct pod readiness metric, because kube-state-metrics was not installed.

### Alert rule

Import the separately exported rule if available, or recreate the rule in Grafana Alerting using the following expression.

```promql
(
  (sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0))
  /
  clamp_min(sum(rate(http_requests_total[5m])) or vector(0), 0.001)
) * 100
*
((sum(rate(http_requests_total[5m])) or vector(0)) >= bool 0.05)
```

Rule: **Bookstore High HTTP 5xx Error Rate**; threshold above 5; evaluation every 1 minute; pending for 2 minutes. Minimum traffic: 0.05 requests/sec. No external email notification delivery is claimed.

The controlled error test submits an invalid numeric price to the local API. PostgreSQL rejects the value, the API returns HTTP 500, and no book is inserted. Stop the test after observing the alert.

## Submission evidence

See [REPORT.md](REPORT.md) and the `screenshots/` folder for deployment and monitoring evidence.

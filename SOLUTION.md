# Online Bookstore: Deployment and Monitoring (Set A)

**Name:** Shivani Yadav  **Registration number:** 202401100300235  **Section:** CSE-AI D

## Images

| Component | Image |
| --- | --- |
| Frontend | `docker.io/shivanicodes/bookstore-frontend:1.0.0` (https://hub.docker.com/r/shivanicodes/bookstore-frontend) |
| Backend | `docker.io/shivanicodes/bookstore-backend:1.0.0` (https://hub.docker.com/r/shivanicodes/bookstore-backend) |

## Application URLs

| What | URL |
| --- | --- |
| Bookstore (port-forward) | http://localhost:8080 |
| Bookstore (Ingress) | http://bookstore.local (with `minikube tunnel` and a hosts-file entry) |
| Bookstore (NodePort) | `minikube service frontend -n bookstore --url` |
| Prometheus | http://localhost:9090 |
| Grafana | http://localhost:3000 (admin / admin) |

## Files

| Path | Purpose |
| --- | --- |
| `backend/Dockerfile` | Small Node 22 Alpine image, production dependencies only, runs as non-root |
| `frontend/Dockerfile` | Multi-stage: Node builds React, Nginx serves only the built files |
| `frontend/nginx.conf` | Serves the UI and forwards `/api` to the `backend` Service |
| `k8s/00`–`08` | Namespace, ConfigMap, Secret, PVC, PostgreSQL, backend, frontend (NodePort), Ingress, HPA |
| `prometheus/prometheus.yml` | Scrape job for the backend Service in `bookstore` |
| `monitoring/values.yaml` | kube-prometheus-stack settings, including that scrape job |
| `monitoring/online-bookstore-dashboard.json` | Grafana dashboard export |
| `monitoring/dashboard-configmap.yaml` | Loads the dashboard into Grafana |
| `monitoring/alert-rule.yaml` | Grafana alert rule for the 5xx error rate |

Source changes: the frontend now calls `/api` on its own address (it called `http://localhost:3000`, which a browser cannot reach in the cluster), and the backend retries the database connection at start-up.

## How the parts connect

Browser → frontend Service (NodePort/Ingress) → Nginx in the frontend Pod → `backend:3000` (ClusterIP) → `postgres:5432` (ClusterIP) → PVC.
The backend builds `DATABASE_URL` from the ConfigMap (host, port, name) and the Secret (user, password). `postgres` and `backend` are Kubernetes Service DNS names.

## Reproduce

```bash
# Q1
minikube start --driver=docker --cpus=4 --memory=6144
minikube addons enable ingress
minikube addons enable metrics-server
docker build -t shivanicodes/bookstore-backend:1.0.0 ./backend
docker build -t shivanicodes/bookstore-frontend:1.0.0 ./frontend
docker push shivanicodes/bookstore-backend:1.0.0
docker push shivanicodes/bookstore-frontend:1.0.0
kubectl apply -f k8s/
kubectl get pods,svc,pvc,ingress -n bookstore
kubectl port-forward -n bookstore svc/frontend 8080:80

# Q2
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm install monitoring prometheus-community/kube-prometheus-stack -n monitoring --create-namespace -f monitoring/values.yaml
kubectl apply -f monitoring/dashboard-configmap.yaml -f monitoring/alert-rule.yaml
kubectl port-forward -n monitoring svc/monitoring-kube-prometheus-prometheus 9090:9090
kubectl port-forward -n monitoring svc/monitoring-grafana 3000:80
```

## Verification

```bash
curl http://localhost:8080/api/books
curl -X POST -H "Content-Type: application/json" -d '{"bookIds":[1]}' http://localhost:8080/api/orders
curl http://localhost:8080/metrics | grep http_requests_total
```

- Persistence: add a book with `POST /api/books`, delete the postgres Pod, and list the books again. The book is still there because the data lives on the PVC.
- Prometheus → Status → Targets: `bookstore-backend` is UP (one target per backend Pod).

## PromQL queries

| Query | Meaning |
| --- | --- |
| `sum(rate(http_requests_total[5m]))` | Requests per second across all backend Pods, averaged over the last 5 minutes. `rate` turns the ever-growing counter into a per-second speed. |
| `sum by (status_code) (http_requests_total)` | Total requests since start, one line per HTTP status (200, 201, 404, 500…). Shows the mix of successful and failed requests. |
| `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))` | CPU cores used by all bookstore containers (from cAdvisor in the kubelet). The filters drop the Pod-level total and the pause container so nothing is counted twice. |

## Dashboard: Online Bookstore Monitoring

1. HTTP request rate (time series)
2. HTTP requests by status code (bar chart)
3. Backend CPU usage per Pod (time series)
4. Backend Pods ready (stat, from kube-state-metrics)
5. HTTP 5xx error rate % (time series)
6. CPU of all bookstore containers (time series)

## Alert: Bookstore High HTTP 5xx Error Rate

- **Condition:** 5xx share of requests above 5%.
- **Duration:** pending for 2 minutes before firing (`for: 2m`).
- **Evaluation interval:** every 1 minute.
- **Avoiding false alerts:** the query only returns a value while traffic is above 0.1 requests per second (`and on() sum(rate(...)) > 0.1`), and "no data" counts as OK. Idle periods or a handful of failed requests cannot trigger it, and `clamp_min` prevents division by zero.
- **Test:** send requests that fail with HTTP 500 (a book with a non-numeric price makes the database reject the insert):

```bash
for i in $(seq 600); do curl -s -o /dev/null -X POST -H "Content-Type: application/json" -d '{"title":"x","author":"y","price":"abc"}' http://localhost:8080/api/books; sleep 0.3; done
```

The rule moves Normal → Pending → Firing in Grafana → Alerting → Alert rules.

# Online Bookstore: Kubernetes Deployment and Monitoring (SSED ESE Set A)

| | |
|---|---|
| **Name** | `<your name>` |
| **University roll number** | `<your roll number>` |
| **Cluster** | Minikube (docker driver), Kubernetes v1.34.1 |
| **Docker Hub images** | [ihatetheworld/bookstore-backend:1.0](https://hub.docker.com/r/ihatetheworld/bookstore-backend), [ihatetheworld/bookstore-frontend:1.0](https://hub.docker.com/r/ihatetheworld/bookstore-frontend) |

## Architecture

```
Browser -> Ingress / NodePort / port-forward -> frontend (Nginx + React)
        -> backend:3000 (ClusterIP, Node/Express) -> postgres.bookstore.svc.cluster.local:5432 (ClusterIP + PVC)

Prometheus (monitoring ns) -> scrapes backend pods /metrics and cAdvisor -> Grafana (dashboard + alert)
```

## Repository layout

| Path | Content |
|---|---|
| `backend/`, `frontend/` | Source code and Dockerfiles |
| `k8s/` | Namespace, ConfigMap, Secret, PVC, Postgres, backend, frontend, Ingress, HPA |
| `prometheus/prometheus.yml` | Scrape configuration for the backend |
| `prometheus/values.yaml` | Helm values for kube-prometheus-stack (loads the same scrape job) |
| `grafana/` | Dashboard JSON export and alert rule export |
| `screenshots/` | Evidence |

## Change to the starter code

`frontend/src/main.jsx`: the API base URL now defaults to the same origin (`import.meta.env.VITE_API_URL ?? ''`). The browser calls `/api/...`, and Nginx proxies it to the `backend` Service.

## Prerequisites

Docker Desktop (8 GB memory), `minikube`, `kubectl`, `helm`, and a Docker Hub account.

## Setup

### 1. Start the cluster
```bash
minikube start --driver=docker --cpus=4 --memory=6g --kubernetes-version=v1.34.1
minikube addons enable ingress
minikube addons enable metrics-server
kubectl get nodes
```

### 2. Build and push the images
```bash
docker build -t ihatetheworld/bookstore-backend:1.0 ./backend
docker build -t ihatetheworld/bookstore-frontend:1.0 ./frontend
docker login
docker push ihatetheworld/bookstore-backend:1.0
docker push ihatetheworld/bookstore-frontend:1.0
```

### 3. Deploy the application
```bash
kubectl apply -f k8s/
kubectl get pods -n bookstore -w
```

What the manifests configure:
- **Namespace** `bookstore`.
- **ConfigMap** `bookstore-config`: DB host (`postgres.bookstore.svc.cluster.local`), port, database name, app port.
- **Secret** `postgres-secret`: PostgreSQL username and password.
- **PVC** `postgres-pvc` (1Gi): PostgreSQL data persistence.
- **Deployments**: frontend (2 replicas), backend (2 replicas, wait-for-db init container), PostgreSQL.
- **Services**: backend and postgres as ClusterIP, frontend as NodePort 30080. Ingress host: `bookstore.local`.
- **Resources**: CPU/memory requests and limits on frontend and backend.
- **Probes**: liveness and readiness on the backend `/health`.
- `DATABASE_URL` is built from the Secret and ConfigMap values.

### 4. Install monitoring
```bash
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm repo update
helm install kps prometheus-community/kube-prometheus-stack -n monitoring --create-namespace -f prometheus/values.yaml
kubectl get pods -n monitoring -w
```

## Application URLs

| Access | URL | Command |
|---|---|---|
| Port-forward | http://localhost:8080 | `kubectl port-forward -n bookstore svc/frontend 8080:80` |
| Ingress | http://bookstore.local | `echo "127.0.0.1 bookstore.local" \| sudo tee -a /etc/hosts`, then `minikube tunnel` |
| NodePort | printed URL | `minikube service frontend -n bookstore --url` |
| Prometheus | http://localhost:9090 | `kubectl port-forward -n monitoring svc/kps-kube-prometheus-stack-prometheus 9090:9090` |
| Grafana | http://localhost:3001 | `kubectl port-forward -n monitoring svc/kps-grafana 3001:80` (login `admin` / `admin123`) |

## Verification: Q1 (deployment)

```bash
kubectl get pods -n bookstore        # all pods Running, READY 1/1
kubectl get svc -n bookstore         # backend, postgres: ClusterIP; frontend: NodePort
kubectl get pvc -n bookstore         # postgres-pvc: Bound
kubectl get configmap,secret,ingress -n bookstore
kubectl describe deploy backend -n bookstore | grep -A3 -E "Limits|Requests|Liveness|Readiness"
kubectl logs -n bookstore deploy/backend    # "Bookstore API on 3000"
```

List books and place a demo order (port-forward on 8080 running):
```bash
curl -s http://localhost:8080/api/books
curl -s -X POST http://localhost:8080/api/orders -H 'Content-Type: application/json' -d '{"bookIds":[1]}'
```
Expected: the books JSON, and `{"message":"Demo order accepted","bookIds":[1],"orderId":"ORD-..."}` with HTTP 201. In the browser the catalogue loads, and "Place demo order" shows the alert "Demo order accepted".

Persistence test:
```bash
curl -s -X POST http://localhost:8080/api/books -H 'Content-Type: application/json' -d '{"title":"Persistence Test","author":"Me","price":10}'
kubectl delete pod -n bookstore -l app=postgres
kubectl get pods -n bookstore -w
curl -s http://localhost:8080/api/books      # "Persistence Test" is still listed
```

## Verification: Q2 (monitoring)

### Metrics endpoint
The backend is instrumented with `prom-client`: `collectDefaultMetrics()` for process metrics, and a `http_requests_total` counter with labels `method`, `route`, `status_code`.
```bash
kubectl port-forward -n bookstore svc/backend 3000:3000
curl -s http://localhost:3000/metrics | grep -E "^http_requests_total|^process_cpu|^nodejs_heap_size_used"
```

### Prometheus scrape target
`prometheus/prometheus.yml` discovers the endpoints of Service `backend` in namespace `bookstore` and scrapes `/metrics` on each pod. Open http://localhost:9090/targets: the `bookstore-backend` targets are **UP**.

### Generate traffic
```bash
for i in $(seq 1 200); do curl -s -o /dev/null http://localhost:8080/api/books; curl -s -o /dev/null -X POST http://localhost:8080/api/orders -H 'Content-Type: application/json' -d '{"bookIds":[1]}'; curl -s -o /dev/null http://localhost:8080/api/nope; sleep 0.3; done
```

### PromQL queries

| # | Query | Explanation |
|---|---|---|
| 1 | `sum(rate(http_requests_total[5m]))` | Requests per second to the backend, averaged over 5 minutes and summed over all pods, routes and statuses. `rate()` converts the cumulative counter to a per-second rate and handles counter resets. |
| 2 | `sum by (status_code) (http_requests_total)` | Total requests since pod start, grouped by status code (200, 201, 404, 500). Shows the success and error mix. |
| 3 | `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))` | CPU cores used by all bookstore containers (cAdvisor). The filters remove the pod-level aggregate series and the pause container. |

### Grafana dashboard: "Online Bookstore Monitoring"
Data source: Prometheus (provisioned by the chart). Export: `grafana/online-bookstore-dashboard.json`.

| Panel | Query | Visualization |
|---|---|---|
| HTTP Request Rate (req/s) | `sum(rate(http_requests_total{job="bookstore-backend"}[5m]))` | Time series |
| HTTP Requests by Status Code | `sum by (status_code) (rate(http_requests_total{job="bookstore-backend"}[5m]))` | Time series (stacked) |
| Backend CPU Usage (cores) | `sum by (pod) (rate(container_cpu_usage_seconds_total{namespace="bookstore", container="backend"}[5m]))` | Time series |
| Backend Pods Available | `kube_deployment_status_replicas_available{namespace="bookstore", deployment="backend"}` | Stat |

### Grafana alert: "Bookstore Backend High 5xx Error Rate"
- **Condition:** 5xx error rate above 5% for 2 consecutive minutes.
- **Error rate (A):** `(sum(rate(http_requests_total{job="bookstore-backend", route!="/metrics", status_code=~"5.."}[5m])) / clamp_min(sum(rate(http_requests_total{job="bookstore-backend", route!="/metrics"}[5m])), 0.001)) * 100`
- **Traffic (B):** `sum(rate(http_requests_total{job="bookstore-backend", route!="/metrics"}[5m]))`
- **Alert expression:** `$A > 5 && $B > 0.1`
- **Evaluation:** every 1m, pending period 2m, group `bookstore-alerts`.
- **Avoiding false alerts:** `clamp_min` prevents division by zero. The traffic guard (`$B > 0.1` req/s) stops it firing when the app is idle. `/metrics` is excluded so Prometheus scrapes are not counted. "No data" is treated as Normal.

**Controlled test** (simulates a database outage, so `/api/books` returns HTTP 500):
```bash
kubectl scale deploy postgres -n bookstore --replicas=0
for i in $(seq 1 400); do curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8080/api/books; sleep 0.5; done
```
The rule moves Normal, then Pending, then Firing. Restore with:
```bash
kubectl scale deploy postgres -n bookstore --replicas=1
```
The rule returns to Normal and the stored books are still there.

## Screenshots & Evidence

### Q1: Deployment

| Evidence | Screenshot |
|---|---|
| Minikube node Ready, ingress and metrics-server addons enabled | ![](screenshots/q1/01-nodes-and-addons.png) |
| Enabling the addons | ![](screenshots/q1/02-enable-addons.png) |
| Pods Running, Services, PVC Bound, ConfigMap/Secret/Ingress, resources and probes, backend logs | ![](screenshots/q1/03-deployment-verification.png) |
| Frontend book catalogue at `localhost:8080` | ![](screenshots/q1/04-frontend-catalogue.png) |
| Demo order accepted | ![](screenshots/q1/05-demo-order-alert.png) |
| `curl` to `/api/books` and `/api/orders` | ![](screenshots/q1/06-api-books-and-orders.png) |
| ConfigMap, Secret, Ingress, requests/limits, probes, logs | ![](screenshots/q1/07-config-resources-probes-logs.png) |
| PostgreSQL persistence after Pod deletion | ![](screenshots/q1/08-postgres-persistence-test.png) |

### Q2: Monitoring

| Evidence | Screenshot |
|---|---|
| PromQL 2: requests by status code | ![](screenshots/q2/01-promql-status-codes.png) |
| PromQL 1: HTTP request rate | ![](screenshots/q2/02-promql-request-rate.png) |
| PromQL 3: CPU usage in the `bookstore` namespace | ![](screenshots/q2/03-promql-cpu-usage.png) |

## Cleanup
```bash
helm uninstall kps -n monitoring
kubectl delete -f k8s/
minikube delete
```

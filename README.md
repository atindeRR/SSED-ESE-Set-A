# Online Bookstore on Kubernetes — SSED ESE Set A (AI316B)

> Question paper: [QUESTION.md](QUESTION.md)

| | |
|---|---|
| Student name | `<YOUR NAME>` |
| Roll number | `<YOUR ROLL NO>` |
| Cluster | Docker Desktop Kubernetes (also works on Minikube / Kind) |
| Backend image | `docker.io/<dockerhub-user>/bookstore-backend:1.0.0` — https://hub.docker.com/r/<dockerhub-user>/bookstore-backend |
| Frontend image | `docker.io/<dockerhub-user>/bookstore-frontend:1.0.0` — https://hub.docker.com/r/<dockerhub-user>/bookstore-frontend |

## Application URLs

| Component | URL (Docker Desktop) | Minikube | Port-forward fallback |
|---|---|---|---|
| Bookstore frontend (NodePort) | http://localhost:30080 | `http://$(minikube ip):30080` | `kubectl -n bookstore port-forward svc/frontend 8080:80` → http://localhost:8080 |
| Bookstore frontend (Ingress) | http://bookstore.local | http://bookstore.local | needs ingress controller + hosts entry |
| Prometheus | http://localhost:30090 | `:30090` | `kubectl -n monitoring port-forward svc/prometheus 9090` |
| Grafana (admin / admin123) | http://localhost:30300 | `:30300` | `kubectl -n monitoring port-forward svc/grafana 3000` |

## Repository layout

```
backend/            Express API + Dockerfile (2-stage, prod deps only, non-root)
frontend/           React/Vite + Dockerfile (multi-stage: node build -> nginx) + nginx.conf (/api proxy)
k8s/                Q1 manifests: namespace, configmap, secret, pvc, postgres, backend, frontend(NodePort), ingress, hpa
monitoring/         Q2 manifests: Prometheus (+RBAC), kube-state-metrics, Grafana
prometheus/         prometheus.yml (scrape config, mounted via generated ConfigMap)
grafana/            datasource + dashboard provider + alert rule provisioning, dashboard JSON export
kustomization.yaml  `kubectl apply -k .` deploys everything
docker-compose.yml  optional local smoke test
```

---

## Q1 — Containerization and Kubernetes deployment

### Part A — Docker images

* **Frontend** (`frontend/Dockerfile`): multi-stage. Stage 1 `node:20-alpine` runs `npm run build`; stage 2 `nginx:1.27-alpine` serves `dist/`. The app calls relative `/api/...`; `nginx.conf` proxies `/api/` to `http://backend:3000` (the backend Service DNS name), so no URL is baked into the bundle and there is no CORS issue.
* **Backend** (`backend/Dockerfile`): deps stage installs production dependencies only, runtime stage copies `node_modules` + `src`, runs as the unprivileged `node` user, `HEALTHCHECK` on `/health`.
* The backend reads its PostgreSQL connection string from the **`DATABASE_URL` environment variable**.

Build, tag and push:

```bash
export DOCKERHUB_USER=<dockerhub-user>
docker login
docker build -t $DOCKERHUB_USER/bookstore-backend:1.0.0  -t $DOCKERHUB_USER/bookstore-backend:latest  ./backend
docker build -t $DOCKERHUB_USER/bookstore-frontend:1.0.0 -t $DOCKERHUB_USER/bookstore-frontend:latest ./frontend
docker push $DOCKERHUB_USER/bookstore-backend:1.0.0  && docker push $DOCKERHUB_USER/bookstore-backend:latest
docker push $DOCKERHUB_USER/bookstore-frontend:1.0.0 && docker push $DOCKERHUB_USER/bookstore-frontend:latest

# point the manifests at your images
sed -i "s#your-dockerhub-user#$DOCKERHUB_USER#g" k8s/05-backend.yaml k8s/06-frontend.yaml
```

### Part B — Kubernetes resources

| Requirement | Where |
|---|---|
| Namespace `bookstore` | `k8s/00-namespace.yaml` |
| Deployments frontend / backend / PostgreSQL | `k8s/06-frontend.yaml`, `k8s/05-backend.yaml`, `k8s/04-database.yaml` |
| ClusterIP Services backend + postgres | `k8s/05-backend.yaml`, `k8s/04-database.yaml` |
| Frontend exposure | NodePort 30080 (`k8s/06-frontend.yaml`) + Ingress `bookstore.local` (`k8s/07-ingress.yaml`) |
| ConfigMap (DB host, DB name, port, app port) | `k8s/01-configmap.yaml` |
| Secret (Postgres user/password) | `k8s/02-secret.yaml` |
| PVC for Postgres data | `k8s/03-database-pvc.yaml` (1Gi RWO, default StorageClass), Postgres uses `strategy: Recreate` |
| Requests / limits | all Deployments |
| Backend liveness + readiness on `/health` | `k8s/05-backend.yaml` |
| Service DNS for backend → DB | `DB_HOST=postgres.bookstore.svc.cluster.local`; backend builds `DATABASE_URL=postgresql://$(DB_USER):$(DB_PASSWORD)@$(DB_HOST):$(DB_PORT)/$(DB_NAME)` |

Small source changes: the backend retries DB initialisation (so it survives Postgres starting later) and has `GET /api/simulate-error` (returns 500, used to test the alert); the frontend uses relative API URLs.

### Deploy

```bash
kubectl apply -k .                       # app + monitoring
# or only the app: kubectl apply -f k8s/
kubectl -n bookstore rollout status deploy/backend
```

### Verify

```bash
kubectl get pods,svc,pvc -n bookstore
curl http://localhost:30080/api/books
curl -X POST http://localhost:30080/api/orders -H 'Content-Type: application/json' -d '{"bookIds":[1]}'
# persistence: add a book, delete the db pod, book is still there
curl -X POST http://localhost:30080/api/books -H 'Content-Type: application/json' -d '{"title":"Kubernetes Up & Running","author":"Burns","price":39.5}'
kubectl -n bookstore delete pod -l app=postgres && kubectl -n bookstore rollout status deploy/postgres
curl http://localhost:30080/api/books
```

Then open http://localhost:30080, check the catalogue loads and click **Place demo order** (shows "Demo order accepted").

---

## Q2 — Monitoring, dashboard and alerting

Deployed by the same `kubectl apply -k .` into namespace `monitoring`:

* **Prometheus** v2.55 with RBAC for Kubernetes service discovery. Config: [`prometheus/prometheus.yml`](prometheus/prometheus.yml)
  * `bookstore-backend` — `kubernetes_sd` *endpoints* in namespace `bookstore`, keeps Service `backend`, port `http` → scrapes every backend pod's `/metrics`, adds `namespace`, `service`, `pod` labels.
  * `kubernetes-cadvisor` — container CPU/memory (`container_cpu_usage_seconds_total`) via the API-server node proxy.
  * `kube-state-metrics` — Deployment / Pod readiness.
* **Grafana** 11.3, everything provisioned as code: Prometheus datasource (uid `prometheus`), dashboard **Online Bookstore Monitoring** ([JSON export](grafana/dashboards/online-bookstore-monitoring.json)), alert rule ([YAML](grafana/provisioning/alerting/bookstore-alerts.yaml)).

### Part A — metrics and PromQL

The backend already used `prom-client`: `collectDefaultMetrics()` (process CPU, memory, event loop, GC…) and a counter `http_requests_total{method, route, status_code}` incremented on every response.

```bash
kubectl -n bookstore port-forward svc/backend 3000:3000 &
curl -s localhost:3000/metrics | grep -E '^http_requests_total|^process_cpu'
```
Target check: Prometheus → *Status → Targets* — `bookstore-backend` (2 endpoints), `kubernetes-cadvisor`, `kube-state-metrics` all **UP**. Or `up{job="bookstore-backend"}` = 1.

Generate traffic: `for i in $(seq 200); do curl -s localhost:30080/api/books >/dev/null; done`

| # | Query | Meaning |
|---|---|---|
| 1 | `sum(rate(http_requests_total[5m]))` | Per-second HTTP request rate across all backend pods, averaged over a 5-minute window. `rate()` turns the ever-increasing counter into a per-second rate and handles counter resets on pod restarts; `sum` adds the pods together. Includes probe + scrape requests, so it is never quite 0. |
| 2 | `sum by (status_code) (http_requests_total)` | Total number of requests since the pods started, one series per status code (200, 201, 304, 404, 500…). It's a raw counter, so it shows the mix of outcomes, not a rate; use `sum by (status_code)(rate(...[5m]))` for "now". |
| 3 | `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))` | CPU cores used by all containers in the `bookstore` namespace (from cAdvisor). `container!=""` drops the pod-level cgroup aggregate and `container!="POD"` drops the pause container, so nothing is double counted. 0.05 = 5 % of one core. |

### Part B — Grafana dashboard "Online Bookstore Monitoring"

| Panel | Visualization | Query |
|---|---|---|
| HTTP request rate (req/s) | Time series | `sum(rate(http_requests_total{namespace="bookstore"}[5m]))` + `sum by (route)(...)` |
| HTTP requests by status code | Bar gauge | `sum by (status_code) (http_requests_total{namespace="bookstore"})` |
| Backend CPU usage (cores) | Time series | `sum by (pod) (rate(container_cpu_usage_seconds_total{namespace="bookstore", pod=~"backend-.*", container="backend"}[5m]))` |
| Backend pods available / ready | Stat | `kube_deployment_status_replicas_available{namespace="bookstore",deployment="backend"}`, `sum(kube_pod_status_ready{namespace="bookstore",pod=~"backend-.*",condition="true"})`, desired replicas |
| HTTP 5xx error rate (%) | Stat (red ≥ 5) | same expression as the alert |
| CPU — all bookstore containers | Time series | Query 3 + per container |

### Part C — Alert rule

Rule **"Bookstore API - HTTP 5xx error rate above 5%"** (folder *Bookstore*, group `bookstore-http`):

* Evaluation interval **1m**, pending period (`for`) **2m** → must breach on 2 consecutive evaluations.
* Query A:
  ```promql
  (
    sum(rate(http_requests_total{namespace="bookstore", status_code=~"5..", route!~"/metrics|/health"}[5m]))
    /
    clamp_min(sum(rate(http_requests_total{namespace="bookstore", route!~"/metrics|/health"}[5m])), 0.001)
  ) * 100
  and on()
  sum(rate(http_requests_total{namespace="bookstore", route!~"/metrics|/health"}[5m])) > 0.1
  ```
  B = reduce(last), C = threshold `B > 5`.
* **Avoiding false alerts:** (1) probe and Prometheus scrape requests (`/health`, `/metrics`) are excluded, so they can't dilute or create "traffic"; (2) `and on() … > 0.1` only returns a value when real API traffic is above 0.1 req/s — a single failed request on an idle system cannot fire the alert; (3) `clamp_min(..., 0.001)` prevents division by zero; (4) `noDataState: OK`, so "no traffic" is treated as healthy.

**Demonstration (controlled test):**

```bash
# ~50% 5xx traffic for ~5 minutes
for i in $(seq 600); do
  curl -s localhost:30080/api/simulate-error >/dev/null
  curl -s localhost:30080/api/books >/dev/null
  sleep 0.5
done
```
Grafana → *Alerting → Alert rules*: state goes **Normal → Pending** (first breach) → **Firing** (after 2 min). Stop the loop and it returns to **Normal** once the 5-minute window drains. The *5xx error rate* panel turns red at the same time.

### Part D — evidence checklist

Screenshots go in `screenshots/`:

- [ ] `kubectl get pods,svc,pvc -n bookstore` output
- [ ] Frontend with the catalogue + "Demo order accepted"
- [ ] Docker Hub repositories with the pushed tags
- [ ] `/metrics` output
- [ ] Prometheus *Targets* page (all UP)
- [ ] Each of the 3 PromQL queries in Prometheus *Graph*
- [ ] Grafana dashboard with data in every panel
- [ ] Alert rule config + Pending/Firing state

## Teardown

```bash
kubectl delete -k .
```

# SSED AI316B — ESE Set A: Online Bookstore on Kubernetes

**Name:** Jahnavi Singh

**Roll No:** 202401100300131(ai b)

**Docker Hub:** jahnavi2017 

**GitHub Fork:** https://github.com/JahnaviSingh2005/SSED-ESE-Set-A
**Cluster:** Minikube

---

## 1. Overview

A three-tier Online Bookstore deployed to Kubernetes:

- **Frontend:** React + Vite, built in a multi-stage Docker build and served by Nginx. Nginx serves the SPA and reverse-proxies `/api/` to `backend-service:3000` (same origin, no CORS).
- **Backend:** Node.js + Express API on port **3000**, connecting to PostgreSQL using environment variables (`DATABASE_URL` or `DB_HOST`/`DB_PORT`/`DB_NAME`/`DB_USER`/`DB_PASSWORD`). Exposes `/health`, `/api/books`, `/api/orders`, `/metrics`.
- **Database:** PostgreSQL 16 with a PersistentVolumeClaim (`postgres-pvc`).
- **Monitoring:** Prometheus scrapes the backend `/metrics` endpoint and exposes Node.js process metrics plus `http_requests_total{method,route,status_code}` (via `prom-client`). Grafana provisions the "Online Bookstore Monitoring" dashboard and a 5xx-rate alert rule.

### Architecture

```
                        ┌──────────────────────────────┐
   Browser ──NodePort──▶│  frontend-service (30080)    │
                        │  Nginx: SPA + /api/ proxy    │
                        └──────────────┬───────────────┘
                                       │ /api/ → http://backend-service:3000
                                       ▼
                        ┌──────────────────────────────┐
                        │  backend-service (ClusterIP) │
                        │  Express API :3000           │
                        │  /health /metrics /api/*     │
                        └──────────────┬───────────────┘
                                       │ postgres-service:5432
                                       ▼
                        ┌──────────────────────────────┐
                        │  postgres-service (ClusterIP)│
                        │  PostgreSQL 16 + postgres-pvc│
                        └──────────────────────────────┘

   Prometheus ──scrape backend-service:3000/metrics──▶ backend
   Grafana ──query──▶ Prometheus ──▶ dashboards + alerting
```

### Repository Layout

```
.
├── backend/
│   ├── Dockerfile              # Node 20 Alpine, production deps, non-root
│   ├── .dockerignore
│   ├── package.json
│   └── src/server.js           # Express API + prom-client instrumentation
├── frontend/
│   ├── Dockerfile              # multi-stage Vite build → Nginx
│   ├── .dockerignore
│   ├── nginx.conf              # SPA fallback + /api/ reverse proxy
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── src/main.jsx
├── k8s/
│   ├── namespace.yaml
│   ├── configmap.yaml
│   ├── secret.yaml
│   ├── postgres-pvc.yaml
│   ├── postgres-deployment.yaml
│   ├── postgres-service.yaml
│   ├── backend-deployment.yaml
│   ├── backend-service.yaml
│   ├── frontend-deployment.yaml
│   ├── frontend-service.yaml
│   ├── ingress.yaml
├── monitoring/
│   ├── prometheus-config.yaml
│   ├── prometheus-deployment.yaml
│   ├── kube-state-metrics.yaml
│   ├── grafana-dashboard.json
│   ├── grafana-dashboard-configmap.yaml
│   ├── grafana-deployment.yaml
│   ├── grafana-alerting-configmap.yaml
│   ├── alert-rule.md
│   └── alert-rule.yaml
├── .env.example
├── docker-compose.yml
├── PR_TEMPLATE.md
└── README.md
```

---

## 2. Prerequisites

- Docker 24+ with Buildx
- `kubectl` configured to a running cluster (Minikube / Kind / k3s)
- A Docker Hub account and `docker login`
- (Optional) an Ingress controller if you want to use `k8s/ingress.yaml`
- Ports used:
  - Backend: `3000` (container + service)
  - Frontend: `80` container, NodePort `30080`
  - Prometheus: `9090` (NodePort `30090`)
  - Grafana: `3000` container (NodePort `30030`)

Set shell variables for convenience:

```bash
export DOCKERHUB_USER=jahnavi2017
export IMAGE_TAG=latest
```

---

## 3. Docker Build & Push

### Backend

```bash
docker build -t $DOCKERHUB_USER/bookstore-backend:$IMAGE_TAG ./backend
docker push $DOCKERHUB_USER/bookstore-backend:$IMAGE_TAG
```

### Frontend

```bash
docker build -t $DOCKERHUB_USER/bookstore-frontend:$IMAGE_TAG ./frontend
docker push $DOCKERHUB_USER/bookstore-frontend:$IMAGE_TAG
```

> The frontend is built with an empty `VITE_API_URL`, so the app calls relative `/api/*` paths. Nginx proxies them to the backend service.

### Optional local test with Docker Compose

```bash
docker compose up --build
```

---

## 4. Kubernetes Deployment

Update the image placeholders in `k8s/backend-deployment.yaml` and `k8s/frontend-deployment.yaml`:

```yaml
image: jahnavi2017/bookstore-backend:latest
image: jahnavi2017/bookstore-frontend:latest
```

Or patch them with `sed` / `kubectl set image`.

### Apply manifests

```bash
kubectl apply -f k8s/namespace.yaml
kubectl apply -f k8s/
```

Wait for rollouts:

```bash
kubectl rollout status deployment/postgres -n bookstore
kubectl rollout status deployment/backend -n bookstore
kubectl rollout status deployment/frontend -n bookstore
```

### Apply monitoring stack

```bash
kubectl apply -f monitoring/prometheus-config.yaml
kubectl apply -f monitoring/prometheus-deployment.yaml
kubectl apply -f monitoring/kube-state-metrics.yaml
kubectl apply -f monitoring/grafana-dashboard-configmap.yaml
kubectl apply -f monitoring/grafana-alerting-configmap.yaml
kubectl apply -f monitoring/grafana-deployment.yaml
kubectl rollout status deployment/prometheus -n bookstore
kubectl rollout status statefulset/grafana -n bookstore
```

---

## 5. Verification

### Pods, Services, PVC

```bash
kubectl get pods -n bookstore -o wide
kubectl get svc -n bookstore
kubectl get pvc -n bookstore
kubectl get deploy,statefulset -n bookstore
kubectl describe pod -n bookstore -l app=backend
```

Expected: all pods `Running` / `Ready`, PVC `Bound`.

### Backend API (port-forward)

```bash
kubectl port-forward -n bookstore svc/backend-service 3000:3000
```

In another terminal:

```bash
curl http://localhost:3000/health
curl http://localhost:3000/api/books
curl -X POST http://localhost:3000/api/orders \
  -H "Content-Type: application/json" \
  -d '{"bookIds":[1]}'
curl http://localhost:3000/metrics | head
```

### Frontend

```bash
kubectl port-forward -n bookstore svc/frontend-service 8080:80
# open http://localhost:8080
```

Or via NodePort:

```bash
minikube service frontend-service -n bookstore --url
# or: http://$(minikube ip):30080
```

### Prometheus

```bash
kubectl port-forward -n bookstore svc/prometheus-service 9090:9090
# open http://localhost:9090/targets  → bookstore-backend should be UP
```

### Grafana

```bash
kubectl port-forward -n bookstore svc/grafana-service 3001:3000
# open http://localhost:3001  (admin / admin)
```

Dashboard is auto-provisioned under **Bookstore → Online Bookstore Monitoring**. You can also import `monitoring/grafana-dashboard.json` via **Dashboards → Import** and select the Prometheus data source.

---

## 6. PromQL Queries & Explanations

### 1. HTTP request rate

```promql
sum(rate(http_requests_total[5m]))
```

Total requests per second across all routes and status codes, averaged over a 5-minute window. Useful for traffic volume and alert minimum-traffic checks.

### 2. HTTP requests by status code

```promql
sum by (status_code) (http_requests_total)
```

Total request count grouped by HTTP status code (200, 201, 400, 500, …). Useful to spot error bursts and verify 5xx ratio.

### 3. Container CPU usage in `bookstore`

```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```

CPU cores consumed per second by containers in the `bookstore` namespace over 5 minutes. Excludes empty and `POD` (pause) containers. Requires cAdvisor metrics scraped from the Kubernetes API.

### Additional queries used by the dashboard/alert

- 5xx rate: `sum(rate(http_requests_total{status_code=~"5.."}[5m]))`
- 5xx ratio with traffic guard:
  ```promql
  (sum(rate(http_requests_total{status_code=~"5.."}[5m])) / clamp_min(sum(rate(http_requests_total[5m])), 1e-9)) > 0.05
  and sum(rate(http_requests_total[5m])) > 0.1
  ```
- Pod readiness: `sum(kube_pod_status_ready{namespace="bookstore", condition="true"})`
- Scrape health: `up{job="bookstore-backend"}`

---

## 7. Grafana Dashboard

File: `monitoring/grafana-dashboard.json`  
Title: **Online Bookstore Monitoring**  
Datasource: Prometheus (template variable `DS_PROMETHEUS`)

Panels:

1. **HTTP Request Rate** — Time series, `sum(rate(http_requests_total[5m]))`
2. **HTTP Requests by Status Code** — Bar chart, `sum by (status_code) (http_requests_total)`
3. **Backend CPU Usage** — Time series, `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))`
4. **Backend Pod Availability / Readiness** — Stat, `sum(kube_pod_status_ready{namespace="bookstore", condition="true"})`, `count(kube_pod_info{namespace="bookstore"})`, `up{job="bookstore-backend"}`

---

## 8. Alert Rule

See `monitoring/alert-rule.md` and `monitoring/alert-rule.yaml` for full details.
The rule is also **auto-provisioned** into Grafana from `monitoring/grafana-alerting-configmap.yaml` (mounted at `/etc/grafana/provisioning/alerting`), so it appears under **Alerting → Alert rules → Bookstore Alerts → BookstoreHighHTTP5xxRate** without manual UI setup.

| Setting | Value |
|---|---|
| Rule | `BookstoreHighHTTP5xxRate` |
| Condition | 5xx rate / total rate > 0.05 |
| Safeguard | `clamp_min(..., 1e-9)` and total rate > 0.1 req/s |
| Evaluation interval | 1m |
| Pending period | 2m |

Trigger a simulated 5xx burst using the debug endpoint:

```bash
kubectl port-forward -n bookstore svc/backend-service 3000:3000 &
for i in $(seq 1 300); do
  curl -s -o /dev/null http://localhost:3000/api/books
  curl -s -o /dev/null http://localhost:3000/api/debug/500
  curl -s -o /dev/null http://localhost:3000/api/books
  curl -s -o /dev/null http://localhost:3000/api/books
  sleep 0.5
done &
```

Wait ~3 minutes for the alert to transition Pending → Firing.

---

## 9. Screenshots (placeholders)

> Replace these with actual screenshots before submission.

- [ ] `kubectl get nodes,pods,svc,pvc -n bookstore` — `docs/screenshots/k8s-resources.png`
- [ ] Backend `/api/books` and `/api/orders` responses — `docs/screenshots/backend-api.png`
- [ ] Frontend UI — `docs/screenshots/frontend.png`
- [ ] Prometheus targets (`bookstore-backend` UP) — `docs/screenshots/prometheus-targets.png`
- [ ] Grafana dashboard "Online Bookstore Monitoring" — `docs/screenshots/grafana-dashboard.png`
- [ ] Grafana alert firing — `docs/screenshots/grafana-alert-firing.png`
- [ ] Docker Hub repositories — `docs/screenshots/dockerhub.png`

---

## 10. Execution Checklist (run in order)

```bash
# 0. Configure placeholders
export DOCKERHUB_USER=jahnavi2017
export IMAGE_TAG=latest

# 1. Verify repo
git status

# 2. Build & push images
docker login
docker build -t $DOCKERHUB_USER/bookstore-backend:$IMAGE_TAG ./backend
docker push $DOCKERHUB_USER/bookstore-backend:$IMAGE_TAG
docker build -t $DOCKERHUB_USER/bookstore-frontend:$IMAGE_TAG ./frontend
docker push $DOCKERHUB_USER/bookstore-frontend:$IMAGE_TAG

# 3. Update manifests with your Docker Hub username (replace literal placeholder)
# Edit k8s/backend-deployment.yaml and k8s/frontend-deployment.yaml:
#   image: jahnavi2017/bookstore-backend:latest
#   image: jahnavi2017/bookstore-frontend:latest

# 4. Deploy application
kubectl apply -f k8s/namespace.yaml
kubectl apply -f k8s/
kubectl rollout status deployment/postgres -n bookstore
kubectl rollout status deployment/backend -n bookstore
kubectl rollout status deployment/frontend -n bookstore

# 5. Deploy monitoring
kubectl apply -f monitoring/prometheus-config.yaml
kubectl apply -f monitoring/prometheus-deployment.yaml
kubectl apply -f monitoring/kube-state-metrics.yaml
kubectl apply -f monitoring/grafana-dashboard-configmap.yaml
kubectl apply -f monitoring/grafana-alerting-configmap.yaml
kubectl apply -f monitoring/grafana-deployment.yaml
kubectl rollout status deployment/prometheus -n bookstore
kubectl rollout status statefulset/grafana -n bookstore

# 6. Verify resources
kubectl get pods,svc,pvc,deploy -n bookstore
kubectl get nodes

# 7. Port-forward & test API
kubectl port-forward -n bookstore svc/backend-service 3000:3000
# In another terminal:
curl http://localhost:3000/health
curl http://localhost:3000/api/books
curl -X POST http://localhost:3000/api/orders -H "Content-Type: application/json" -d '{"bookIds":[1]}'
curl http://localhost:3000/metrics | head

# 8. Access frontend
kubectl port-forward -n bookstore svc/frontend-service 8080:80
# open http://localhost:8080
# or: minikube service frontend-service -n bookstore --url

# 9. Access Prometheus & Grafana
kubectl port-forward -n bookstore svc/prometheus-service 9090:9090
kubectl port-forward -n bookstore svc/grafana-service 3001:3000
# open http://localhost:9090/targets  and  http://localhost:3001 (admin/admin)

# 10. Trigger 5xx alert (after configuring alert in Grafana)
kubectl port-forward -n bookstore svc/backend-service 3000:3000 &
for i in $(seq 1 300); do
  curl -s -o /dev/null http://localhost:3000/api/books
  curl -s -o /dev/null http://localhost:3000/api/debug/500
  curl -s -o /dev/null http://localhost:3000/api/books
  curl -s -o /dev/null http://localhost:3000/api/books
  sleep 0.5
done &

# 11. Commit & push
git add .
git commit -m "Complete SSED AI316B ESE Set A: bookstore K8s deployment and monitoring"
git push origin main
```

---

## 11. Notes

- **Secret values:** `secret.yaml` contains Base64-encoded demo credentials (`bookstore` / `change-me`). In production, use `kubectl create secret generic` or an external secret manager.
- **Probes:** Backend liveness/readiness hit `/health`; frontend probes hit `/`.
- **Ingress:** Optional; requires an Ingress controller and DNS/hosts entry for `bookstore.local`.

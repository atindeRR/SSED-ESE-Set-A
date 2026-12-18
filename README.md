# SET A — Online Bookstore: Containerization, Kubernetes Deployment & Monitoring

**Course:** SSED (AI316B) — End-Semester Exam, Set A
**Student:** Samveg Jain
**Fork:** https://github.com/samvegjain13/SSED-ESE-Set-A (forked from [atindeRR/SSED-ESE-Set-A](https://github.com/atindeRR/SSED-ESE-Set-A))

Both questions are completed on the **same Online Bookstore application** (supplied React + Node.js/Express + PostgreSQL starter), deployed on the Docker Desktop Kubernetes cluster (k8s v1.36.1) with **Ingress** for external access.

| Application | URL |
|---|---|
| Online Bookstore (frontend, via Ingress) | http://localhost |
| Prometheus UI | http://localhost:9090 |
| Grafana UI (admin / admin) | http://localhost:3000 |

| Images (Docker Hub) | Tags |
|---|---|
| https://hub.docker.com/r/samveg30/bookstore-backend | `1.0`, `latest` |
| https://hub.docker.com/r/samveg30/bookstore-frontend | `1.0`, `latest` |

---

## Q1 — Containerization and Kubernetes Deployment (50 Marks)

### Part A — Docker containerization

- `backend/Dockerfile` — `node:20-alpine`, production dependencies only (`npm ci --omit=dev`), runs as the non-root `node` user, layer caching optimized (dependencies copied before source). The PostgreSQL connection string is injected through the `DATABASE_URL` environment variable (from the Kubernetes Secret).
- `frontend/Dockerfile` — **multi-stage build**: stage 1 compiles the Vite bundle (`node:20-alpine`), stage 2 serves it with `nginx:1.27-alpine` using the supplied `nginx.conf` (SPA fallback + `/api` and `/metrics` proxying to the backend Service).
- One-line source adjustment (permitted by General Instruction 7): `main.jsx` now uses `??` instead of `||` so the built app calls the API with **relative URLs** through the nginx proxy (`VITE_API_URL=""` at build time).
- `package-lock.json` files were added for reproducible `npm ci` installs.

### Part B — Kubernetes deployment

All manifests live in `k8s/` and are applied in filename order:

| File | Resource | Requirement covered |
|---|---|---|
| `00-namespace.yaml` | Namespace `bookstore` | B.1 |
| `01-configmap.yaml` | ConfigMap `bookstore-config` (DB host/name, port) | B.5 |
| `02-secret.yaml` | Secret `bookstore-secret` (PostgreSQL user/password, `DATABASE_URL`) | B.6 |
| `03-database-pvc.yaml` | PVC `postgres-pvc` (1Gi, dynamically bound) | B.7 |
| `04-database.yaml` | PostgreSQL 16 Deployment + ClusterIP Service | B.2, B.3 |
| `05-backend.yaml` | Backend Deployment + ClusterIP Service (`backend:3000`) | B.2, B.3, B.8, B.9 |
| `06-frontend.yaml` | Frontend Deployment + ClusterIP Service | B.2, B.3, B.8 |
| `07-ingress.yaml` | Ingress (`ingressClassName: nginx`) exposing the frontend | B.4 |
| `08-hpa.yaml` | HorizontalPodAutoscaler (optional, **not applied** — requires metrics-server, which is not part of the graded task) | — |

Key configuration:

- **Service DNS communication (B.10):** the backend reaches PostgreSQL at `postgres.bookstore.svc.cluster.local:5432` (set in both the ConfigMap `DB_HOST` and the Secret `DATABASE_URL`).
- **Resource requests/limits (B.8):** backend `100m/128Mi` requests, `500m/256Mi` limits; frontend `50m/64Mi` requests, `200m/128Mi` limits.
- **Health probes (B.9):** backend readiness *and* liveness probes on `GET /health`.
- **ingress-nginx** was installed from the official manifests (controller v1.13.3) to make the Ingress functional; the frontend is reachable at http://localhost (host-less catch-all rule, no `/etc/hosts` edit needed).

### Verification (evidence in `evidence/` and `screenshots/`)

```
kubectl get pods -n bookstore     # 3/3 Running/Ready        -> evidence/q1-kubectl-pods.txt
kubectl get svc -n bookstore      # backend, frontend, postgres -> evidence/q1-kubectl-svc.txt
kubectl get pvc -n bookstore      # postgres-pvc Bound       -> evidence/q1-kubectl-pvc.txt
kubectl get ingress -n bookstore  # bookstore-ingress        -> evidence/q1-kubectl-ingress.txt
```

- Book catalogue: `GET http://localhost/api/books` returns the seeded books -> `evidence/q1-app-connectivity.txt`, `screenshots/01-frontend-catalogue.jpeg`
- Demo order: `POST http://localhost/api/orders` returns `{"message":"Demo order accepted",...}` (also demonstrated through the UI button, alert "Demo order accepted").

### Q1 command sequence (reproduce)

```bash
docker build -t samveg30/bookstore-backend:1.0 -t samveg30/bookstore-backend:latest backend
docker build -t samveg30/bookstore-frontend:1.0 -t samveg30/bookstore-frontend:latest frontend
docker push samveg30/bookstore-backend:1.0 && docker push samveg30/bookstore-backend:latest
docker push samveg30/bookstore-frontend:1.0 && docker push samveg30/bookstore-frontend:latest

kubectl apply -f https://raw.githubusercontent.com/kubernetes/ingress-nginx/controller-v1.13.3/deploy/static/provider/cloud/deploy.yaml
kubectl apply -f k8s/
```

---

## Q2 — Monitoring, Dashboarding and Alerting (50 Marks)

The monitoring stack (Prometheus + kube-state-metrics + Grafana) is deployed in the `monitoring` namespace from the manifests in `monitoring/`.

### Part A — Application metrics and Prometheus (20 Marks)

- The supplied backend already exposes Prometheus metrics at `/metrics` via `prom-client`: the `http_requests_total` counter (labels `method`, `route`, `status_code`) plus default process metrics -> `evidence/q2-backend-metrics.txt`, `screenshots/02-prometheus-targets-up.jpeg`.
- `prometheus/prometheus.yml` (mounted into the Prometheus pod through `monitoring/11-prometheus-configmap.yaml`) configures three scrape jobs:
  1. `bookstore-backend` — scrapes the backend **Service in the `bookstore` namespace** at `backend.bookstore.svc.cluster.local:3000`;
  2. `kube-state-metrics` — object-state metrics for the pod-availability panel;
  3. `kubelet-cadvisor` — container CPU/memory via the API-server node proxy (RBAC in `monitoring/10-prometheus-rbac.yaml`).
- **All three targets are UP** -> `screenshots/02-prometheus-targets-up.jpeg`, `evidence/q2-prometheus-targets.txt`.

**Required PromQL queries (executed in Prometheus, screenshots 03–05):**

| # | Query | Result & interpretation |
|---|---|---|
| 1 | `sum(rate(http_requests_total[5m]))` | ≈ 0.24 req/s — total HTTP request rate across the bookstore backend over a 5-minute window |
| 2 | `sum by (status_code) (http_requests_total)` | `200 → 190`, `201 → 4` — cumulative requests grouped by status code, showing healthy traffic (2xx) and enabling 5xx tracking |
| 3 | `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))` | ≈ 0.015 cores — total CPU usage of all containers in the `bookstore` namespace, sourced from kubelet cAdvisor |

### Part B — Grafana dashboard (15 Marks)

Grafana (NodePort-style LoadBalancer at http://localhost:3000, admin/admin) auto-provisions:

- the **Prometheus data source** (`monitoring/31-grafana-provisioning.yaml`, from `grafana/datasource.yaml`);
- the **"Online Bookstore Monitoring"** dashboard (`grafana/online-bookstore-monitoring.json`, also embedded as ConfigMap) with the four required panels:

| Panel | Query | Visualization |
|---|---|---|
| HTTP Request Rate | `sum(rate(http_requests_total[5m]))` | Time series (req/s) |
| HTTP Requests by Status Code | `sum by (status_code) (http_requests_total)` | Stacked time series by `status_code` |
| Backend CPU Usage (cores) | `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", pod=~"backend-.*", container!="", container!="POD"}[5m]))` | Time series (CPU cores of backend pods) |
| Backend Pod Availability | `kube_deployment_status_replicas_available{namespace="bookstore", deployment="backend"}` | Stat (available replicas, via kube-state-metrics) |

Evidence: `screenshots/06-grafana-dashboard.jpeg` (all panels with data), `screenshots/11-grafana-dashboard-5xx-spike.jpeg` (HTTP 500 series visible during the alert test).

### Part C — Alerting (10 Marks)

One Grafana-managed alert rule, provisioned from `grafana/alert-rules.yaml`:

- **Name:** *Online Bookstore - HTTP 5xx error rate above 5% for 2 minutes*
- **Condition:** `$A / $B * 100 > 5` where A = `sum(rate(http_requests_total{status_code=~"5.."}[5m]))` and B = `clamp_min(sum(rate(http_requests_total[5m])), 0.001)`
- **Evaluation interval:** 1 minute (group `bookstore-alerts`); **`for`: 2 minutes** (must stay above 5% for 2 consecutive evaluations)
- **No-traffic protection:** the `clamp_min(..., 0.001)` denominator turns 0/0 into 0% when no requests are served, and `noDataState: OK` keeps the rule healthy if the query returns no data at all — so the alert can never fire from silence.
- **Controlled demonstration:** PostgreSQL was scaled to 0 (`kubectl scale deployment postgres --replicas=0 -n bookstore`) while ~1,660 requests were sent to `/api/books`, producing 5xx errors:

| Phase | Error rate (A/B×100) | Rule state |
|---|---|---|
| Baseline | 0% | Normal (`screenshots/07`) |
| postgres scaled to 0, error traffic started | rising | **Pending** (`screenshots/08`) |
| sustained > 5% for 2 min | **73.35%** | **Firing** (`screenshots/09`, `10`) |
| postgres restored, errors decayed | → 0% | **Normal** again (`screenshots/12`) |

External email delivery is not required; the default Grafana contact point receives notifications.

### Part D — Verification and documentation

- Prometheus target status: `screenshots/02-prometheus-targets-up.jpeg`
- Dashboard panels with data: `screenshots/06`, `11`
- Alert rule configuration + evaluation states: `screenshots/07`–`10`, `12`
- PromQL query outputs: `screenshots/03`–`05`
- Configuration: `prometheus/prometheus.yml`, `monitoring/`, `grafana/`

### Q2 command sequence (reproduce)

```bash
kubectl apply -f monitoring/            # namespace, RBAC, ConfigMaps, Prometheus, kube-state-metrics, Grafana
# Prometheus UI:    http://localhost:9090/targets   (all targets UP)
# Grafana UI:       http://localhost:3000           (login admin/admin -> "Online Bookstore Monitoring")
```

*The ConfigMap manifests (`monitoring/11-*.yaml`, `31-*.yaml`, `32-*.yaml`) are generated from the canonical files in `prometheus/` and `grafana/` with `kubectl create configmap ... --dry-run=client -o yaml`, so editing those files and regenerating keeps the stack in sync.*

---

## Repository structure

```
.
├── backend/                     # Node.js/Express API (starter) + Dockerfile + lockfile
│   ├── Dockerfile
│   └── src/server.js            # /health, /api/books, /api/orders, /metrics
├── frontend/                    # React + Vite (starter) + multi-stage Dockerfile
│   ├── Dockerfile
│   └── nginx.conf               # serves SPA, proxies /api and /metrics to backend
├── k8s/                         # Q1 — application manifests (apply in order)
├── prometheus/prometheus.yml    # Q2 — Prometheus scrape configuration
├── monitoring/                  # Q2 — Prometheus, kube-state-metrics, Grafana manifests
├── grafana/                     # Q2 — datasource, alert rule, dashboard JSON export
├── screenshots/                 # 01–12: UI, targets, PromQL results, dashboard, alert lifecycle
├── evidence/                    # kubectl outputs, connectivity tests, metrics, alert lifecycle
└── README.md
```

## Environment notes

- Cluster: **Docker Desktop Kubernetes** (v1.36.1, kind-based single node) — "Minikube, Kind, or any available Kubernetes cluster" per the paper.
- LoadBalancer-type Services (Prometheus, Grafana) are mapped by Docker Desktop to `localhost:9090` / `localhost:3000`; the app itself uses **Ingress** at `http://localhost` as required.
- `k8s/08-hpa.yaml` is included for completeness but not applied: scaling it requires metrics-server, which is out of scope for the graded tasks.

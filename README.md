# Online Bookstore on Kubernetes — Deployment and Monitoring

**ESE Set A — SSED (AI316B)**
**Name:** Samveg Jain
**Fork:** https://github.com/samvegjain13/SSED-ESE-Set-A (forked from atindeRR/SSED-ESE-Set-A)

This is my submission for both questions. I took the starter bookstore app (React frontend, Node/Express backend, PostgreSQL), containerized it, deployed it on Kubernetes, and then added Prometheus and Grafana monitoring with an alert rule for HTTP 5xx errors. I used the Docker Desktop built-in Kubernetes cluster (v1.36.1) with the ingress-nginx controller for external access.

## URLs

| What | URL |
|---|---|
| Bookstore frontend (through Ingress) | http://localhost |
| Prometheus | http://localhost:9090 |
| Grafana (admin / admin) | http://localhost:3000 |

My images on Docker Hub:
- https://hub.docker.com/r/samveg30/bookstore-backend (tags `1.0`, `latest`)
- https://hub.docker.com/r/samveg30/bookstore-frontend (tags `1.0`, `latest`)

---

## Q1 — Containerization and Kubernetes Deployment

### What I did with the source

The starter code itself did not need many changes:

- I added `package-lock.json` for both apps so the Docker builds can use `npm ci` and are reproducible.
- In `frontend/src/main.jsx` I changed `||` to `??` in the API URL fallback. The frontend build now sets `VITE_API_URL=""`, so the app calls `/api/...` with a relative URL and nginx (see `frontend/nginx.conf`) proxies it to the backend service. Without this the built app would try to call `http://localhost:3000` in the browser, which is wrong once it runs behind Ingress. Instruction 7 allows modifying the source, and this was the smallest change that makes the container work as deployed.

### Dockerfiles

**Frontend** (`frontend/Dockerfile`) is a multi-stage build, as required: stage 1 builds the Vite bundle on `node:20-alpine`, stage 2 copies only the `dist/` output into `nginx:1.27-alpine` with the supplied `nginx.conf`. The final image is ~74MB.

**Backend** (`backend/Dockerfile`) uses `node:20-alpine`, installs only production dependencies (`npm ci --omit=dev`), copies dependencies before source for layer caching, and runs as the non-root `node` user. The Postgres connection string comes in through the `DATABASE_URL` environment variable, not hardcoded anywhere.

I built and pushed both:

```bash
docker build -t samveg30/bookstore-backend:1.0 -t samveg30/bookstore-backend:latest backend
docker build -t samveg30/bookstore-frontend:1.0 -t samveg30/bookstore-frontend:latest frontend
docker push samveg30/bookstore-backend:1.0
docker push samveg30/bookstore-backend:latest
docker push samveg30/bookstore-frontend:1.0
docker push samveg30/bookstore-frontend:latest
```

### Kubernetes manifests

Everything is in `k8s/`, applied in filename order with `kubectl apply -f k8s/`:

| File | What it creates |
|---|---|
| `00-namespace.yaml` | `bookstore` namespace |
| `01-configmap.yaml` | `bookstore-config` (DB host, DB name, app port) |
| `02-secret.yaml` | `bookstore-secret` (Postgres user/password, `DATABASE_URL`) |
| `03-database-pvc.yaml` | `postgres-pvc`, 1Gi, binds dynamically to the default StorageClass |
| `04-database.yaml` | PostgreSQL 16 Deployment + ClusterIP Service, data on the PVC |
| `05-backend.yaml` | Backend Deployment + ClusterIP Service |
| `06-frontend.yaml` | Frontend Deployment + ClusterIP Service |
| `07-ingress.yaml` | Ingress for the frontend (ingress-nginx) |
| `08-hpa.yaml` | HPA for the backend (see note at the bottom, not applied) |

Things I want to point out:

- Backend-to-database communication uses the cluster Service DNS `postgres.bookstore.svc.cluster.local:5432` (set in the ConfigMap and inside `DATABASE_URL`).
- Backend and frontend have resource requests and limits (backend 100m/128Mi requests, 500m/256Mi limits; frontend 50m/64Mi requests, 200m/128Mi limits).
- Backend has both readiness and liveness probes on `/health`.
- I installed ingress-nginx (controller v1.13.3, official static manifests) so the Ingress actually works, and made the Ingress rule host-less, so http://localhost works on Docker Desktop without touching `/etc/hosts`.

### Verification

```
> kubectl get pods -n bookstore
NAME                        READY   STATUS    RESTARTS   AGE
backend-6fd897468b-d62j9    1/1     Running   3          ...
frontend-5d9d7c4545-ght49   1/1     Running   0          ...
postgres-86d9b8f5b9-bkbdz   1/1     Running   0          ...

> kubectl get pvc -n bookstore
NAME           STATUS   VOLUME                                     CAPACITY   ACCESS MODES   STORAGECLASS
postgres-pvc   Bound    pvc-ab15487f-...                          1Gi        RWO            standard
```

(Saved outputs: `evidence/q1-kubectl-pods.txt`, `q1-kubectl-svc.txt`, `q1-kubectl-pvc.txt`, `q1-kubectl-ingress.txt`.)

The backend restarts a couple of times on first start because it comes up before Postgres is ready and exits if DB init fails; Kubernetes restarts it and it stabilizes. After that everything is green.

- Frontend: http://localhost returns HTTP 200 and shows the catalogue (screenshot `screenshots/01-frontend-catalogue.jpeg`).
- `GET /api/books` returns the seeded books, `POST /api/orders` returns 201 with `"Demo order accepted"`. Clicking "Place demo order" in the UI shows the same alert. Full outputs in `evidence/q1-app-connectivity.txt`.

One thing that tripped me up while testing on Windows: plain `curl -d '{"bookIds":[1]}'` from PowerShell sends the body without the quotes (PowerShell strips them), and the backend correctly rejects the malformed JSON, which looks like a 500 server error. Use `Invoke-WebRequest` or escape the quotes (`-d '{\"bookIds\":[1]}'`). I noted this in the evidence file since an examiner testing the same way would hit it too.

---

## Q2 — Monitoring, Dashboarding and Alerting

The monitoring stack runs in a separate `monitoring` namespace, deployed from the manifests in `monitoring/`:

- **Prometheus** (`prom/prometheus:v2.54.1`) with my config from `prometheus/prometheus.yml` mounted via ConfigMap, reachable at http://localhost:9090
- **kube-state-metrics** (for object state like deployment replica counts)
- **Grafana** (`grafana/grafana:11.3.0`) at http://localhost:3000, with the datasource, dashboard and alert rule provisioned automatically

### Metrics endpoint and scraping

The starter backend already exposes `/metrics` with `prom-client` — it has the `http_requests_total` counter (labels: `method`, `route`, `status_code`) plus the default process metrics, so I did not need to add instrumentation, just prove it works (`evidence/q2-backend-metrics.txt`).

In `prometheus/prometheus.yml` I configured three scrape jobs:

1. `bookstore-backend` — scrapes the backend Service in the `bookstore` namespace at `backend.bookstore.svc.cluster.local:3000`, i.e. over the cluster Service DNS.
2. `kube-state-metrics` — needed for the pod availability panel.
3. `kubelet-cadvisor` — container CPU metrics, fetched through the API server's node proxy with the Prometheus ServiceAccount token (RBAC in `monitoring/10-prometheus-rbac.yaml`).

All three targets show **UP** in Prometheus (`screenshots/02-prometheus-targets-up.jpeg`).

### The three required PromQL queries

I ran these in the Prometheus UI (screenshots 03, 04, 05):

**1. HTTP request rate** — `sum(rate(http_requests_total[5m]))`
Gave ~0.24 req/s at the time. This is the total traffic the backend is handling per second, averaged over 5 minutes.

**2. Requests grouped by status code** — `sum by (status_code) (http_requests_total)`
Gave `200 → 190`, `201 → 4` (plus 500s later during my alert test). Useful to see the health of traffic at a glance and to catch error spikes.

**3. Container CPU in the bookstore namespace** — `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))`
Gave ~0.015 cores. Comes from kubelet cAdvisor; the two `container` filters exclude pod-level empty entries.

### Grafana dashboard: "Online Bookstore Monitoring"

I provisioned the Prometheus datasource and the dashboard as files (no manual UI setup), so the setup is reproducible: `grafana/datasource.yaml`, `grafana/dashboard-provider.yaml` and the dashboard export `grafana/online-bookstore-monitoring.json` (also mounted as ConfigMaps, see `monitoring/31-*.yaml` and `32-*.yaml`).

The four required panels:

| Panel | Query | Type |
|---|---|---|
| HTTP Request Rate | `sum(rate(http_requests_total[5m]))` | time series |
| HTTP Requests by Status Code | `sum by (status_code) (http_requests_total)` | stacked time series |
| Backend CPU Usage (cores) | `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", pod=~"backend-.*", container!="", container!="POD"}[5m]))` | time series |
| Backend Pod Availability | `kube_deployment_status_replicas_available{namespace="bookstore", deployment="backend"}` | stat |

For the CPU panel I filtered to `pod=~"backend-.*"` so it shows the backend specifically, not every container in the namespace. Screenshots with live data: `screenshots/06-grafana-dashboard.jpeg` and `11-grafana-dashboard-5xx-spike.jpeg`.

### Alert rule: HTTP 5xx error rate above 5% for 2 minutes

Provisioned from `grafana/alert-rules.yaml` (Grafana-managed alert):

- **A:** `sum(rate(http_requests_total{status_code=~"5.."}[5m]))` (5xx rate)
- **B:** `clamp_min(sum(rate(http_requests_total[5m])), 0.001)` (total rate, floored)
- **C:** `$A / $B * 100` (error percentage)
- **D:** C is above 5 → alert condition
- Group evaluates **every 1m**, rule fires only after the condition holds for **2m** (`for: 2m`)

For the "avoid false alerts when there is no traffic" requirement: with `clamp_min`, zero traffic gives 0 / 0.001 = 0%, so the ratio can never cross 5% from silence, and `noDataState: OK` covers the case where the query returns nothing at all. I picked a 1 minute evaluation interval with a 2 minute hold so short bursts do not page anyone.

**How I demonstrated it.** I scaled Postgres to zero (`kubectl scale deployment postgres --replicas=0 -n bookstore`) and sent about 1,660 requests at `/api/books`, which then failed with 500s:

| Phase | Error rate | State |
|---|---|---|
| before the test | ~0% | Normal (`screenshots/07`) |
| errors flowing | rising | Pending (`screenshots/08`) |
| sustained above 5% for 2 min | **73.35%** | **Firing** (`screenshots/09`, `10`) |
| Postgres restored, errors aged out | back to ~0% | Normal (`screenshots/12`) |

The 73.35% in screenshot 10 is exactly A/B×100 (0.573 / 0.782). After scaling Postgres back up the alert recovered on its own. External email delivery was not required, so the default Grafana contact point is used.

### Reproducing the monitoring setup

```bash
kubectl apply -f monitoring/

# Prometheus targets:  http://localhost:9090/targets   (all UP)
# Grafana:             http://localhost:3000           (admin/admin)
#                      dashboard "Online Bookstore Monitoring" under the Bookstore folder
```

The ConfigMap manifests in `monitoring/` (files `11-`, `31-`, `32-`) are generated from the source files in `prometheus/` and `grafana/`, for example:

```bash
kubectl -n monitoring create configmap prometheus-config \
  --from-file=prometheus.yml=prometheus/prometheus.yml \
  --dry-run=client -o yaml > monitoring/11-prometheus-configmap.yaml
```

So if you edit `prometheus/prometheus.yml` or the Grafana files, regenerate the ConfigMaps and re-apply.

---

## Repository structure

```
.
├── backend/          starter API + my Dockerfile + lockfile
├── frontend/         starter React app + my multi-stage Dockerfile + lockfile
├── k8s/              Q1 manifests (namespace, configmap, secret, pvc, db, backend, frontend, ingress, hpa)
├── prometheus/       prometheus.yml (scrape configuration)
├── monitoring/       Prometheus + kube-state-metrics + Grafana manifests
├── grafana/          datasource, alert rule, dashboard JSON export
├── screenshots/      01–12: frontend, targets, PromQL results, dashboard, alert lifecycle
├── evidence/         kubectl outputs, connectivity tests, metrics endpoint, alert test log
└── README.md
```

## Notes

- I used Docker Desktop's built-in Kubernetes since the paper allows "Minikube, Kind, or any available Kubernetes cluster". Prometheus and Grafana are exposed as LoadBalancer services because Docker Desktop maps those ports to localhost directly (9090 was also taken on my machine by an old container, which I removed).
- `k8s/08-hpa.yaml` is there for completeness but I did not apply it: it needs metrics-server, which is not installed in this cluster and is not part of the graded tasks.
- All screenshots are numbered in the order of the story: 01 frontend, 02 Prometheus targets, 03–05 the three PromQL queries, 06 dashboard, 07–12 the alert lifecycle.

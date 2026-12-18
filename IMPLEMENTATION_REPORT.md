# Implementation Report — SSED ESE Set A (Online Bookstore)

## 1. Summary

All tasks for **Q1 (Containerization and Kubernetes Deployment)** and **Q2 (Monitoring, Dashboarding, and Alerting)** have been implemented, deployed on a local Minikube Kubernetes cluster (`v1.37.0`), and verified end-to-end.

---

## 2. Question-Wise Implementation

### Q1 — Containerization and Kubernetes Deployment

#### Part A: Docker Containerization
| File | Implementation Details |
|---|---|
| [backend/Dockerfile](file:///c:/Users/virbh/OneDrive/Desktop/ESE/SSED-ESE-Set-A/backend/Dockerfile) | Multi-stage `node:20-alpine` image (`deps` stage installs production-only dependencies with `npm install --omit=dev`; runtime stage copies `node_modules`, `package*.json`, and `src/`, runs as non-root `USER node`, exposes port `3000`, and defines a Node `fetch` `HEALTHCHECK` against `/health`). |
| [backend/.dockerignore](file:///c:/Users/virbh/OneDrive/Desktop/ESE/SSED-ESE-Set-A/backend/.dockerignore) | Excludes `node_modules`, logs, `.env`, and `.git` from build context. |
| [backend/src/server.js](file:///c:/Users/virbh/OneDrive/Desktop/ESE/SSED-ESE-Set-A/backend/src/server.js) | Preserves `/health`, `/api/books`, `/api/orders`, and `/metrics` (`prom-client` default metrics + `http_requests_total`). Added `DB_HOST` fallback construction for `DATABASE_URL` and `initDbWithRetry(15, 2000)` so backend waits cleanly for PostgreSQL startup in Kubernetes. |
| [frontend/Dockerfile](file:///c:/Users/virbh/OneDrive/Desktop/ESE/SSED-ESE-Set-A/frontend/Dockerfile) | Multi-stage build: `node:20-alpine` builds the React/Vite app (`VITE_API_URL=""` so browser calls go to same-origin `/api/...`); `nginx:1.27-alpine` serves static `dist/` assets on port `80` with `nginx.conf` reverse-proxying `/api/`, `/metrics`, and `/health`. |
| [frontend/.dockerignore](file:///c:/Users/virbh/OneDrive/Desktop/ESE/SSED-ESE-Set-A/frontend/.dockerignore) | Excludes `node_modules`, `dist`, logs, and `.git`. |
| [frontend/src/main.jsx](file:///c:/Users/virbh/OneDrive/Desktop/ESE/SSED-ESE-Set-A/frontend/src/main.jsx) | Fixed `API_BASE` handling so an empty `VITE_API_URL` (`""`) does not fall back to `http://localhost:3000`, and added an inline order confirmation banner (`role="status"`). |
| [docker-compose.yml](file:///c:/Users/virbh/OneDrive/Desktop/ESE/SSED-ESE-Set-A/docker-compose.yml) | Complete local Compose stack (`db`, `backend`, `frontend`) with `pgdata` volume and PostgreSQL healthcheck. |

**Built & Pushed Docker Hub Images (`tanusingh13`):**
- Backend: `tanusingh13/bookstore-backend:1.0.0` (and `:latest`) — `206 MB` — https://hub.docker.com/r/tanusingh13/bookstore-backend (`sha256:49c0a735e88bb166ce1981569d99faa5ceead93dfedfbd567d6fcfec9d53ade0`)
- Frontend: `tanusingh13/bookstore-frontend:1.0.0` (and `:latest`) — `73.8 MB` — https://hub.docker.com/r/tanusingh13/bookstore-frontend (`sha256:6ba09a208834eb525001d605af44219af24a44f54dbe2136f84857515d9863c1`)

**Submission Links & Verified Endpoints:**
- **Student Name / Roll Number:** Tanu Singh (`202401100300262`)
- **Student GitHub Repository:** https://github.com/TanuS2428/Online-Bookstore
- **Student GitHub Fork (for PR):** https://github.com/TanuS2428/SSED-ESE-Set-A
- **GitHub Pull Request:** https://github.com/atindeRR/SSED-ESE-Set-A/pull/244
- **Upstream Instructor Repository:** https://github.com/atindeRR/SSED-ESE-Set-A
- **Public Verified HTTPS URLs (Cloudflare Quick Tunnels via `cloudflared --protocol http2`):**
  - *Security Note:* Only `svc/frontend` (`80`), `svc/prometheus` (`9090`), and `svc/grafana` (`3000`) are tunneled. PostgreSQL (`5432`), Kubernetes Secrets, ConfigMaps, and internal ClusterIP services remain cluster-internal only.
  - *Tunnel Dependency:* These `*.trycloudflare.com` URLs are temporary account-less tunnels that stay active only while Minikube, `kubectl port-forward`, and `cloudflared` remain running on the host machine.
  - | Service Name | Full Clickable URL | HTTP Status | Scope | Tunnel / Command Required |
    |---|---|---|---|---|
    | Bookstore Frontend UI | https://luck-circumstances-privacy-guam.trycloudflare.com/ | `HTTP 200 OK` | Public | `kubectl port-forward -n bookstore svc/frontend 18080:80` + `cloudflared tunnel --protocol http2 --url http://127.0.0.1:18080` |
    | Backend Health | https://luck-circumstances-privacy-guam.trycloudflare.com/health | `HTTP 200 OK` (`{"status":"ok"}`) | Public (Nginx proxy) | Same frontend port-forward + tunnel |
    | Books API (`GET`/`POST`) | https://luck-circumstances-privacy-guam.trycloudflare.com/api/books | `HTTP 200 OK` | Public (Nginx proxy) | Same frontend port-forward + tunnel |
    | Orders API (`POST`) | https://luck-circumstances-privacy-guam.trycloudflare.com/api/orders | `POST` -> `HTTP 201 Created` (`GET` -> `404`, `POST`-only endpoint) | Public (Nginx proxy) | Same frontend port-forward + tunnel |
    | Backend Metrics | https://luck-circumstances-privacy-guam.trycloudflare.com/metrics | `HTTP 200 OK` | Public (Nginx proxy) | Same frontend port-forward + tunnel |
    | Prometheus UI | https://pond-licensing-although-valves.trycloudflare.com/ | `HTTP 200 OK` | Public | `kubectl port-forward -n monitoring svc/prometheus 19090:9090` + `cloudflared tunnel --protocol http2 --url http://127.0.0.1:19090` |
    | Prometheus Targets | https://pond-licensing-although-valves.trycloudflare.com/targets | `HTTP 200 OK` (4/4 targets `UP`) | Public | Same Prometheus port-forward + tunnel |
    | Grafana Home | https://critics-group-possession-maintains.trycloudflare.com/ | `HTTP 200 OK` | Public | `kubectl port-forward -n monitoring svc/grafana 13030:3000` + `cloudflared tunnel --protocol http2 --url http://127.0.0.1:13030` |
    | Grafana Dashboard (`Online Bookstore Monitoring`) | https://critics-group-possession-maintains.trycloudflare.com/d/online-bookstore-monitoring/online-bookstore-monitoring | `HTTP 200 OK` (5 panels) | Public | Same Grafana port-forward + tunnel |
    | Grafana Alerting | https://critics-group-possession-maintains.trycloudflare.com/alerting/list | `HTTP 200 OK` | Public | Same Grafana port-forward + tunnel |
- **Local-Only Port-Forward URLs (Minikube):**
  - Bookstore Frontend / Health / APIs / Metrics (`HTTP 200` / `POST 201`): `http://127.0.0.1:18080/`, `http://127.0.0.1:18080/health`, `http://127.0.0.1:18080/api/books`, `http://127.0.0.1:18080/api/orders`, `http://127.0.0.1:18080/metrics` (`kubectl port-forward -n bookstore svc/frontend 18080:80`; NodePort `30830`)
  - Prometheus UI / Targets (`HTTP 200`): `http://127.0.0.1:19090/`, `http://127.0.0.1:19090/targets` (`kubectl port-forward -n monitoring svc/prometheus 19090:9090`; NodePort `30090`)
  - Grafana / Dashboard / Alerting (`HTTP 200`): `http://127.0.0.1:13030/`, `http://127.0.0.1:13030/d/online-bookstore-monitoring/online-bookstore-monitoring`, `http://127.0.0.1:13030/alerting/list` (`kubectl port-forward -n monitoring svc/grafana 13030:3000`; NodePort `30300`)

#### Part B: Kubernetes Manifests (`k8s/`)
| Manifest | Resource | Configuration |
|---|---|---|
| [k8s/00-namespace.yaml](file:///c:/Users/virbh/OneDrive/Desktop/ESE/SSED-ESE-Set-A/k8s/00-namespace.yaml) | `Namespace` | `bookstore` |
| [k8s/01-configmap.yaml](file:///c:/Users/virbh/OneDrive/Desktop/ESE/SSED-ESE-Set-A/k8s/01-configmap.yaml) | `ConfigMap` | `bookstore-config` (`PORT=3000`, `DB_HOST=postgres.bookstore.svc.cluster.local`, `DB_PORT=5432`, `POSTGRES_DB=bookstore`) |
| [k8s/02-secret.yaml](file:///c:/Users/virbh/OneDrive/Desktop/ESE/SSED-ESE-Set-A/k8s/02-secret.yaml) | `Secret` | `bookstore-secret` (`Opaque`, `POSTGRES_USER`, `POSTGRES_PASSWORD`) |
| [k8s/03-database-pvc.yaml](file:///c:/Users/virbh/OneDrive/Desktop/ESE/SSED-ESE-Set-A/k8s/03-database-pvc.yaml) | `PersistentVolumeClaim` | `postgres-pvc`, `ReadWriteOnce`, `1Gi` (`standard` StorageClass, `Bound`) |
| [k8s/04-database.yaml](file:///c:/Users/virbh/OneDrive/Desktop/ESE/SSED-ESE-Set-A/k8s/04-database.yaml) | `Deployment` + `Service` (`ClusterIP`) | `postgres:16-alpine` with `Recreate` strategy, `PGDATA=/var/lib/postgresql/data/pgdata`, `pg_isready` probes, Service `postgres:5432` |
| [k8s/05-backend.yaml](file:///c:/Users/virbh/OneDrive/Desktop/ESE/SSED-ESE-Set-A/k8s/05-backend.yaml) | `Deployment` + `Service` (`ClusterIP`) | `tanusingh13/bookstore-backend:1.0.0`, dynamic `DATABASE_URL` via ConfigMap/Secret interpolation, CPU/Mem requests (`100m`/`128Mi`) & limits (`300m`/`256Mi`), `/health` readiness & liveness probes, Prometheus annotations |
| [k8s/06-frontend.yaml](file:///c:/Users/virbh/OneDrive/Desktop/ESE/SSED-ESE-Set-A/k8s/06-frontend.yaml) | `Deployment` + `Service` (`NodePort`) | `tanusingh13/bookstore-frontend:1.0.0`, CPU/Mem requests (`50m`/`64Mi`) & limits (`200m`/`128Mi`), `/` probes, Service `frontend` (`80:30830/TCP`) |
| [k8s/07-ingress.yaml](file:///c:/Users/virbh/OneDrive/Desktop/ESE/SSED-ESE-Set-A/k8s/07-ingress.yaml) | `Ingress` | `bookstore-ingress` (`ingressClassName: nginx`) routing `/` to `frontend:80` |
| [k8s/08-hpa.yaml](file:///c:/Users/virbh/OneDrive/Desktop/ESE/SSED-ESE-Set-A/k8s/08-hpa.yaml) | `HorizontalPodAutoscaler` | `backend-hpa` (`autoscaling/v2`) targeting `Deployment/backend`, min `1`, max `3`, target CPU `70%` |

---

### Q2 — Monitoring, Dashboarding, and Alerting

#### Part A: Prometheus & Instrumentation
- **Backend `/metrics`:** Verified `prom-client` metrics (`http_requests_total{method, route, status_code}` and default Node.js process metrics).
- **Prometheus Config ([prometheus/prometheus.yml](file:///c:/Users/virbh/OneDrive/Desktop/ESE/SSED-ESE-Set-A/prometheus/prometheus.yml)):**
  - `bookstore-backend`: scrapes `backend.bookstore.svc.cluster.local:3000/metrics` (`UP`)
  - `kube-state-metrics`: scrapes `kube-state-metrics.monitoring.svc.cluster.local:8080/metrics` (`UP`)
  - `kubernetes-cadvisor`: scrapes node kubelet `/metrics/cadvisor` via Kubernetes SD (`UP`)
  - `prometheus`: scrapes `localhost:9090/metrics` (`UP`)
- **Monitoring Manifests ([k8s/monitoring/](file:///c:/Users/virbh/OneDrive/Desktop/ESE/SSED-ESE-Set-A/k8s/monitoring)):**
  - `00-monitoring-namespace.yaml` (`monitoring` Namespace)
  - `01-prometheus.yaml` (`ServiceAccount`, `ClusterRole`, `ClusterRoleBinding`, `Deployment`, `NodePort` Service on `30090`)
  - `02-kube-state-metrics.yaml` (`ServiceAccount`, `ClusterRole`, `ClusterRoleBinding`, `Deployment`, `ClusterIP` Service on `8080`)
  - `03-grafana.yaml` (`Deployment`, `NodePort` Service on `30300` mounting provisioned ConfigMaps)

#### Part B: Grafana Dashboard
- **Datasource:** [grafana/provisioning/datasources/prometheus.yaml](file:///c:/Users/virbh/OneDrive/Desktop/ESE/SSED-ESE-Set-A/grafana/provisioning/datasources/prometheus.yaml) (`uid: prometheus`, `http://prometheus.monitoring.svc.cluster.local:9090`).
- **Dashboard Export:** [grafana/dashboards/online-bookstore-monitoring.json](file:///c:/Users/virbh/OneDrive/Desktop/ESE/SSED-ESE-Set-A/grafana/dashboards/online-bookstore-monitoring.json) titled **Online Bookstore Monitoring** with panels:
  1. HTTP Request Rate Over Time (`sum(rate(http_requests_total[5m]))`)
  2. HTTP Requests Grouped by Status Code (`sum by (status_code) (http_requests_total)`)
  3. Backend CPU Usage (`sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container="backend"}[5m]))` and namespace total)
  4. Backend Pod Availability (Ready Pods) (`sum(kube_pod_status_ready{namespace="bookstore", pod=~"backend-.*", condition="true"})`)
  5. HTTP 5xx Error Rate (%) (`((sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100`)

#### Part C: Grafana Alerting Rule
- **Rule File:** [grafana/provisioning/alerting/bookstore-alerts.yaml](file:///c:/Users/virbh/OneDrive/Desktop/ESE/SSED-ESE-Set-A/grafana/provisioning/alerting/bookstore-alerts.yaml)
- **Rule Name:** `High HTTP 5xx Error Rate (>5% for 2m)`
- **Evaluation Interval:** `30s`, pending duration `for: 2m`
- **Minimum-Traffic Protection:** Uses `or vector(0)` on empty 5xx series, `clamp_min(..., 0.001)` to prevent division by zero, and `$B >= 0.01` (`sum(rate(http_requests_total[5m])) >= 0.01`) so idle/no-traffic periods never trigger false positives.
- **Verified Transitions:** Evaluated as `inactive` (`Normal`, `health: ok`) during baseline traffic, then transitioned to `firing` (`Alerting`, `33.09%` 5xx rate at `0.483 req/s`) after sustained mixed traffic from `scripts/simulate-5xx.ps1` (captured in [SCREENSHOTS/07-grafana-alert-firing.png](file:///c:/Users/virbh/OneDrive/Desktop/ESE/SSED-ESE-Set-A/SCREENSHOTS/07-grafana-alert-firing.png) and [SCREENSHOTS/08-grafana-dashboard-with-5xx.png](file:///c:/Users/virbh/OneDrive/Desktop/ESE/SSED-ESE-Set-A/SCREENSHOTS/08-grafana-dashboard-with-5xx.png)).

---

## 3. Automation & Verification Scripts

- [scripts/deploy.ps1](file:///c:/Users/virbh/OneDrive/Desktop/ESE/SSED-ESE-Set-A/scripts/deploy.ps1): Deploys Q1 manifests, creates Q2 ConfigMaps from source files, and deploys Q2 monitoring resources.
- [scripts/verify.ps1](file:///c:/Users/virbh/OneDrive/Desktop/ESE/SSED-ESE-Set-A/scripts/verify.ps1): Verifies pods, services, PVC, `/health`, `/api/books`, `/api/orders`, `/metrics`, Prometheus targets, and Grafana health.
- [scripts/simulate-5xx.ps1](file:///c:/Users/virbh/OneDrive/Desktop/ESE/SSED-ESE-Set-A/scripts/simulate-5xx.ps1): Sends sustained mixed HTTP 200 and HTTP 500 traffic to trigger and verify the 2-minute alert rule.
- [scripts/capture-screenshots.ps1](file:///c:/Users/virbh/OneDrive/Desktop/ESE/SSED-ESE-Set-A/scripts/capture-screenshots.ps1): Captures live browser screenshots into `SCREENSHOTS/`.

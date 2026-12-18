# DevOps Practical Report — SET A (Online Bookstore)

## Section A — Environment

- **Operating System:** Microsoft Windows 11 Home Single Language 64-bit (12 logical CPUs, 16 GB RAM)
- **Shell:** Windows PowerShell 5.1 + Git Bash
- **Docker:** Docker Engine / Desktop `29.8.1`, Buildx `v0.37.1`
- **Node.js / npm:** `v24.19.0` / `11.17.0` (host), `node:20-alpine` (containers)
- **Kubernetes Distribution:** `kind` `v0.33.0` (`kindest/node:v1.37.0`)
- **Kubernetes Client (`kubectl`):** `v1.36.1`
- **Selected Cluster Context:** `kind-bookstore`

---

## Section B — Q1 Docker

- **Dockerfiles Created:**
  - [backend/Dockerfile](file:///c:/Users/shukl/OneDrive/Desktop/DevOps-EndSem/backend/Dockerfile) — `node:20-alpine`, `npm install --omit=dev`, non-root `node` user, `PORT=3000`, `EXPOSE 3000`.
  - [frontend/Dockerfile](file:///c:/Users/shukl/OneDrive/Desktop/DevOps-EndSem/frontend/Dockerfile) — Multi-stage build (`node:20-alpine` builder -> `vite build` -> `nginx:1.27-alpine` serving static assets and reverse-proxying `/api/` and `/metrics` to `http://backend:3000`), `EXPOSE 80`.
- **Docker Ignore Files:** [backend/.dockerignore](file:///c:/Users/shukl/OneDrive/Desktop/DevOps-EndSem/backend/.dockerignore), [frontend/.dockerignore](file:///c:/Users/shukl/OneDrive/Desktop/DevOps-EndSem/frontend/.dockerignore).
- **Image Names & Versions:**
  - `adityashukla139/online-bookstore-backend:1.0.0` (digest `sha256:24b6aa247a0fbeba87b196617132ab529265aff10fd29fd54bba7f2ef5aa4aeb`)
  - `adityashukla139/online-bookstore-frontend:1.0.0` (digest `sha256:2b8305b860eada9180e672721a465795dc2c7c5cb5496b84dbf35a0a0cd2beae`)
- **Registry Links:**
  - https://hub.docker.com/r/adityashukla139/online-bookstore-backend
  - https://hub.docker.com/r/adityashukla139/online-bookstore-frontend
- **Build & Push Commands:**
  ```bash
  docker build -t adityashukla139/online-bookstore-backend:1.0.0 ./backend
  docker build --network=host -t adityashukla139/online-bookstore-frontend:1.0.0 ./frontend
  docker push adityashukla139/online-bookstore-backend:1.0.0
  docker push adityashukla139/online-bookstore-frontend:1.0.0
  ```

---

## Section C — Q1 Kubernetes

- **Namespace:** `bookstore` ([k8s/00-namespace.yaml](file:///c:/Users/shukl/OneDrive/Desktop/DevOps-EndSem/k8s/00-namespace.yaml))
- **ConfigMap:** `bookstore-config` ([k8s/01-configmap.yaml](file:///c:/Users/shukl/OneDrive/Desktop/DevOps-EndSem/k8s/01-configmap.yaml)) — `PORT=3000`, `POSTGRES_DB=bookstore`, `DB_HOST=postgres`, `DB_PORT=5432`
- **Secret:** `bookstore-secret` created imperatively via `kubectl create secret generic bookstore-secret -n bookstore --from-literal=POSTGRES_USER=bookstore --from-literal=POSTGRES_PASSWORD=<generated>` (credentials excluded from Git; template documented in [k8s/02-secret.yaml](file:///c:/Users/shukl/OneDrive/Desktop/DevOps-EndSem/k8s/02-secret.yaml)).
- **PVC:** `postgres-pvc` ([k8s/03-database-pvc.yaml](file:///c:/Users/shukl/OneDrive/Desktop/DevOps-EndSem/k8s/03-database-pvc.yaml)) — `1Gi`, `ReadWriteOnce`, `standard` StorageClass, status `Bound`.
- **Deployments & Services:**
  - `postgres` ([k8s/04-database.yaml](file:///c:/Users/shukl/OneDrive/Desktop/DevOps-EndSem/k8s/04-database.yaml)): `postgres:16-alpine`, `ClusterIP` on port `5432`, `pg_isready` liveness/readiness probes.
  - `backend` ([k8s/05-backend.yaml](file:///c:/Users/shukl/OneDrive/Desktop/DevOps-EndSem/k8s/05-backend.yaml)): `online-bookstore-backend:1.0.0`, `ClusterIP` on port `3000`, CPU `100m`/`500m`, Memory `128Mi`/`256Mi`, HTTP `/health` liveness/readiness probes on port `3000`.
  - `frontend` ([k8s/06-frontend.yaml](file:///c:/Users/shukl/OneDrive/Desktop/DevOps-EndSem/k8s/06-frontend.yaml)): `online-bookstore-frontend:1.0.0`, `NodePort` `80:30080`, CPU `50m`/`250m`, Memory `64Mi`/`128Mi`, HTTP `/` probes on port `80`.
- **Service Networking:** Browser -> `http://127.0.0.1:30080` (Kind NodePort) -> Frontend Pod (Nginx) -> `http://backend:3000` (Backend ClusterIP Service) -> `postgres:5432` (PostgreSQL ClusterIP Service).

---

## Section D — Application Verification

- **Frontend Accessibility:** `GET http://127.0.0.1:30080/` returned HTTP `200` with React SPA root.
- **Backend Health:** `GET http://localhost:3000/health` inside backend pod returned `{"status":"ok"}`.
- **Book Catalogue:** `GET http://127.0.0.1:30080/api/books` returned seeded PostgreSQL rows (`The Kubernetes Book`, `Designing Data-Intensive Applications`).
- **Demo Order:** `POST http://127.0.0.1:30080/api/orders` with `{"bookIds":[1]}` returned `{"message":"Demo order accepted","bookIds":[1],"orderId":"ORD-..."}`.
- **Database Persistence Test:** Inserted book #3 (`Site Reliability Engineering` by `Betsy Beyer`), deleted the `postgres` Pod, waited for Kubernetes to recreate it (`1/1 Running`), and verified `GET /api/books` still returned all 3 books.

---

## Section E — Q2 Prometheus

- **Metrics Endpoint:** `/metrics` (via `prom-client` in [backend/src/server.js](file:///c:/Users/shukl/OneDrive/Desktop/DevOps-EndSem/backend/src/server.js)) exposes `http_requests_total{method, route, status_code}` and Node.js default process metrics.
- **Prometheus Configuration:** [prometheus/prometheus.yml](file:///c:/Users/shukl/OneDrive/Desktop/DevOps-EndSem/prometheus/prometheus.yml) and [monitoring/prometheus-k8s.yaml](file:///c:/Users/shukl/OneDrive/Desktop/DevOps-EndSem/monitoring/prometheus-k8s.yaml) deployed in `monitoring` namespace (`NodePort` `30090`).
- **Scrape Targets (`UP`):**
  - `online-bookstore-backend` (`http://backend.bookstore.svc.cluster.local:3000/metrics`) — `up`
  - `kube-state-metrics` (`http://kube-state-metrics.monitoring.svc.cluster.local:8080/metrics`) — `up`
  - `kubernetes-cadvisor` (Kind node cAdvisor via API proxy) — `up`
- **Required PromQL Queries & Observed Results:**
  1. **HTTP Request Rate:** `sum(rate(http_requests_total[5m]))` -> `0.08984444444444445` req/s
  2. **HTTP Requests by Status Code:** `sum by (status_code) (http_requests_total)` -> `200`: `22`, `201`: `15` (and `500`: `5+` after controlled error test)
  3. **Bookstore Container CPU Usage:** `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))` -> `0.009076966758484973` cores

---

## Section F — Q2 Grafana

- **Grafana URL:** `http://127.0.0.1:30300` (deployed via [monitoring/grafana-k8s.yaml](file:///c:/Users/shukl/OneDrive/Desktop/DevOps-EndSem/monitoring/grafana-k8s.yaml))
- **Data Source:** Provisioned Prometheus (`http://prometheus.monitoring.svc.cluster.local:9090`)
- **Dashboard Name:** `Online Bookstore Monitoring`
- **Dashboard Export:** [monitoring/grafana-dashboard.json](file:///c:/Users/shukl/OneDrive/Desktop/DevOps-EndSem/monitoring/grafana-dashboard.json)
- **Panels:**
  1. HTTP Request Rate (`timeseries`)
  2. HTTP Requests by Status Code (`timeseries`)
  3. Backend CPU Usage (`timeseries`)
  4. Backend Pod Availability / Readiness (`stat` using `kube_pod_status_ready` from `kube-state-metrics`)

---

## Section G — Alerting

- **Alert Name:** `High HTTP 5xx Error Rate`
- **Provisioning Config:** `grafana-alerting` ConfigMap in [monitoring/grafana-k8s.yaml](file:///c:/Users/shukl/OneDrive/Desktop/DevOps-EndSem/monitoring/grafana-k8s.yaml)
- **Expression:**
  ```promql
  ((sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100 * (sum(rate(http_requests_total[5m])) > bool 0.01)
  ```
- **Threshold & Pending Period:** `> 5%` for `2m` (`duration: 120`, evaluation `interval: 30s`).
- **False-Alert Protection:** Multiplies by `(sum(rate(http_requests_total[5m])) > bool 0.01)` and sets `noDataState: OK` / `execErrState: OK` so zero or near-zero traffic never triggers false alerts.

---

## Section H & I — Evidence & Final Status

- **Verification Script:** [verify-set-a.sh](file:///c:/Users/shukl/OneDrive/Desktop/DevOps-EndSem/verify-set-a.sh) — **24 PASS, 0 FAIL, 0 SKIP** ([verify-set-a-output.txt](file:///c:/Users/shukl/OneDrive/Desktop/DevOps-EndSem/screenshots/verify-set-a-output.txt)).
- **Saved Evidence:** `screenshots/bookstore-k8s-resources.txt`, `screenshots/monitoring-k8s-resources.txt`, `screenshots/docker-images.txt`, `screenshots/grafana-alert-status.json`, `screenshots/verify-set-a-output.txt`.
- **Remaining Manual Actions:** Open the submission Pull Request from `https://github.com/adityashukla200/SSED-ESE-Set-A` to `https://github.com/atindeRR/SSED-ESE-Set-A` with student name and university roll number.

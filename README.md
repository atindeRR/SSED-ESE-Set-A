# Online Bookstore on Kubernetes + Monitoring

**Student:** Ayush Pandey · **Roll No:** 202401100300085
**Course:** ESE SSED (AI316B) — Set A
**Upstream task paper:** [`docs/ASSIGNMENT.md`](docs/ASSIGNMENT.md)

---

## 1. Project overview

A three-tier Online Bookstore deployed on Kubernetes with plain YAML manifests and monitored
with Prometheus, Grafana and a Grafana alert rule.

| Tier | Technology | Kubernetes object |
|---|---|---|
| Frontend | React 18 + Vite, built in a multi-stage Node image, served by nginx | `Deployment/frontend`, `Service/frontend` (NodePort `30080`), `Ingress/bookstore` |
| Backend | Node.js 22 + Express, `prom-client` metrics, non-root (`uid 1000`) | `Deployment/backend`, `Service/backend` (ClusterIP, named port `http`) |
| Database | PostgreSQL 16 (alpine), schema + seed created by the backend on startup | `Deployment/postgres`, `Service/postgres` (ClusterIP), `PVC/postgres-data` (1Gi) |

The browser calls `/api/...` on the same origin. Requests are served either by the frontend
nginx container, which proxies `/api/` to `http://backend:3000`, or by the Ingress, which routes
`/api` straight to the `backend` Service and `/` to the `frontend` Service. The backend connects
to PostgreSQL through the Service DNS name `postgres.bookstore.svc.cluster.local` using
credentials injected from a ConfigMap and a Secret — **no credentials are hardcoded in code**.

Monitoring runs in the `monitoring` namespace (`kube-prometheus-stack`, release name
`monitoring`): Prometheus scrapes the backend Service via a ServiceMonitor, Grafana renders the
**Online Bookstore Monitoring** dashboard (4 panels), and a Grafana alert rule
**Bookstore High 5xx Error Rate** fires when the 5xx ratio exceeds 5% for 2 minutes while
traffic is above 0.05 req/s.

---

## 2. Container images and Docker Hub links

| Image | Tag(s) | Purpose |
|---|---|---|
| `ayushpandeyap975/bookstore-frontend` | `v1` | Multi-stage: `node:22-alpine` build → `nginx:1.27-alpine` runtime |
| `ayushpandeyap975/bookstore-backend` | `v1`, `v2` (deployed) | `node:22-alpine`, production dependencies only, runs as `node` (uid 1000) |

- Frontend: <https://hub.docker.com/r/ayushpandeyap975/bookstore-frontend>
- Backend: <https://hub.docker.com/r/ayushpandeyap975/bookstore-backend>

`v1` is the Q1 image. `v2` (Q2.1) adds the labelled `/api/test-error` demo endpoint, an
`http_request_duration_seconds` histogram and a longer DB-init retry window; the Deployment
runs `v2`. The metric `http_requests_total{method,route,status_code}` and the default
`prom-client` process metrics were already present in `v1` and remain in `v2`.

Rebuild and push:

```bash
docker build -t ayushpandeyap975/bookstore-frontend:v1 ./frontend
docker build -t ayushpandeyap975/bookstore-backend:v2 ./backend
docker push ayushpandeyap975/bookstore-frontend:v1
docker push ayushpandeyap975/bookstore-backend:v2
```

---

## 3. Repository structure

```text
.
├── README.md                          # this file
├── TASKS_CHECKLIST.md                 # every requirement ticked with evidence
├── SCREENSHOTS_GUIDE.md               # exact URL/command + what to capture
├── docker-compose.yml                 # optional local run outside Kubernetes
├── .env.example
├── backend/
│   ├── Dockerfile                     # node:22-alpine, npm ci --omit=dev, USER node
│   ├── .dockerignore
│   ├── package.json / package-lock.json
│   └── src/server.js                  # Express API, /health, /metrics, /api/test-error
├── frontend/
│   ├── Dockerfile                     # multi-stage node build → nginx serve
│   ├── .dockerignore
│   ├── nginx.conf                     # SPA fallback + /api, /health, /metrics proxy
│   ├── index.html, vite.config.js
│   ├── package.json / package-lock.json
│   └── src/main.jsx, src/style.css
├── k8s/
│   ├── 00-namespace.yaml              # Namespace bookstore
│   ├── 01-configmap.yaml              # DB_HOST (Service DNS), DB_PORT, DB_NAME, PORT
│   ├── 02-secret.yaml                 # POSTGRES_USER / POSTGRES_PASSWORD (demo values)
│   ├── 03-database-pvc.yaml           # 1Gi RWO PVC
│   ├── 04-database.yaml               # postgres Deployment + ClusterIP Service
│   ├── 05-backend.yaml                # backend Deployment (v2) + ClusterIP Service (port name "http")
│   ├── 06-frontend.yaml               # frontend Deployment + NodePort Service (30080)
│   └── 07-ingress.yaml                # Ingress (ingressClassName: nginx, host bookstore.local)
├── kind/
│   └── kind-config.yaml               # Kind cluster with host ports 30080/30081/30443 mapped
├── monitoring/
│   ├── values.yaml                    # kube-prometheus-stack values (release "monitoring")
│   ├── prometheus-scrape-config.yaml  # ServiceMonitor (label release: monitoring)
│   ├── grafana-dashboard.json         # exported dashboard (4 panels)
│   ├── alert-rule.yaml                # exported alert rule (provisioning YAML)
│   ├── alert-rule.json                # exported alert rule (Grafana API JSON)
│   ├── traffic.ps1 / traffic.sh       # traffic generator (+ optional /api/test-error hits)
├── docs/
│   ├── ASSIGNMENT.md                  # original instructor task paper
│   └── PROMQL.md                      # 3 PromQL queries + explanations + observed values
├── evidence/                          # real command output captured during the exam
└── screenshots/                       # screenshots taken manually (see SCREENSHOTS_GUIDE.md)
```

---

## 4. Prerequisites

| Tool | Used version |
|---|---|
| Docker Desktop | 29.9.3 (≈ 3.9 GB RAM allocated to the VM) |
| kind | v0.33.0 (Minikube ≥ 1.30 also works; see note below) |
| kubectl | v1.36.1 |
| Helm | v3.22.2 |
| GitHub CLI (`gh`) | 2.108.0 (authenticated) |

> The task allows Minikube, Kind or any cluster. The exam machine had `kubectl` configured for a
> **Kind** context and no Minikube binary, so Kind was used. A Minikube user can map the same
> ports with `minikube start --driver=docker --ports=30080:30080,30081:30081,30443:30443`
> and skip `kind/kind-config.yaml`.

---

## 5. Setup and deploy

### 5.1 Create the cluster

```powershell
kind create cluster --config kind/kind-config.yaml --wait 120s
kubectl get nodes -o wide
```

### 5.2 Install ingress-nginx (Ingress controller)

Kind has no built-in Ingress addon, so ingress-nginx is installed as a NodePort controller on
the mapped ports:

```powershell
helm upgrade --install ingress-nginx ingress-nginx `
  --repo https://kubernetes.github.io/ingress-nginx `
  --namespace ingress-nginx --create-namespace `
  --set controller.service.type=NodePort `
  --set controller.service.nodePorts.http=30081 `
  --set controller.service.nodePorts.https=30443 `
  --set controller.watchIngressWithoutClass=true `
  --wait --timeout 5m
```

### 5.3 Deploy the application

```powershell
kubectl apply -f k8s/
kubectl wait --for=condition=available deployment --all -n bookstore --timeout=180s
kubectl get pods,svc,pvc,ingress -n bookstore
```

Expected: `backend`, `frontend`, `postgres` pods `1/1 Running`; `postgres-data` PVC `Bound`;
Services `backend`/`postgres` ClusterIP, `frontend` NodePort `80:30080/TCP`; Ingress `bookstore`
with class `nginx`.

### 5.4 Application URLs

| Entry point | URL | Notes |
|---|---|---|
| Frontend via NodePort (primary) | <http://localhost:30080> | Serves UI, proxies `/api` to backend |
| Backend API via NodePort | <http://localhost:30080/api/books> | Same origin as the UI |
| Frontend via Ingress | <http://localhost:30081> with header `Host: bookstore.local` | Add `127.0.0.1 bookstore.local` to your hosts file to use it from a browser without a port-forward |
| API via Ingress | <http://localhost:30081/api/books> (`Host: bookstore.local`) | Routed directly to `Service/backend` |
| Backend port-forward (alternative) | `kubectl port-forward -n bookstore svc/backend 3000:3000` → <http://localhost:3000> | |

### 5.5 Verification commands

```powershell
# Q1.5
kubectl get pods,svc,pvc,ingress -n bookstore
kubectl get pvc postgres-data -n bookstore -o wide          # STATUS = Bound

# Q1.6 — through the frontend NodePort
curl.exe -s -w "`nHTTP %{http_code}`n" http://localhost:30080/api/books
curl.exe -s -w "`nHTTP %{http_code}`n" -X POST http://localhost:30080/api/orders `
  -H "Content-Type: application/json" -d '{\"bookIds\":[1,2]}'

# Ingress path
curl.exe -s -w "`nHTTP %{http_code}`n" http://localhost:30081/api/books -H "Host: bookstore.local"

# Metrics endpoint
curl.exe -s http://localhost:30080/metrics | Select-String "^http_requests_total"

# Demo error endpoint (returns 500)
curl.exe -s -w "`nHTTP %{http_code}`n" http://localhost:30080/api/test-error
```

Recorded outputs are in `evidence/01`–`03` and `evidence/08`.

---

## 6. Monitoring reproduction steps

### 6.1 Install kube-prometheus-stack (namespace `monitoring`)

```powershell
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm repo update
helm upgrade --install monitoring prometheus-community/kube-prometheus-stack `
  --namespace monitoring --create-namespace `
  -f monitoring/values.yaml --wait --timeout 12m
```

The first run on the exam machine exceeded the timeout only because image pulls were slow
(Grafana's 500 MB image alone took ~8 minutes); re-running the same command completed with
`STATUS: deployed`. The values file trims the stack for the ~3.9 GB VM: Alertmanager disabled
(Grafana Unified Alerting is used), default rule groups skipped, no controller/scheduler/etcd
scrapes, explicit resource requests/limits everywhere. **kube-state-metrics** and the
**kubelet/cAdvisor** scrape (`container_cpu_usage_seconds_total`) are enabled.

### 6.2 Scrape the backend Service

```powershell
kubectl apply -f monitoring/prometheus-scrape-config.yaml
```

`ServiceMonitor/bookstore-backend` lives in `monitoring`, carries `release: monitoring`
(matching the Helm release) and selects `app: backend` in namespace `bookstore`, scraping the
**named port `http`** at `/metrics` every 15 s.

### 6.3 Port-forward Prometheus and Grafana

```powershell
kubectl port-forward -n monitoring svc/monitoring-kube-prometheus-prometheus 9090:9090
kubectl port-forward -n monitoring svc/monitoring-grafana 3000:80
```

| UI | URL | Credentials |
|---|---|---|
| Prometheus | <http://localhost:9090> | none |
| Prometheus targets | <http://localhost:9090/targets> | target `serviceMonitor/monitoring/bookstore-backend/0` = **UP** |
| Grafana | <http://localhost:3000> | user `admin`, password `bookstore-grafana-pass` (demo value in `monitoring/values.yaml`) |
| Grafana dashboard | <http://localhost:3000/d/online-bookstore-monitoring> | |
| Grafana alert rules | <http://localhost:3000/alerting/list> | |

On a fresh install read the password from the chart's Secret instead:

```powershell
kubectl get secret -n monitoring monitoring-grafana -o jsonpath="{.data.admin-password}" | % { [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($_)) }
```

### 6.4 Dashboard

The Grafana datasource **Prometheus** (uid `prometheus`) is provisioned automatically. The
dashboard **Online Bookstore Monitoring** is exported in `monitoring/grafana-dashboard.json`
and can be imported from the UI (Dashboards → Import → upload JSON) or via the API:

```powershell
$h = @{ Authorization = "Basic " + [Convert]::ToBase64String([Text.Encoding]::ASCII.GetBytes("admin:bookstore-grafana-pass")) }
$body = @{ dashboard = (Get-Content monitoring/grafana-dashboard.json -Raw | ConvertFrom-Json); overwrite = $true } | ConvertTo-Json -Depth 100
Invoke-RestMethod -Uri http://localhost:3000/api/dashboards/db -Method Post -Headers $h -ContentType application/json -Body $body
```

| # | Panel title | Type | Query |
|---|---|---|---|
| a | HTTP Request Rate (req/s) | time series | `sum(rate(http_requests_total[5m]))` |
| b | HTTP Requests by Status Code | bar gauge | `sum by (status_code) (http_requests_total)` |
| c | Backend CPU Usage (cores) by Pod | time series | `sum by (pod) (rate(container_cpu_usage_seconds_total{namespace="bookstore", container="backend"}[5m]))` |
| d | Backend Pod Availability (Available Replicas) | stat | `kube_deployment_status_replicas_available{namespace="bookstore", deployment="backend"}` |

The dashboard defines a `datasource` template variable (type `datasource`, query `prometheus`)
so panels keep working if the datasource UID differs. Panel queries and returned series are
recorded in `evidence/09_q2_grafana_dashboard_panels.txt`.

### 6.5 PromQL queries

Run in the Prometheus UI (<http://localhost:9090>) or via
`curl "http://localhost:9090/api/v1/query?query=<urlencoded>"`. Explanations and observed values
are in [`docs/PROMQL.md`](docs/PROMQL.md); raw outputs in `evidence/05`–`07`.

---

## 7. Alert rule — "Bookstore High 5xx Error Rate"

Created through the Grafana provisioning API and exported to
`monitoring/alert-rule.yaml` / `monitoring/alert-rule.json`.

| Setting | Value |
|---|---|
| Folder / rule group | `Bookstore` / `bookstore-alerts` |
| Evaluation interval | `1m` |
| Pending period (`for`) | `2m` |
| Condition (refId C) | `$A > 5 && $B > 0.05` |
| A | `(sum(rate(http_requests_total{status_code=~"5.."}[5m])) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100` |
| B | `sum(rate(http_requests_total[5m]))` |
| No data / execution error | `OK` (Normal — never alerts without data) |

**How false alerts are avoided with no traffic:** the denominator is wrapped in
`clamp_min(..., 0.001)` so a zero-traffic ratio is `0 / 0.001 = 0%` rather than `NaN`; the
expression also requires total request rate `B > 0.05 req/s`, so residual ratios on a handful
of requests cannot trigger the alert. `noDataState: OK` keeps the rule Normal when Prometheus
returns no series at all.

**Re-importing the rule** (fresh cluster):

```powershell
# PUT /api/v1/provisioning/folder/{folderUid}/rule-groups/bookstore-alerts  with interval: 60 (seconds)
# The ready-to-send payload is the body used to create the rule; the exported version is monitoring/alert-rule.json
```

### Alert demo steps (Normal → Pending → Firing → Normal)

1. Ensure the port-forward `kubectl port-forward -n bookstore svc/frontend 30080:80` is **not**
   needed (NodePort 30080 is already mapped by Kind). Confirm the rule is Normal in
   <http://localhost:3000/alerting/list>.
2. Start error-generating traffic — every 4th iteration calls `GET /api/test-error` (HTTP 500)
   between the normal `/api/books` and `/api/orders` calls (≈ 11% 5xx):
   ```powershell
   powershell -File monitoring\traffic.ps1 -BaseUrl http://localhost:30080 -DurationSeconds 480 -ErrorEvery 4
   # bash: ./monitoring/traffic.sh http://localhost:30080 480 4
   ```
3. Watch the rule: within the first 1-minute evaluation the state becomes **Pending**; after the
   2-minute pending period it becomes **Firing**. Observed on 2026-12-18:
   `10:40:43 Normal → 10:41:45 Pending → 10:43:55 Firing`.
4. Stop the error traffic. Error samples slide out of the 5-minute `rate()` window; the next
   evaluation after that (observed at `10:53:40`) returns the rule to **Normal**
   (`A = 0%`).
5. Recorded transitions: `evidence/10_q2_alert_state_transitions.txt` and
   `evidence/11_q2_alert_recovery.txt`.

---

## 8. Evidence index (`evidence/`)

| File | Contains |
|---|---|
| `01_q1_cluster_and_deployment.txt` | `kubectl get nodes`, pods/svc/pvc/ingress, images + restart counts, HTTP 200/201 checks (v2) |
| `02_q1_api_books_and_order.txt` | `curl -i` for `GET /api/books` and `POST /api/orders` through NodePort, on v1 and re-verified on v2 |
| `03_q1_frontend_and_ingress.txt` | Frontend HTML from NodePort + Ingress API/frontend responses |
| `04_q2_prometheus_targets.txt` | Prometheus targets API, bookstore target `health: up` |
| `05_q2_promql_query1.txt` | Query 1 result (≈ 3.23 req/s) |
| `06_q2_promql_query2.txt` | Query 2 result (200/201/500 counts) |
| `07_q2_promql_query3.txt` | Query 3 result (≈ 0.034 cores) |
| `08_q2_metrics_endpoint.txt` | `/metrics` excerpt: process metrics, `http_requests_total`, duration histogram |
| `09_q2_grafana_dashboard_panels.txt` | Dashboard metadata + data returned for all 4 panels through Grafana |
| `10_q2_alert_state_transitions.txt` | Normal → Pending → Firing timestamps |
| `11_q2_alert_recovery.txt` | Recovery to Normal after errors stop, with A/B values |
| `12_q2_monitoring_namespace.txt` | Helm release, monitoring pods/svc, ServiceMonitor |

Screenshots to attach on Moodle are listed in [`SCREENSHOTS_GUIDE.md`](SCREENSHOTS_GUIDE.md).

---

## 9. Notes and limitations

- **Kind instead of Minikube:** the machine had no Minikube binary; Kind is explicitly allowed
  by the task paper. Functionally identical for this deployment.
- **Ingress:** Kind has no ingress addon, so ingress-nginx was installed via Helm. The NodePort
  URL (`http://localhost:30080`) is the primary application URL; the Ingress on port `30081`
  with `Host: bookstore.local` was verified with curl.
- **Secrets:** `k8s/02-secret.yaml` and `monitoring/values.yaml` contain demo-only credentials
  for the exam environment; a production deployment would create them out of band and never
  commit them.
- **Resource footprint:** the host VM has ~3.9 GB RAM; the monitoring stack is trimmed
  accordingly (`monitoring/values.yaml`) and runs alongside the app at ~2.4 GB used.
- **Backend restarts during first boot:** the starter `server.js` exited if PostgreSQL was not
  ready yet and the liveness probe could kill the pod during that wait. Fixed with a DB-init
  retry loop (30 × 2 s) and a `startupProbe` on the backend Deployment.
- **Placeholders removed:** the empty `k8s/08-hpa.yaml` and `prometheus/prometheus.yml` shipped in
  the starter were unused; HPA is not part of the task and Prometheus configuration lives in
  `monitoring/`.

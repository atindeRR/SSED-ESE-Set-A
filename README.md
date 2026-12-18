# Online Bookstore — SSED (AI316B) End Semester Examination (Set A)

| Particular | Details |
|---|---|
| **Student Name** | Mayank Chaudhary |
| **University Roll Number** | `202401100300152` |
| **Program & Branch** | B.Tech — CSE AI - C |
| **Course** | AI316B — Software System Engineering and DevOps (Set A) |
| **Forked Repository** | https://github.com/Mayankchaudhary2004/SSED-ESE-Set-A |
| **Pull Request** | https://github.com/atindeRR/SSED-ESE-Set-A/pull/84 |
| **Original Exam Paper** | Preserved verbatim in [SET_A_EXAM_SPEC.md](./SET_A_EXAM_SPEC.md) |

---

## 1. Project Overview

Full-stack **Online Bookstore** application containerized with Docker, deployed on Kubernetes (`bookstore` namespace), and monitored with Prometheus, `kube-state-metrics`, cAdvisor, and Grafana (`monitoring` namespace):

- **Frontend:** React 18 + Vite 5 static bundle served by Nginx `1.27-alpine` with reverse-proxy routes for `/api/`, `/health`, and `/metrics`.
- **Backend:** Node.js `20-alpine` + Express 4 REST API (`/api/books`, `/api/orders`, `/health`, `/metrics`, `/api/simulate-error`) instrumented with `prom-client`.
- **Database:** PostgreSQL `16-alpine` backed by a dynamically provisioned `1Gi` PersistentVolumeClaim (`postgres-pvc`).
- **Observability:** Prometheus `v2.54.1` (Kubernetes Endpoints SD, cAdvisor, `kube-state-metrics`), Grafana `v11.2.0` dashboard **Online Bookstore Monitoring** (5 panels), and Grafana Unified Alerting rule **Bookstore High HTTP 5xx Error Rate** (`> 5%` for `2m` with minimum-traffic guard).

### Verified Functionality vs. Optional Configuration
| Component | Status | Notes |
|---|---|---|
| **Docker Multi-Stage Builds & Docker Hub Push (`1.0.0`)** | **Verified Active** | Both images built, pushed, and manifest-verified on Docker Hub. |
| **Kubernetes Deployment (`bookstore` ns) & NodePort (`30080`)** | **Verified Active** | Primary verified access path (`http://localhost:30080`); all 5 pods `Running` with `0` restarts. |
| **PostgreSQL PVC Persistence & Demo Order Storage** | **Verified Active** | Verified order `ORD-1797572825749-316` survived PostgreSQL Pod deletion & recreation (`postgres-pvc` `Bound`). |
| **HorizontalPodAutoscaler (`backend-hpa`) + `metrics-server`** | **Verified Active** | `metrics-server v0.7.2` installed with `--kubelet-insecure-tls`; HPA reports live CPU (`11%–18%/70%`). |
| **Prometheus, cAdvisor, `kube-state-metrics`, Grafana & 5xx Alert** | **Verified Active** | 5/5 targets `UP`, 3/3 PromQL queries verified, datasource test `OK`, alert transitioned live `Normal -> Pending -> Firing`. |
| **Ingress (`k8s/07-ingress.yaml`)** | **Optional / Not Active in Local `kind`** | Standard `networking.k8s.io/v1` Ingress manifest included for clusters with an NGINX Ingress controller; local `kind` uses verified **NodePort `30080`**. |

---

## 2. Prerequisites

- **Docker Desktop / Docker Engine** (v24+ with Docker Compose v2)
- **Kubernetes Cluster** (`kind` v0.25+, Minikube, or any standard K8s v1.28+ cluster)
- **`kubectl`** configured to point at your cluster
- **PowerShell 5.1+ / Bash** and `curl` (for verification scripts)

---

## 3. Repository Structure

```text
.
├── backend/                          # Node.js/Express API, prom-client metrics, non-root Dockerfile
├── frontend/                         # React/Vite SPA, Nginx reverse proxy, multi-stage Dockerfile
├── k8s/                              # Q1 Kubernetes manifests (00-namespace .. 08-hpa)
│   └── monitoring/                   # Q2 K8s manifests (kube-state-metrics, Prometheus, Grafana)
├── prometheus/                       # prometheus.yml (K8s) & prometheus.compose.yml (local Compose)
├── grafana/                          # Exported dashboard JSON & Unified Alerting YAML rules
├── screenshots/                      # All genuine live verification screenshots (Q1 & Q2)
├── EXAM_DELIVERABLES/                # Organized Q1/Q2 deliverables, evidence logs, Word report
├── docker-compose.yml                # Local Docker Compose stack (db, backend, frontend, prom, grafana)
├── kind-config.yaml                  # kind cluster config mapping NodePorts 30080, 30090, 30030
├── verify-set-a.ps1                  # 18-check automated technical verification script
├── DEPLOYMENT_GUIDE.md               # Concise operational quickstart & endpoints reference
├── SET_A_EXAM_SPEC.md                # Preserved original Set-A examination paper
└── SSED_ESE_Set_A_Report_Mayank_Chaudhary_202401100300152.docx
```

---

## 4. Docker Images & Registry Links

| Service | Image & Tag | Docker Hub Link | Size (Local) |
|---|---|---|---|
| **Backend API** | `chaudharymayank2544/bookstore-backend:1.0.0` | https://hub.docker.com/r/chaudharymayank2544/bookstore-backend | 219 MB |
| **Frontend UI** | `chaudharymayank2544/bookstore-frontend:1.0.0` | https://hub.docker.com/r/chaudharymayank2544/bookstore-frontend | 73.8 MB |

---

## 5. Build and Run Locally (Docker & Docker Compose)

```powershell
# Build & tag both images
docker build -t chaudharymayank2544/bookstore-backend:1.0.0 ./backend
docker build --build-arg VITE_API_URL="" -t chaudharymayank2544/bookstore-frontend:1.0.0 ./frontend

# Push to Docker Hub (requires docker login)
docker push chaudharymayank2544/bookstore-backend:1.0.0
docker push chaudharymayank2544/bookstore-frontend:1.0.0

# Optional local Docker Compose test
copy .env.example .env
docker compose up -d --build
# Access Frontend: http://localhost:8080 | Prometheus: http://localhost:9090 | Grafana: http://localhost:3000
docker compose down
```

---

## 6. Kubernetes Deployment Instructions (Q1)

```powershell
# 1. Create local kind cluster with NodePort mappings (30080, 30090, 30030)
kind create cluster --config ./kind-config.yaml

# 2. Apply all Q1 manifests (Namespace, ConfigMap, Secret, PVC, Postgres, Backend, Frontend, Ingress, HPA)
kubectl apply -f ./k8s/

# 3. Install metrics-server (for live HPA CPU utilization on kind)
kubectl apply -f https://github.com/kubernetes-sigs/metrics-server/releases/download/v0.7.2/components.yaml
kubectl patch deployment metrics-server -n kube-system --type=json -p='[{"op":"add","path":"/spec/template/spec/containers/0/args/-","value":"--kubelet-insecure-tls"}]'

# 4. Wait for rollouts and inspect resources
kubectl rollout status deployment/postgres -n bookstore --timeout=120s
kubectl rollout status deployment/backend -n bookstore --timeout=120s
kubectl rollout status deployment/frontend -n bookstore --timeout=120s
kubectl get pods,svc,pvc,cm,secret,hpa -n bookstore -o wide
```

---

## 7. Accessing the Frontend

- **Verified Access Path (NodePort 30080):** http://localhost:30080
- **Alternative (`kubectl port-forward`):**
  ```powershell
  kubectl port-forward -n bookstore svc/frontend 8080:80
  ```
- **Optional Ingress (`k8s/07-ingress.yaml`):** Provided for clusters running an NGINX Ingress Controller (`host: bookstore.local`). Not active in the local `kind` cluster; NodePort `30080` is the verified access path.

---

## 8. Verifying Backend, Demo Orders & PostgreSQL Persistence

```powershell
# Health check (confirms live DB query SELECT 1)
Invoke-RestMethod http://localhost:30080/health

# Book catalogue retrieval
Invoke-RestMethod http://localhost:30080/api/books

# Submit a demo order and confirm persistence via GET /api/orders
$ord = Invoke-RestMethod -Uri http://localhost:30080/api/orders -Method Post -ContentType "application/json" -Body '{"bookIds":[1,3]}'
(Invoke-RestMethod http://localhost:30080/api/orders) | Where-Object { $_.order_code -eq $ord.orderId }

# Direct PostgreSQL verification across Pod restart (PVC persistence test — do NOT delete PVC)
$pgPod = kubectl get pods -n bookstore -l app=postgres -o jsonpath='{.items[0].metadata.name}'
kubectl exec -n bookstore $pgPod -- psql -U bookstore -d bookstore -c "SELECT id, order_code, book_ids, created_at FROM orders ORDER BY id DESC LIMIT 5;"
kubectl delete pod $pgPod -n bookstore
kubectl rollout status deployment/postgres -n bookstore --timeout=120s
$newPgPod = kubectl get pods -n bookstore -l app=postgres -o jsonpath='{.items[0].metadata.name}'
kubectl exec -n bookstore $newPgPod -- psql -U bookstore -d bookstore -c "SELECT id, order_code, book_ids, created_at FROM orders ORDER BY id DESC LIMIT 5;"
```

---

## 9. Accessing Backend `/metrics`

- **Proxied URL:** http://localhost:30080/metrics
- **Cluster-internal Service URL:** `http://backend.bookstore.svc.cluster.local:3000/metrics`
- Exports `http_requests_total{method,route,status_code}`, `http_request_duration_seconds`, and Node.js process metrics (`process_cpu_seconds_total`, `process_resident_memory_bytes`, event loop lag).

---

## 10. Prometheus Configuration & Access (Q2 Part A)

```powershell
# Deploy kube-state-metrics, Prometheus, and Grafana in namespace 'monitoring'
kubectl apply -f ./k8s/monitoring/
kubectl get pods,svc -n monitoring -o wide
```

- **Prometheus UI:** http://localhost:30090
- **Targets Page:** http://localhost:30090/targets (verifies `bookstore-backend` 2/2, `kubernetes-cadvisor` 1/1, `kube-state-metrics` 1/1, `prometheus` 1/1 all `UP`)
- **Configuration File:** [prometheus/prometheus.yml](./prometheus/prometheus.yml) (uses Kubernetes `endpoints` SD for `backend` in namespace `bookstore` to avoid counter-reset oscillation across replicas).

---

## 11. Grafana Dashboard Setup & Export (Q2 Part B)

- **Grafana UI:** http://localhost:30030 (`admin` / `admin`)
- **Prometheus Datasource:** Auto-provisioned (`http://prometheus.monitoring.svc.cluster.local:9090`, UID `prometheus`, verified via **Save & test** -> `"Successfully queried the Prometheus API."`).
- **Dashboard Name:** **Online Bookstore Monitoring**
- **JSON Export:** [grafana/online-bookstore-dashboard.json](./grafana/online-bookstore-dashboard.json) (auto-provisioned via `k8s/monitoring/03a-grafana-dashboard-cm.yaml`, or import manually in Grafana via **Dashboards -> New -> Import**).
- **Panels Included:**
  1. HTTP Request Rate Over Time (`timeseries`)
  2. HTTP Requests Grouped by Status Code (`bargauge`)
  3. Backend CPU Usage (`timeseries`)
  4. Backend Pod Availability and Readiness (`stat` via `kube-state-metrics`)
  5. HTTP 5xx Error Rate (%) — Alert Threshold 5% (`timeseries`, bonus SLO panel)

---

## 12. Required PromQL Queries

1. **HTTP Request Rate (req/s):**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
2. **HTTP Requests Grouped by Status Code:**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
3. **Container CPU Usage in the `bookstore` Namespace:**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```

---

## 13. Alert Configuration & Live Verification (Q2 Part C)

- **Alert Rule Export:** [grafana/alert-rules.yaml](./grafana/alert-rules.yaml)
- **Rule Name:** `Bookstore High HTTP 5xx Error Rate` (Folder: `Bookstore Alerts`, Group: `bookstore-slo-alerts`)
- **Condition:** HTTP 5xx error rate `> 5%` sustained for `2m` (`for: 2m`, evaluation interval `30s`)
- **Minimum-Traffic Guard:** `and (sum(rate(http_requests_total[5m])) > 0.01)` with `noDataState: OK` prevents false positives at zero/low traffic.
- **Controlled Firing Demonstration:**
  ```powershell
  # Generate controlled HTTP 500 responses for ~2.5 minutes via /api/simulate-error
  for ($i=1; $i -le 12; $i++) {
    for ($j=1; $j -le 10; $j++) { try { Invoke-WebRequest http://localhost:30080/api/simulate-error -UseBasicParsing | Out-Null } catch {} }
    Start-Sleep -Seconds 15
  }
  ```
  Observed live transition: `Normal (0%) -> Pending (9.90%) -> Firing (33.51% after 2 consecutive minutes)`.

---

## 14. Screenshots, Evidence & Automated Verification

Run the 18-check automated technical verification script:
```powershell
powershell -ExecutionPolicy Bypass -File ./verify-set-a.ps1
```
- **Technical Automated Scorecard:** `18 / 18 PASSED`
- **GitHub Submission:** `1 / 1` (Fork + PR #84)
- **Screenshots Directory:** [screenshots/](./screenshots)
  - `01-bookstore-frontend.png`, `01b-bookstore-demo-order.png`, `pods-stable.png`, `postgres-persistence-before.png`, `postgres-persistence-after.png`, `dockerhub-frontend.png`, `dockerhub-backend.png`
  - `metrics-endpoint.png`, `02-prometheus-targets.png`, `03-prometheus-promql-queries.png`, `grafana-prometheus-datasource.png`, `04-grafana-dashboard.png`, `grafana-alert-rule.png`, `grafana-alert-firing.png`
- **Word Report:** [SSED_ESE_Set_A_Report_Mayank_Chaudhary_202401100300152.docx](./SSED_ESE_Set_A_Report_Mayank_Chaudhary_202401100300152.docx)

---

## 15. Troubleshooting

- **Backend pods restarting during initial cold start:** Solved by the `wait-for-postgres` `initContainer` in `k8s/05-backend.yaml` (waits for TCP `postgres.bookstore.svc.cluster.local:5432`) and `pool.on('error', ...)` in `backend/src/server.js` (prevents Node.js crashes if PostgreSQL restarts idle connections).
- **HPA shows `cpu: <unknown>/70%`:** Install `metrics-server` and patch with `--kubelet-insecure-tls` (Section 6 step 3), then wait ~20 seconds for the first metrics scrape.
- **Frontend fails to reach backend API in Kubernetes:** Ensure the frontend image is built with `--build-arg VITE_API_URL=""` so requests use relative `/api/*` paths proxied by Nginx to `http://backend:3000/api/`.
- **PostgreSQL `initdb` permission/directory error on PVC:** `PGDATA=/var/lib/postgresql/data/pgdata` subdirectory is configured in `k8s/04-database.yaml` alongside `strategy: Recreate` for `ReadWriteOnce` volumes.

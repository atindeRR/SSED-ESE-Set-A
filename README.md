# Online Bookstore on Kubernetes, with Monitoring — SSED (AI316B) ESE Set A

| | |
|---|---|
| Student | Yuvraj Singh Taniya |
| Roll / Reg. No. | 202401100300292 |
| Question paper | [QUESTION.md](QUESTION.md) |

Stack: React + Vite (nginx) → Node.js/Express API → PostgreSQL 16, on Minikube.
Monitoring: kube-prometheus-stack (Prometheus, Grafana, kube-state-metrics, cAdvisor).

```
Browser ──> Ingress bookstore.local / NodePort :30080
              │
              ▼
        frontend Service ──> frontend Pods (nginx: React files + /api proxy)
                                   │  http://backend:3000
                                   ▼
                       backend Service (ClusterIP) ──> backend Pods (Express, /health, /metrics)
                                   │  postgres.bookstore.svc.cluster.local:5432
                                   ▼
                       postgres Service (ClusterIP) ──> postgres Pod ──> PVC postgres-pvc (1Gi)

Prometheus ──scrapes──> backend /metrics (job "bookstore-backend"), cAdvisor, kube-state-metrics
Grafana ──queries──> Prometheus  → dashboard "Online Bookstore Monitoring" + 5xx alert rule
```

## What changed from the starter project

| File | Change |
|---|---|
| `backend/Dockerfile` | `node:20-alpine`, dependency layer cached, `npm ci --omit=dev`, runs as non-root `node` user |
| `frontend/Dockerfile` | Multi-stage: Node builds the Vite app, `nginx:1.27-alpine` serves only `dist/` |
| `frontend/src/main.jsx` | API base uses `??` instead of `\|\|`. With `VITE_API_URL=""` the browser calls `/api/...` on the same host and nginx forwards it. The old code always fell back to `http://localhost:3000`, which fails inside Kubernetes. |
| `frontend/nginx.conf` | Added `/nginx-health` for probes, proxy headers |
| `backend/src/server.js` | Added `GET /api/simulate-error` (returns 500) to demonstrate the 5xx alert |
| `*/package-lock.json`, `.dockerignore` | Added so `npm ci` gives repeatable builds and the build context stays small |
| `docker-compose.yml` | Local test before Kubernetes |
| `k8s/*.yaml` | All Kubernetes manifests |
| `prometheus/prometheus.yml` | Scrape config for the backend |
| `monitoring/` | Helm values, Grafana dashboard JSON, Grafana alert rule, load-test script |

---

## 0. Check the tools (Ubuntu / Linux)

```bash
for t in git docker kubectl minikube helm curl; do
  printf "%-9s" $t; command -v $t >/dev/null && echo OK || echo MISSING; done
docker ps >/dev/null && echo "docker works without sudo" || echo "docker needs fixing"
```

Install whatever is missing:

```bash
# Docker
sudo apt-get update && sudo apt-get install -y docker.io git curl
sudo usermod -aG docker $USER && newgrp docker

# kubectl
curl -LO "https://dl.k8s.io/release/$(curl -Ls https://dl.k8s.io/release/stable.txt)/bin/linux/amd64/kubectl"
sudo install kubectl /usr/local/bin/kubectl

# minikube
curl -LO https://storage.googleapis.com/minikube/releases/latest/minikube-linux-amd64
sudo install minikube-linux-amd64 /usr/local/bin/minikube

# helm
curl -fsSL https://raw.githubusercontent.com/helm/helm/main/scripts/get-helm-3 | bash
```

## 1. Fork and clone

1. On GitHub, open `https://github.com/atindeRR/SSED-ESE-Set-A` and click **Fork**.
2. Clone your fork:

```bash
git clone https://github.com/<your-github-username>/SSED-ESE-Set-A.git
cd SSED-ESE-Set-A
```

## 2. Start the cluster

```bash
minikube start --cpus=4 --memory=6g
minikube addons enable ingress
minikube addons enable metrics-server     # for the optional HPA (k8s/08-hpa.yaml)
kubectl get nodes                          # STATUS = Ready
```

---

# Q1 — Containerization and Kubernetes Deployment

## Part A — Build, tag and push images

```bash
export DH=<your-dockerhub-username>
docker login

docker build -t $DH/bookstore-backend:1.0.0  ./backend
docker build -t $DH/bookstore-frontend:1.0.0 ./frontend
docker images | grep bookstore

docker push $DH/bookstore-backend:1.0.0
docker push $DH/bookstore-frontend:1.0.0
```

Registry links (fill in):
- `https://hub.docker.com/r/<your-dockerhub-username>/bookstore-backend`
- `https://hub.docker.com/r/<your-dockerhub-username>/bookstore-frontend`

Optional local test before Kubernetes: `cp .env.example .env && docker compose up --build`, then open http://localhost:8081 (this repo maps the frontend to 8081 and the backend to 3100, because 8080 and 3000 were already in use).

**How the database connection string reaches the backend:** the app reads only `DATABASE_URL`. In Kubernetes, `k8s/05-backend.yaml` builds it from the ConfigMap (`DB_HOST`, `DB_PORT`, `DB_NAME`) and the Secret (`DB_USER`, `DB_PASSWORD`) using `$(VAR)` substitution:

```
postgresql://$(DB_USER):$(DB_PASSWORD)@$(DB_HOST):$(DB_PORT)/$(DB_NAME)
→ postgresql://bookstore:****@postgres.bookstore.svc.cluster.local:5432/bookstore
```

## Part B — Deploy to Kubernetes

Put your Docker Hub username into the manifests, then apply them in order:

```bash
sed -i "s/YOUR_DOCKERHUB_USERNAME/$DH/" k8s/05-backend.yaml k8s/06-frontend.yaml
kubectl apply -f k8s/
kubectl get pods -n bookstore -w          # wait until all are Running and 1/1 Ready, then Ctrl+C
```

| Requirement | Where |
|---|---|
| 1. Namespace `bookstore` | `00-namespace.yaml` |
| 2. Deployments: frontend, backend, PostgreSQL | `06-frontend.yaml`, `05-backend.yaml`, `04-database.yaml` |
| 3. ClusterIP Services: backend, PostgreSQL | `05-backend.yaml` (`backend`), `04-database.yaml` (`postgres`) |
| 4. Frontend exposed | Ingress `bookstore.local` (`07-ingress.yaml`) and NodePort 30080 (`06-frontend.yaml`) |
| 5. ConfigMap: DB host, DB name, port | `01-configmap.yaml` |
| 6. Secret: Postgres user and password | `02-secret.yaml` |
| 7. PVC for Postgres | `03-database-pvc.yaml`, mounted in `04-database.yaml` |
| 8. CPU/memory requests and limits | frontend, backend (and postgres) containers |
| 9. Liveness and readiness probes on `/health` | `05-backend.yaml` |
| 10. Service DNS backend → DB | `DB_HOST=postgres.bookstore.svc.cluster.local` |
| 11. Catalogue + demo order work | Verification below |
| Extra | initContainer waits for Postgres; `Recreate` strategy for the DB; HPA in `08-hpa.yaml` |

### Verification

```bash
kubectl get pods -n bookstore
kubectl get svc  -n bookstore
kubectl get pvc  -n bookstore             # postgres-pvc  STATUS = Bound
kubectl get ingress -n bookstore
kubectl describe deploy backend -n bookstore | grep -A3 -E "Liveness|Readiness|Limits"
```

**Application URL** (any one):

```bash
# Ingress
echo "$(minikube ip) bookstore.local" | sudo tee -a /etc/hosts
# open http://bookstore.local

# NodePort
minikube service frontend -n bookstore --url     # e.g. http://192.168.49.2:30080

# Port-forward
kubectl port-forward -n bookstore svc/frontend 8080:80   # http://localhost:8080
```

**Test evidence** (use your URL):

```bash
curl -s http://bookstore.local/api/books
curl -s -X POST -H 'Content-Type: application/json' -d '{"bookIds":[1]}' \
     http://bookstore.local/api/orders -w '\nHTTP %{http_code}\n'
# → {"message":"Demo order accepted",...}  HTTP 201
```

In the browser: the two books load, and **Place demo order** shows "Demo order accepted".

**Persistence check:** add a book, delete the Postgres Pod, and check the book is still there.

```bash
curl -s -X POST -H 'Content-Type: application/json' -d '{"title":"Kubernetes Up & Running","author":"Burns","price":39}' http://bookstore.local/api/books
kubectl delete pod -n bookstore -l app=postgres
kubectl get pods -n bookstore -w          # new postgres Pod Ready
curl -s http://bookstore.local/api/books  # the new book is still listed
```

---

# Q2 — Monitoring, Dashboard and Alerting

## Part A — Metrics and Prometheus

The backend already uses `prom-client`:
- `collectDefaultMetrics()` → process metrics (`process_cpu_seconds_total`, `process_resident_memory_bytes`, `nodejs_*`)
- `http_requests_total{method, route, status_code}` → request counter

```bash
kubectl port-forward -n bookstore svc/backend 3000:3000 &
curl -s localhost:3000/metrics | grep -E "^http_requests_total|^process_cpu"
```

Install Prometheus + Grafana with the backend scrape job (`monitoring/kube-prometheus-values.yaml` contains the same `bookstore-backend` job as `prometheus/prometheus.yml`):

```bash
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm repo update
helm install monitoring prometheus-community/kube-prometheus-stack \
  -n monitoring --create-namespace -f monitoring/kube-prometheus-values.yaml
kubectl get pods -n monitoring -w          # wait until all Running
```

The `bookstore-backend` job uses Kubernetes service discovery (`role: endpoints`, namespace `bookstore`) and keeps only the `backend` Service's `http` port. Each backend Pod becomes its own target.

Open Prometheus and check the target:

```bash
kubectl port-forward -n monitoring svc/monitoring-kube-prometheus-prometheus 9090:9090
# http://localhost:9090/targets  → bookstore-backend (2/2 up)
```

Generate some traffic first, so the graphs have data:

```bash
kubectl port-forward -n bookstore svc/frontend 8080:80 &
./monitoring/load-test.sh http://localhost:8080 normal 300
```

### The three PromQL queries

The job filter `{job="bookstore-backend"}` can be added to queries 1 and 2. The label names match the instrumentation, so the queries run unchanged.

**Query 1 — request rate**
```promql
sum(rate(http_requests_total[5m]))
```
`http_requests_total` is a counter that only goes up. `rate(...[5m])` turns it into requests per second, averaged over the last 5 minutes, for each series (each pod/route/status). `sum(...)` adds them into one number: total requests per second hitting the backend. With the load script running, expect a value around 5–10 req/s.

**Query 2 — requests by status code**
```promql
sum by (status_code) (http_requests_total)
```
No `rate`, so this is the total count since the Pods started, grouped into one line per status code: `200` (books, health checks), `201` (orders), `404`, `500`. It shows the mix of successes and errors. The values reset to zero when Pods restart, because counters live in process memory.

**Query 3 — CPU of bookstore containers**
```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```
This metric comes from cAdvisor in the kubelet, not from the app. It counts CPU seconds used. `rate` gives CPU seconds per second, which equals cores in use. `container!=""` removes the Pod-level total series, and `container!="POD"` removes the pause container, so nothing is counted twice. Example: `0.05` = 5% of one core across all bookstore containers.

## Part B — Grafana dashboard

The Helm chart adds Prometheus as Grafana's default data source (uid `prometheus`). Load the dashboard through the Grafana sidecar:

```bash
kubectl create configmap bookstore-dashboard -n monitoring \
  --from-file=online-bookstore.json=monitoring/grafana-dashboard.json
kubectl label configmap bookstore-dashboard -n monitoring grafana_dashboard=1

kubectl port-forward -n monitoring svc/monitoring-grafana 3001:80
# http://localhost:3001   user: admin   password: admin123
# Dashboards → "Online Bookstore Monitoring"
```

(Or import by hand: Dashboards → New → Import → upload `monitoring/grafana-dashboard.json`.)

| Panel | Visualization | Query |
|---|---|---|
| HTTP Request Rate (req/s) | Time series | `sum(rate(http_requests_total{job="bookstore-backend"}[5m]))` |
| HTTP Requests by Status Code (total) | Bar gauge (4xx orange, 5xx red) | `sum by (status_code) (http_requests_total{job="bookstore-backend"})` |
| Backend CPU Usage (cores) | Time series, one line per Pod and a total for the namespace | `sum by (pod) (rate(container_cpu_usage_seconds_total{namespace="bookstore", pod=~"backend-.*", container="backend"}[5m]))` |
| Backend Pods Available / Desired | Stat (green/red) | `kube_deployment_status_replicas_available{namespace="bookstore", deployment="backend"}`, `kube_deployment_spec_replicas{...}`, `sum(kube_pod_status_ready{namespace="bookstore", pod=~"backend-.*", condition="true"})` |

Export for submission: dashboard → Share → Export → Save to file. Commit it as `monitoring/grafana-dashboard.json`.

## Part C — Alert rule

Rule file: `monitoring/grafana-alert-rule.yaml`. Load it:

```bash
kubectl create configmap bookstore-alert -n monitoring \
  --from-file=bookstore-alert.yaml=monitoring/grafana-alert-rule.yaml
kubectl label configmap bookstore-alert -n monitoring grafana_alert=1
# Grafana → Alerting → Alert rules → folder "Online Bookstore"
```

| Setting | Value |
|---|---|
| Name | Bookstore Backend HTTP 5xx Error Rate > 5% |
| Evaluation group / interval | `bookstore-alerts`, every 30s |
| Pending period (`for`) | 2m — the condition must hold for 2 consecutive minutes |
| Condition | error % > 5 |
| No data | OK |
| Labels | severity=critical, app=bookstore |

Query A:
```promql
(
  sum(rate(http_requests_total{job="bookstore-backend", status_code=~"5.."}[5m]))
  /
  clamp_min(sum(rate(http_requests_total{job="bookstore-backend"}[5m])), 0.001)
) * 100
and on()
(sum(rate(http_requests_total{job="bookstore-backend"}[5m])) > 0.1)
```
Then B = Reduce(A, last) and C = Threshold(B > 5).

**How false alerts are avoided:**
- `clamp_min(..., 0.001)` stops a divide-by-zero when there is no traffic.
- `and on() (total rate > 0.1)` is the minimum-traffic condition. When fewer than 0.1 req/s arrive, the query returns no data. One failed request in an idle minute cannot fire the alert.
- `noDataState: OK` treats "no data" (idle app) as healthy.
- `for: 2m` means a short spike will not fire. The error rate must stay above 5% for 2 minutes.

**Controlled test:**
```bash
./monitoring/load-test.sh http://localhost:8080 errors 240   # about 50% of requests return 500
```
Watch Grafana → Alerting → Alert rules. The state goes **Normal → Pending** (after about 30–60 s) **→ Firing** (after 2 more minutes). Take screenshots of each state. Then run `normal` mode, and the rule goes back to Normal after the 5-minute window clears.

## Part D — Evidence checklist (screenshots in `screenshots/`)

- [ ] `docker images` and both repos on Docker Hub
- [ ] `kubectl get pods,svc,pvc,ingress -n bookstore`
- [ ] Bookstore page in the browser, and the "Demo order accepted" pop-up
- [ ] `curl` output for `/api/books` and `/api/orders`
- [ ] `/metrics` output
- [ ] Prometheus Targets page: `bookstore-backend` UP
- [ ] Queries 1, 2 and 3 in Prometheus (Graph / Table)
- [ ] Grafana dashboard with all 4 panels showing data
- [ ] Alert rule details, plus the Pending and Firing states

---

## Pull request description (template)

```
Name: Yuvraj Singh Taniya
Roll No: 202401100300292
Cluster: Minikube <version>, driver docker
Images: <dh>/bookstore-backend:1.0.0, <dh>/bookstore-frontend:1.0.0
App URL: http://bookstore.local  (NodePort: http://<minikube-ip>:30080)
Prometheus: kubectl port-forward -n monitoring svc/monitoring-kube-prometheus-prometheus 9090:9090
Grafana: kubectl port-forward -n monitoring svc/monitoring-grafana 3001:80

Completed:
- Q1: Dockerfiles (multi-stage frontend, non-root backend), images pushed, namespace, 3 Deployments,
  ClusterIP Services, Ingress + NodePort, ConfigMap, Secret, PVC (Bound), requests/limits,
  /health probes, Service DNS for the DB, catalogue + demo order verified
- Q2: /metrics instrumentation, Prometheus scrape job (target UP), 3 PromQL queries explained,
  Grafana dashboard (4 panels) exported, 5xx alert rule with minimum-traffic guard, demonstrated
```

## Troubleshooting

| Problem | Fix |
|---|---|
| `ImagePullBackOff` | Check the image name in the manifests matches what you pushed, and that the Docker Hub repo is public |
| Backend stuck in `Init:0/1` | Postgres not Ready yet: `kubectl logs -n bookstore deploy/postgres` |
| Page says "Could not load books" | Rebuild the frontend from this repo (the `??` fix) and check `kubectl get svc backend -n bookstore` exists |
| PVC `Pending` | `minikube addons enable default-storageclass storage-provisioner` |
| `bookstore.local` does not open | Check `/etc/hosts` has `$(minikube ip) bookstore.local` and `kubectl get pods -n ingress-nginx` is Running |
| Target missing in Prometheus | `helm get values monitoring -n monitoring` shows `additionalScrapeConfigs`; `kubectl get endpoints backend -n bookstore` lists Pod IPs |
| CPU panel empty | Wait 1–2 minutes; `rate(...[5m])` needs at least two samples |

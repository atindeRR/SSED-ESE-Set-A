# Online Bookstore — Kubernetes Deployment & Monitoring (SET A solution)

Complete solution for the SET A / ESE (AI316B) paper: **Deployment and Monitoring of an Online Bookstore**.

- Q1: containerization (multi-stage frontend Dockerfile, optimized backend Dockerfile), image build/push, and a full Kubernetes deployment in namespace `bookstore` (Deployments, ClusterIP Services, ConfigMap, Secret, PVC, Ingress, resource requests/limits, `/health` liveness/readiness probes).
- Q2: backend metrics (already exposed at `/metrics` via `prom-client` with `http_requests_total{method,route,status_code}`), Prometheus scrape config, three PromQL queries, a Grafana dashboard JSON with 4 panels, and a 5xx alert rule JSON.

> The original question paper is unchanged (`README.md` in the original repo). This file is the solution/ops guide.

---

## 1. Prerequisites

- Docker + Docker Desktop (running) **or** Podman
- `kubectl` (client v1.29+ works; manifests use standard APIs)
- A local cluster: **minikube** or **kind**
- For Ingress: minikube addon `ingress` (or an ingress controller in kind)
- Docker Hub account (for pushing images) — or use `imagePullPolicy: IfNotPresent` with images loaded locally (`minikube image load` / `kind load docker-image`)

Check:

```bash
docker version
kubectl version --client
minikube version      # or: kind version
```

---

## 2. Build and push images (Q1 Part A)

Replace `DOCKERHUB_USER` with your Docker Hub username.

```bash
cd SSED-ESE-Set-A

# Backend
cd backend
docker build -t $DOCKERHUB_USER/bookstore-backend:v1 .
docker push $DOCKERHUB_USER/bookstore-backend:v1
cd ..

# Frontend (multi-stage: node build -> nginx)
cd frontend
docker build -t $DOCKERHUB_USER/bookstore-frontend:v1 .
docker push $DOCKERHUB_USER/bookstore-frontend:v1
cd ..
```

The backend takes its DB connection from env vars (`DATABASE_URL`), and the frontend build accepts `VITE_API_URL` (default `/api`, proxied by nginx).

**If you don't want to use Docker Hub yet** (single machine / minikube), build and load locally, then in the manifests replace the image names with `bookstore-backend:v1` / `bookstore-frontend:v1` and set `imagePullPolicy: IfNotPresent` (already the default pattern):

```bash
minikube image load bookstore-backend:v1
minikube image load bookstore-frontend:v1
# or
kind load docker-image bookstore-backend:v1
kind load docker-image bookstore-frontend:v1
```

---

## 3. Deploy to Kubernetes (Q1 Part B)

```bash
# Start a cluster (example with minikube)
minikube start --driver=docker
minikube addons enable ingress     # required for the Ingress manifest

cd k8s

# Apply in order (namespace first)
kubectl apply -f 00-namespace.yaml
kubectl apply -f 01-configmap.yaml
kubectl apply -f 02-secret.yaml
kubectl apply -f 03-database-pvc.yaml
kubectl apply -f 04-database.yaml
kubectl apply -f 05-backend.yaml
kubectl apply -f 06-frontend.yaml
kubectl apply -f 07-ingress.yaml
# optional autoscaling (needs metrics-server)
kubectl apply -f 08-hpa.yaml
```

Or all at once (order doesn't matter for applies since K8s resolves dependencies, but namespace must exist):

```bash
kubectl apply -f k8s/
```

### What each file does

| File | Resource(s) | Purpose |
|---|---|---|
| `00-namespace.yaml` | Namespace `bookstore` | Isolated environment |
| `01-configmap.yaml` | ConfigMap `bookstore-config` | Non-sensitive config: DB host/name/port, app port |
| `02-secret.yaml` | Secret `bookstore-secret` | Postgres user/password |
| `03-database-pvc.yaml` | PVC `postgres-pvc` | Persistent DB data (1Gi) |
| `04-database.yaml` | Deployment `postgres` + Service `postgres` (ClusterIP) | Postgres with PVC, probes, resources |
| `05-backend.yaml` | Deployment `backend` + Service `backend` (ClusterIP) | API with `/health` probes, resources, `DATABASE_URL` built from ConfigMap+Secret |
| `06-frontend.yaml` | Deployment `frontend` + Service `frontend` (ClusterIP) | nginx serving the React build and proxying `/api` |
| `07-ingress.yaml` | Ingress `bookstore-ingress` | Routes `/`, `/api`, `/metrics` to frontend/backend |
| `08-hpa.yaml` | HPA `backend-hpa` | Scales backend 2–6 on CPU 60% (optional) |

Notes:
- Backend↔DB uses Kubernetes Service DNS: `postgres.bookstore.svc.cluster.local` via `DB_HOST=postgres` (same namespace, so short name works).
- `DATABASE_URL` is composed from the Secret (`DB_USER`, `DB_PASSWORD`) and ConfigMap (`DB_HOST`, `DB_PORT`, `DB_NAME`).
- For a simpler Secret, you can instead set `DATABASE_URL` directly from a Secret key.

---

## 4. Access the application

### Option A — Ingress (if ingress class nginx is installed)

```bash
# minikube: point your hosts file or use minikube IP
minikube ip
# add to /etc/hosts (Windows: C:\Windows\System32\drivers\etc\hosts, run as Administrator):
# <minikube-ip> bookstore.local
```

Then open `http://bookstore.local/`.

### Option B — port-forward (always works)

```bash
kubectl get pods -n bookstore
kubectl port-forward -n bookstore svc/frontend 8080:80
```

Open `http://localhost:8080/`. (The frontend nginx proxies `/api` to the backend service, so no CORS config is needed.)

### Option C — NodePort (change frontend Service type)

If you prefer NodePort, patch the frontend service:

```bash
kubectl expose deployment/frontend -n bookstore --type=NodePort --name=frontend-nodeport --port=80
kubectl get svc -n bookstore frontend-nodeport
# minikube: minikube service frontend-nodeport -n bookstore
```

---

## 5. Verify Q1

```bash
kubectl get pods -n bookstore -o wide
kubectl get svc -n bookstore
kubectl get pvc -n bookstore          # postgres-pvc should be Bound
kubectl get ingress -n bookstore
kubectl get hpa -n bookstore          # if applied
```

Functional test — catalogue and a demo order:

```bash
# List books (through the frontend proxy, or directly via backend)
curl http://localhost:8081/api/books

# Place a demo order
curl -X POST http://localhost:8081/api/orders \
  -H 'Content-Type: application/json' \
  -d '{"bookIds":[1]}'
```

Expected: the book list returns the seeded books (`The Kubernetes Book`, `Designing Data-Intensive Applications`), and the order returns `201` with a message like `Demo order accepted`.

Backend health/metrics:

```bash
kubectl port-forward -n bookstore svc/backend 3000:3000
curl -s http://localhost:3000/health
curl -s http://localhost:3000/metrics | head -40
```

You should see `http_requests_total{...}` and process metrics (via `client.collectDefaultMetrics()`).

---

## 6. Monitoring with Prometheus (Q2 Part A)

The repo ships `prometheus/prometheus.yml`. It scrapes pods labeled `app=backend` in namespace `bookstore` on port 3000. If you run Prometheus as a Deployment/Helm chart, mount this file as `/etc/prometheus/prometheus.yml` (or add it as a ConfigMap and reference it).

Quick local run (outside cluster, for a quick check):

```bash
docker compose up -d --build
# frontend: http://localhost:8081  (backend API also on http://localhost:3001)
# Note: port 3000 may already be used by another project; compose maps to 3001/8081.
```

Open `http://localhost:9090/targets` → the `bookstore-backend` target should be **UP** (from inside the cluster it must reach the backend Service/pod; if running Prometheus in-cluster, use the in-cluster service DNS `backend.bookstore.svc:3000` or the pod annotation approach already configured).

### The three PromQL queries (from the paper)

**Query 1 — HTTP request rate**

```promql
sum(rate(http_requests_total[5m]))
```

Meaning: requests per second across all backend instances over the last 5 minutes.

**Query 2 — HTTP requests grouped by status code**

```promql
sum by (status_code) (http_requests_total)
```

Meaning: total counts per status code (2xx/4xx/5xx), useful for spotting error classes.

**Query 3 — CPU usage for containers in `bookstore`**

```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```

Meaning: cores consumed by application containers in the namespace (requires cAdvisor/kubelet metrics, available on managed clusters and minikube with the metrics/kubelet scrape).

To generate traffic for the queries:

```bash
for i in $(seq 1 50); do curl -s http://localhost:8080/api/books >/dev/null; done
```

---

## 7. Grafana dashboard (Q2 Part B)

`grafana/bookstore-monitoring.dashboard.json` — import it in Grafana (**Dashboards → New → Import**, paste JSON, choose your Prometheus data source).

Dashboard: **Online Bookstore Monitoring**, 4 panels:

1. HTTP Request Rate over time — `sum(rate(http_requests_total[5m]))`
2. HTTP Requests by Status Code — `sum by (status_code) (http_requests_total)`
3. Backend CPU Usage — `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))`
4. Backend Pod Availability/Readiness — `sum(kube_pod_status_ready{namespace="bookstore", condition="ready"})` plus `sum(up{job="bookstore-backend"})` as a fallback when kube-state-metrics is unavailable.

Prometheus data source: add `http://<prometheus-service>:9090` (in-cluster) or `http://localhost:9090` (local) as a Prometheus data source, then use its UID (`prometheus` in the JSON) or re-map it during import.

To run Prometheus + Grafana together (example, in-cluster):

```bash
kubectl create namespace monitoring
# install prometheus + grafana via Helm, or apply your own manifests,
# then point Grafana's Prometheus data source at the Prometheus service URL.
```

(Refer to your chosen Helm chart values; keep it standard Kubernetes — no cloud-specific services.)

---

## 8. Alert rule (Q2 Part C)

`grafana/bookstore-5xx-alert.json` — import in Grafana (**Alerting → Alert rules → Import**) or create manually:

- **Rule name:** `Bookstore 5xx Error Rate > 5%`
- **Expression A:** `(sum(rate(http_requests_total{status_code=~"5.."}[5m])) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100`
- **Expression B:** `sum(rate(http_requests_total[5m]))` (traffic)
- **Expression C (condition):** `A > 5 and B > 0.1`
- **Evaluate every:** `1m`, **for:** `2m`
- **No data:** OK

The `B > 0.1` guard prevents false alerts when there is no traffic; `for: 2m` enforces "2 consecutive minutes". External notifications are optional (paper says email delivery isn't required); set an empty/no notification policy for a local demo.

**Demonstrating the alert:** generate 5xx responses (e.g. point a request at a route that returns 500, or temporarily simulate) and show the rule state `Pending`/`Firing` in Grafana. A clean way in this app: the backend returns 500 on unexpected DB errors; you can also use a test query/simulated metric in the playground to show the rule firing.

---

## 9. Deliverables checklist

- [ ] `backend/Dockerfile`, `frontend/Dockerfile` (multi-stage) ✅
- [ ] Image names + registry links (fill in after push, e.g. `DOCKERHUB_USER/bookstore-backend:v1`)
- [ ] `k8s/00`–`08` manifests (namespace, deployments, services, ConfigMap, Secret, PVC, ingress, HPA) ✅
- [ ] Screenshots/command output: `kubectl get pods/svc/pvc`, catalogue + order response, `/metrics`
- [ ] `prometheus/prometheus.yml` ✅
- [ ] Three PromQL queries + outputs (screenshots)
- [ ] `grafana/bookstore-monitoring.dashboard.json` (4 panels)
- [ ] `grafana/bookstore-5xx-alert.json` (rule + evaluation status)
- [ ] This README with URLs and verification steps ✅

---

## 11. Verified locally (evidence)

Run on 2026-12-18 with Docker Desktop running:

- `docker build` succeeded for both `backend/Dockerfile` → `bookstore-backend:v1` and `frontend/Dockerfile` → `bookstore-frontend:v1` (multi-stage Vite build + nginx runtime).
- `docker compose up -d` → `db` healthy, `backend` and `frontend` started.
- `curl http://localhost:8081/api/books` → returns both seeded books (`The Kubernetes Book` 29.99, `Designing Data-Intensive Applications` 45.00).
- `curl -X POST http://localhost:8081/api/orders -H 'Content-Type: application/json' -d '{"bookIds":[1]}'` → `201 {"message":"Demo order accepted","bookIds":[1],"orderId":"ORD-..."}`.
- `curl http://localhost:3001/health` → `{"status":"ok"}`.
- `curl http://localhost:3001/metrics` → `http_requests_total` counters incl. `{method="POST",route="/api/orders",status_code="201"} 1`, plus `process_cpu_seconds_total` and `process_resident_memory_bytes`.

Note: the repo had no `package-lock.json`, so `npm ci` failed; lockfiles were generated and both Dockerfiles use `npm install` instead. Also, port 3000 was occupied by another project on this machine, so compose maps 3001/8081.

---

## 12. Submitting (per the paper's instructions)

1. **Fork** the original repo to your GitHub account (if you haven't).
2. Commit and push your changes to **your fork**:
   ```bash
   git add -A
   git commit -m "Add Q1 Kubernetes manifests, Dockerfiles, Prometheus config, Grafana dashboard and alert rule"
   git push origin main
   ```
3. **Create a Pull Request** from your fork to the original repository. In the PR description include: your name, university roll number, deployment details, application URL, and a summary of completed tasks.
4. On **Moodle**, submit: fork repo URL, PR URL, source/config files, screenshots/evidence, and the README.

---

## Troubleshooting

- **Pods `ImagePullBackOff`:** image name/tag mismatch or not pushed. Fix the `image:` in `05`/`06` or load images into the cluster (`minikube image load` / `kind load docker-image`).
- **PVC `Pending`:** no default StorageClass / dynamic provisioning. Check `kubectl get storageclass`; on some clusters you must provision a PV.
- **`backend` not ready / `CrashLoopBackOff`:** DB not ready yet or wrong `DATABASE_URL`. Check `kubectl logs -n bookstore deploy/backend` and the Secret/ConfigMap keys.
- **Frontend shows "Could not load books":** ensure the nginx `/api` proxy reaches the backend service (same namespace, service name `backend`). Test `kubectl exec`/port-forward to `backend:3000`.
- **Ingress not working:** ensure an ingress controller is installed (minikube addon ingress) and `ingressClassName: nginx` matches your controller; otherwise use port-forward/NodePort.

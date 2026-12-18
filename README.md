# Online Bookstore — Kubernetes Deployment & Monitoring (SSED AI316B Set A)

Fullstack Online Bookstore application (React + Vite + Nginx frontend, Node.js/Express backend, PostgreSQL database) containerized with Docker, deployed on a local Kind Kubernetes cluster, and monitored with Prometheus (`kube-prometheus-stack`), Grafana dashboards, and Grafana Unified Alerting.

> Baseline task specification: [`atindeRR/SSED-ESE-Set-A`](https://github.com/atindeRR/SSED-ESE-Set-A)  
> Full exam report & scorecard: [REPORT.md](REPORT.md) | [REPORT.docx](REPORT.docx) | [verification-results.json](verification-results.json)

---

## Container Images (Docker Hub)

| Component | Image | Notes |
|---|---|---|
| Backend API | `saummyaahh19/bookstore-backend:1.0.0` (also `:latest`) | `node:20-alpine`, non-root `USER node`, `/health` & `/metrics` |
| Frontend UI | `saummyaahh19/bookstore-frontend:1.0.0` (also `:latest`) | Multi-stage `node:20-alpine` build -> `nginx:1.27-alpine` reverse proxy |
| Database | `postgres:16-alpine` | Persistent `1Gi` PVC (`postgres-pvc`) |

---

## Application & Monitoring URLs (Kind Cluster)

| Service | Access Method | URL / Host |
|---|---|---|
| Bookstore Frontend (NodePort `30080`) | Kind port mapping | `http://localhost:8090` |
| Bookstore Ingress (`ingress-nginx`) | Kind port `8081` + Host header | `http://localhost:8081` (`Host: bookstore.local`) |
| Backend Health / API / Metrics | Via Frontend Nginx or Ingress | `/health`, `/api/books`, `/api/orders`, `/metrics` |
| Prometheus UI (NodePort `30090`) | Kind port mapping | `http://localhost:9090` |
| Grafana UI (NodePort `30300`) | Kind port mapping | `http://localhost:3002` (user `admin`, password in gitignored `.env`) |

---

## Quick Reproduction (WSL2 + Kind + Helm)

1. **Create the Kind cluster** (ports `8081`, `8090`, `9090`, `3002` mapped to host):
   ```bash
   kind create cluster --config k8s/kind-config.yaml
   mkdir -p .kube && kind get kubeconfig --name bookstore > .kube/config
   export KUBECONFIG="$PWD/.kube/config"
   ```

2. **Create local `.env` (never commit)** and deploy the application manifests:
   ```bash
   cp .env.example .env
   # Edit .env with strong POSTGRES_PASSWORD and GRAFANA_ADMIN_PASSWORD
   set -a && . ./.env && set +a

   kubectl apply -f k8s/00-namespace.yaml -f k8s/01-configmap.yaml
   kubectl create secret generic bookstore-secret -n bookstore \
     --from-literal=POSTGRES_USER="$POSTGRES_USER" \
     --from-literal=POSTGRES_PASSWORD="$POSTGRES_PASSWORD" \
     --dry-run=client -o yaml | kubectl apply -f -

   kubectl apply \
     -f k8s/03-database-pvc.yaml \
     -f k8s/04-database.yaml \
     -f k8s/05-backend.yaml \
     -f k8s/06-frontend.yaml \
     -f k8s/07-ingress.yaml \
     -f k8s/08-hpa.yaml
   ```

3. **Install Ingress-NGINX and `kube-prometheus-stack`:**
   ```bash
   kubectl apply -f https://raw.githubusercontent.com/kubernetes/ingress-nginx/main/deploy/static/provider/kind/deploy.yaml

   helm upgrade --install monitoring oci://ghcr.io/prometheus-community/charts/kube-prometheus-stack \
     --namespace monitoring --create-namespace \
     -f k8s/monitoring/kube-prometheus-values.yaml \
     --set grafana.adminPassword="$GRAFANA_ADMIN_PASSWORD" \
     --wait --timeout 10m

   kubectl apply -f k8s/monitoring/bookstore-servicemonitor.yaml
   ```

4. **Import Dashboard & Alert Rule into Grafana:**
   - Import [grafana/online-bookstore-dashboard.json](grafana/online-bookstore-dashboard.json) (**Online Bookstore Monitoring**).
   - Provision [grafana/alert-rule.json](grafana/alert-rule.json) (**High HTTP 5xx Error Rate (>5% for 2m)** with minimum-traffic guard `$B > 0.05`).
   - Standalone Prometheus config reference is also maintained in [prometheus/prometheus.yml](prometheus/prometheus.yml).

---

## Verification Status

| Check | Result | Notes |
|---|---|---|
| `Q1-HEALTH`, `Q1-BOOKS`, `Q1-ORDER` | **PASS** | Verified via NodePort (`localhost:8090`) and Ingress (`bookstore.local` on `localhost:8081`) |
| `Q1-PVC` persistence | **PASS** | Deleted `db` Pod; seeded books persisted across rollout on `postgres-pvc` (`Bound`) |
| `Q2-METRICS` & `Q2-PROM-TARGETS` | **PASS** | Both `backend` pods, `kubelet/cadvisor`, and `kube-state-metrics` `UP` |
| `Q2-PROMQL` (3 exam queries + readiness) | **PASS** | Live results recorded in `verification-results.json` and `screenshots/03..05*.png` |
| `Q2-ALERT-FIRE` (`>5%` 5xx for `2m`) | **PASS** | Verified `Normal` -> `Pending` (`30s`) -> `Firing` (`150s`) under controlled fault requests |
| `k8s/08-hpa.yaml` live metric scaling | **SKIPPED / CAVEAT** | Manifest applied, but `metrics-server` is not installed in Kind (`cpu: <unknown>/70%`) |
| `docker-compose.yml` runtime test | **SKIPPED** | Authored with non-conflicting ports (`8090`, `3001`); skipped in favor of live Kind Kubernetes verification |

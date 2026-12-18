# Pull Request Description (Copy into GitHub PR)

**Student Name:** `<YOUR NAME>`  
**University Roll Number:** `<YOUR ROLL NUMBER>`  
**Course / Exam:** SSED (AI316B) — Set A ESE  
**Forked Repository URL:** `https://github.com/<YOUR_GITHUB_USERNAME>/SSED-ESE-Set-A`

---

## Deployment Details
- **Container Registry:** Docker Hub (`shubh0071`)
  - Backend Image: `shubh0071/bookstore-backend:1.0.0` (`latest`)
  - Frontend Image: `shubh0071/bookstore-frontend:1.0.0` (`latest`)
- **Kubernetes Cluster:** Kind (`bookstore-cluster`, Kubernetes v1.37.0)
- **Namespaces:** `bookstore` (application), `monitoring` (observability)
- **Application & Monitoring URLs:**
  - Online Bookstore Frontend (NodePort): `http://localhost:30080`
  - Backend Health Check: `http://localhost:30080/health`
  - Backend Metrics: `http://localhost:30080/metrics`
  - Prometheus UI & Targets: `http://localhost:30900/targets`
  - Grafana Dashboard (`Online Bookstore Monitoring`): `http://localhost:30300/d/online-bookstore-monitoring/online-bookstore-monitoring`
  - Grafana Alerting: `http://localhost:30300/alerting/list`

## Summary of Completed Tasks
### Q1 — Containerization & Kubernetes Deployment
- Built multi-stage `frontend/Dockerfile` (Vite build -> Nginx 1.27 Alpine) and optimized `backend/Dockerfile` (Node 20 Alpine non-root user) and pushed both images to Docker Hub.
- Updated `backend/src/server.js` with database connection retry logic, `/health` DB readiness check, and `/api/simulate-error` for controlled 5xx alert verification.
- Updated `frontend/src/main.jsx` and `frontend/nginx.conf` so frontend API calls proxy cleanly via Kubernetes Service DNS (`http://backend:3000`).
- Created and applied Kubernetes manifests in `k8s/` for Namespace (`bookstore`), ConfigMap (`bookstore-config` with `postgres.bookstore.svc.cluster.local`), Secret (`bookstore-secret`), PVC (`postgres-pvc`), PostgreSQL/Backend/Frontend Deployments & Services, Ingress, and HPA.
- Verified Pods (`Running`/`Ready`), PVC (`Bound`), catalogue retrieval (`/api/books`), and demo order placement (`POST /api/orders`).

### Q2 — Monitoring, Dashboarding & Alerting
- Configured `prometheus/prometheus.yml` and deployed Prometheus, `kube-state-metrics`, and Grafana in the `monitoring` namespace.
- Verified all scrape targets (`bookstore-backend`, `kube-state-metrics`, `kubernetes-cadvisor`, `prometheus`) are `UP`.
- Executed and documented all three required PromQL queries with screenshots.
- Provisioned and exported Grafana dashboard `Online Bookstore Monitoring` (`grafana/online-bookstore-dashboard.json`) with HTTP request rate, status code breakdown, backend CPU usage, pod readiness, and 5xx error rate panels.
- Provisioned Grafana alert rule `High HTTP 5xx Error Rate (>5%)` (`grafana/alert-rules.yaml`) with `for: 2m` and minimum-traffic guard (`$B > 0.01`), and verified `Firing` state using controlled 5xx traffic.

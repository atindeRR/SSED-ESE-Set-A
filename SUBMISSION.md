# Submission details

- **Name:** Harsh Kumar Mishra
- **University Roll No:** 2400291520113
- **GitHub repo (fork):** https://github.com/Haarrsshh-Git/SSED-ESE-Set-A
- **Docker Hub images:**
  - Backend: https://hub.docker.com/r/haarrsshh/bookstore-backend (`haarrsshh/bookstore-backend:1.0.0`)
  - Frontend: https://hub.docker.com/r/haarrsshh/bookstore-frontend (`haarrsshh/bookstore-frontend:1.0.0`)

## Deployment details
- **Cluster:** Docker Desktop Kubernetes (`docker-desktop`, v1.36.1)
- **Namespace:** `bookstore`
- **K8s manifests:** `k8s/` (Namespace, ConfigMap, Secret, PVC, Deployments, Services, Ingress, HPA)

### How to access (port-forward)
Run in separate terminals:
```powershell
kubectl port-forward -n bookstore svc/frontend 8081:80
kubectl port-forward -n bookstore svc/backend 3000:3000
kubectl port-forward -n bookstore svc/prometheus 9090:9090
kubectl port-forward -n bookstore svc/grafana 3001:3000
```

- **Frontend URL (UI):** http://localhost:8081
- **Backend health:** http://localhost:3000/health  (or http://localhost:8081/health is not proxied; use backend port-forward)
- **Backend API:** http://localhost:3000/api/books (or http://localhost:8081/api/books via frontend proxy)
- **Metrics endpoint:** http://localhost:3000/metrics (or http://localhost:8081/metrics via frontend proxy)
- **Prometheus:** http://localhost:9090 (Targets: http://localhost:9090/targets)
- **Grafana:** http://localhost:3001 (admin / admin)


## Q1 Checklist
- [x] Frontend & backend Dockerfiles created/optimized
- [x] Images built, tagged, pushed (haarrsshh/bookstore-backend, haarrsshh/bookstore-frontend)
- [x] Namespace/Deployments/Services created
- [x] ConfigMap + Secret used
- [x] PVC mounted for PostgreSQL
- [x] Resource requests/limits set (frontend+backend)
- [x] Liveness/readiness probes on backend `/health`
- [x] Frontend loads catalogue and demo order works

## Q2 Checklist
- [x] `/metrics` verified (http_requests_total exposed)
- [x] Prometheus scraping backend target UP
- [x] 3 PromQL queries executed
- [x] Grafana dashboard "Online Bookstore Monitoring" with 4 panels
- [x] Alert rule: 5xx > 5% for 2 minutes (with min-traffic/no-data handling)
- [x] Screenshots + dashboard JSON + configs included

## Notes
- Alert demo used a temporary threshold to trigger Pending/Firing for evidence, then restored to `> 5`.
- Alert query uses `or vector(0)` + `clamp_min(...)` and `No data = OK` to avoid false alerts during no/low traffic.
- On Docker Desktop Kubernetes, NodePort localhost access was unreliable in this setup; `kubectl port-forward` was used for verification.
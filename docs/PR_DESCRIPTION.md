## SSED ESE Set A: Online Bookstore on Kubernetes (Deployment & Monitoring)

**Name:** Mayan Prajapati
**University Roll No.:** 2400291520150
**Forked repo:** https://github.com/Mayan-git/SSED-ESE-Set-A

### Deployment details
- **Cluster:** Kind (Kubernetes v1.37, single node)
- **Namespace:** `bookstore`, with frontend (2 replicas), backend (2 replicas) and PostgreSQL (1 replica + 1Gi PVC)
- **Images (Docker Hub):**
  - `mayan14/bookstore-backend:1.0.0`: https://hub.docker.com/r/mayan14/bookstore-backend
  - `mayan14/bookstore-frontend:1.0.0`: https://hub.docker.com/r/mayan14/bookstore-frontend
- **Monitoring:** kube-prometheus-stack (Prometheus + Grafana + kube-state-metrics) in namespace `monitoring`

### Application URLs
| Service | URL |
|---|---|
| Frontend | http://localhost:8080 (`kubectl port-forward svc/frontend 8080:80 -n bookstore`), NodePort `30081`, Ingress `http://bookstore.local` |
| Books API | http://localhost:8080/api/books |
| Orders API | `POST` http://localhost:8080/api/orders |
| Prometheus | http://localhost:9090 (`kubectl port-forward svc/monitoring-kube-prometheus-prometheus 9090:9090 -n monitoring`) |
| Grafana | http://localhost:3001 (`kubectl port-forward svc/monitoring-grafana 3001:80 -n monitoring`, login admin/admin123) |

### Summary of completed tasks

**Q1: Containerization & Kubernetes Deployment**
- [x] Backend Dockerfile: 2-stage build, production dependencies only, non-root user, healthcheck. `DATABASE_URL` is passed in through an environment variable.
- [x] Frontend Dockerfile: multi-stage build (Vite build → nginx). nginx proxies `/api` to the `backend` Service.
- [x] Images built, tagged (`1.0.0`, `latest`) and pushed to Docker Hub.
- [x] Namespace, Deployments (frontend, backend, postgres), ClusterIP Services (backend, postgres), NodePort and Ingress for the frontend.
- [x] ConfigMap (DB host, port, name, app port) and Secret (PostgreSQL user and password).
- [x] PVC for PostgreSQL. Status is Bound on the `standard` StorageClass.
- [x] CPU/memory requests and limits for every container. Backend has liveness, readiness and startup probes on `/health`.
- [x] Backend reaches the database through Service DNS (`postgres:5432`).
- [x] Verified: book catalogue loads, and the demo order returns `201 Demo order accepted`.

**Q2: Monitoring, Dashboard & Alerting**
- [x] Backend `/metrics` (prom-client) exposes `http_requests_total{method,route,status_code}` and the default process metrics.
- [x] Prometheus scrape job `bookstore-backend` discovers the endpoints of the `backend` Service in namespace `bookstore` (`prometheus/prometheus.yml`).
- [x] Ran the 3 PromQL queries. Results and explanations are in the README.
- [x] Grafana dashboard **Online Bookstore Monitoring** shows request rate, requests by status code, 5xx error %, backend CPU, pods ready/desired, pod readiness and scrape target status (`grafana/online-bookstore-dashboard.json`).
- [x] Grafana alert rule **Bookstore Backend High HTTP 5xx Error Rate**: fires when the 5xx rate is above 5% for 2m, evaluated every 30s, and only when there is at least 0.05 req/s of traffic. Tested with the `/api/simulate-error` endpoint.

Full setup steps, verification and screenshots are in `README.md` and `screenshots/`.

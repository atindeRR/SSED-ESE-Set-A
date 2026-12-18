# Viva Notes & Exam Command Sheet — SSED ESE Set A

**Student:** Vidisha Goel (`2400291520277`)
**Project:** Online Bookstore (Kubernetes Deployment + Prometheus & Grafana Monitoring)

---

## Part 1: 30 Viva Questions & Answers

### Docker & Containers
1. **What is the difference between a container and a virtual machine?**
   A container shares the host OS kernel and isolates user-space processes using namespaces and cgroups (fast startup, MB-sized), whereas a VM virtualizes full hardware and runs a separate guest OS (GB-sized, slower startup).
2. **What is a `Dockerfile`?**
   A declarative text file containing step-by-step instructions (`FROM`, `COPY`, `RUN`, `EXPOSE`, `CMD`) used by Docker to build an immutable container image.
3. **Why did you use a multi-stage build for the React frontend?**
   Stage 1 uses `node:20.18-alpine` to install dependencies and run `npm run build` (`vite build`). Stage 2 copies only the static `dist/` output and `nginx.conf` into `nginx:1.27-alpine`, shrinking the final image (~76 MB) and excluding Node/build tools from production.
4. **Why should container images pin tags instead of using `:latest`?**
   `:latest` is mutable and can break builds or deployments silently when an upstream image updates; pinned tags (`node:20.18-alpine`, `postgres:16-alpine`, `1.0.0`) guarantee reproducible builds.
5. **Why run the backend container as a non-root user (`USER node`)?**
   Running as non-root limits blast radius under the principle of least privilege if the Node.js application is ever compromised.
6. **What is `.dockerignore` used for?**
   It excludes `node_modules`, `dist`, `.env`, and logs from the Docker build context so builds are faster and secrets (`.env`) are never accidentally baked into image layers.
7. **Why did we fix `VITE_API_URL` in `frontend/src/main.jsx`?**
   The starter code used `VITE_API_URL || 'http://localhost:3000'`. In Kubernetes, a user's browser running on their laptop would try to connect to its own `localhost:3000`. Using `?? ''` makes relative `/api/...` requests to the same origin, which Nginx proxies internally to `http://backend:3000`.

### Kubernetes Core Resources
8. **What is a Kubernetes Namespace and why did you create `bookstore` and `monitoring`?**
   A Namespace provides logical isolation, naming scope, and RBAC/quota boundaries inside a cluster. Separating `bookstore` and `monitoring` keeps application workloads cleanly decoupled from observability tools.
9. **What is the difference between a Pod and a Deployment?**
   A Pod is the smallest deployable unit (one or more tightly coupled containers sharing network/storage). A Deployment manages ReplicaSets to provide declarative desired-state reconciliation, self-healing, and rolling updates/rollbacks.
10. **Why does PostgreSQL use `strategy: Recreate` with `replicas: 1`?**
    A `ReadWriteOnce` PVC can only be mounted by one Pod/node at a time cleanly; `RollingUpdate` could deadlock if a new Postgres Pod tries to mount the volume before the old one terminates.
11. **Why is `PGDATA` set to `/var/lib/postgresql/data/pgdata`?**
    Volume mount roots on Linux filesystems often contain a `lost+found` directory, which causes `postgres` `initdb` to fail with "directory exists and is not empty". Using a subdirectory avoids this.
12. **What are the main Kubernetes Service types?**
    - `ClusterIP` (default): Internal cluster-only virtual IP (used for `db`, `backend`, `frontend`, `prometheus`, `grafana`).
    - `NodePort`: Exposes a static port (`30000–32767`) on every cluster node.
    - `LoadBalancer`: Provisions an external cloud load balancer (not used here per rules).
13. **How does the backend find PostgreSQL without hardcoded IPs?**
    Through Kubernetes Service DNS (`db` in the same namespace resolves to `db.bookstore.svc.cluster.local`), injected via ConfigMap (`DB_HOST=db`) into `DATABASE_URL`.
14. **What is the difference between a ConfigMap and a Secret?**
    A ConfigMap stores non-sensitive key-value configuration (`DB_HOST`, `DB_NAME`, `PORT`), whereas a Secret is intended for sensitive values (`POSTGRES_USER`, `POSTGRES_PASSWORD`) stored separately and base64-encoded in etcd.
15. **How did you assemble `DATABASE_URL` in `05-backend.yaml`?**
    By defining `DB_HOST`, `DB_NAME`, `DB_PORT`, `POSTGRES_USER`, and `POSTGRES_PASSWORD` earlier in the container's `env` list and interpolating them via Kubernetes `$(VAR)` syntax into `DATABASE_URL`.
16. **How does a PersistentVolumeClaim (PVC) provide data persistence?**
    A PVC requests storage (`1Gi`, `ReadWriteOnce`) from a `StorageClass` (`standard` / `minikube-hostpath`), dynamically binding a PersistentVolume whose lifecycle outlives individual Pod restarts or deletions.
17. **What is the difference between `readinessProbe` and `livenessProbe`?**
    A `readinessProbe` checks if a Pod is ready to receive Service traffic (removes it from Endpoints if failing). A `livenessProbe` checks if the container is healthy and restarts it if it becomes deadlocked/unresponsive.
18. **Why did you add an `initContainer` to the backend and frontend Deployments?**
    The backend `initContainer` waits for `db:5432` before starting Node.js so `initDb()` does not crash-loop while Postgres initializes; the frontend `initContainer` waits for `backend:3000` so Nginx's `proxy_pass` upstream resolves cleanly at boot.
19. **What is the difference between CPU/memory `requests` and `limits`?**
    `requests` are guaranteed resources used by the scheduler (and HPA CPU utilization denominator); `limits` are the maximum ceiling a container can consume (CPU is throttled above limit; memory above limit triggers OOMKill).
20. **What is an Ingress and how does it relate to `kubectl port-forward`?**
    An Ingress (`networking.k8s.io/v1`) defines HTTP routing rules (`/ -> frontend:80`) fulfilled by an Ingress Controller (`nginx`). On macOS/Windows Minikube with Docker driver, `minikube tunnel` is required for external Ingress IP routing, so `kubectl port-forward` provides a reliable local tunnel.
21. **How does HorizontalPodAutoscaler (HPA) work?**
    `autoscaling/v2` HPA queries `metrics-server` for Pod CPU utilization relative to `requests.cpu` and scales replicas between `minReplicas` (1) and `maxReplicas` (3) to maintain the 70% target.

### Monitoring, Prometheus, PromQL & Grafana
22. **How does Prometheus collect metrics (pull vs push)?**
    Prometheus uses a **pull model**: it periodically sends HTTP `GET` requests (every `15s` here) to configured targets' `/metrics` endpoints rather than waiting for apps to push metrics.
23. **How is the backend instrumented for Prometheus?**
    `backend/src/server.js` uses `prom-client`: `client.collectDefaultMetrics()` exports Node.js/process metrics, and an Express `res.on('finish', ...)` middleware increments the `http_requests_total` Counter with `method`, `route`, and `status_code` labels.
24. **Why does `prometheus/prometheus.yml` need a `ClusterRole` and `ServiceAccount`?**
    To discover nodes via the Kubernetes API (`kubernetes_sd_configs: role: node`) and scrape cAdvisor metrics through `/api/v1/nodes/<node>/proxy/metrics/cadvisor`, Prometheus must authenticate with an RBAC-authorized ServiceAccount token.
25. **Why does `rate(http_requests_total[5m])` use `rate()` on a Counter?**
    Counters only ever increase (or reset to 0 on restart). `rate(...[5m])` calculates the per-second average increase over the last 5 minutes and automatically handles counter resets.
26. **Explain `sum by (status_code) (http_requests_total)`.**
    It aggregates the cumulative `http_requests_total` counter across all routes and HTTP methods, grouping totals by `status_code` (`200`, `201`, `400`, `500`, etc.).
27. **Why does Query 3 filter `container!="", container!="POD"`?**
    cAdvisor emits summary time series for the whole pod (`container="POD"`) and cgroup slices (`container=""`). Filtering them out avoids double-counting CPU usage across containers in the `bookstore` namespace.
28. **What is the role of `kube-state-metrics`?**
    It watches the Kubernetes API and exposes cluster object state metrics (such as `kube_pod_status_ready`), which cAdvisor and application `/metrics` do not provide.
29. **What is the difference between Prometheus and Grafana?**
    Prometheus scrapes, stores (TSDB), and evaluates PromQL time-series metrics; Grafana is the visualization and alerting UI layer that queries Prometheus as a data source.
30. **Why use `for: 2m`, `clamp_min(..., 0.001)`, and a minimum-traffic check in the alert rule?**
    - `for: 2m` prevents transient single-scrape spikes from firing alerts (Normal -> Pending -> Firing).
    - `clamp_min(..., 0.001)` prevents division-by-zero when total RPS is 0.
    - Requiring minimum traffic (`$B > 0.02`) and setting `NoData/Error = OK` prevents false alerts when the site is idle.

---

## Part 2: Live Viva Command Sheet

```bash
# Check cluster & namespaces
kubectl get nodes
kubectl get pods,svc,pvc,ingress,hpa -n bookstore
kubectl get pods,svc -n monitoring

# Check ConfigMap, Secret, and environment wiring
kubectl get cm,secret -n bookstore
kubectl describe deploy backend -n bookstore

# Start reliable local access tunnels (separate terminals)
kubectl port-forward -n bookstore svc/frontend 8080:80
kubectl port-forward -n monitoring svc/prometheus 9090:9090
kubectl port-forward -n monitoring svc/grafana 3001:3000

# Verify backend API & Prometheus /metrics through frontend
curl -s http://localhost:8080/health
curl -s http://localhost:8080/api/books
curl -s -X POST -H "Content-Type: application/json" -d '{"bookIds":[1]}' http://localhost:8080/api/orders
curl -s http://localhost:8080/metrics | head -n 30

# Verify PostgreSQL persistence live
curl -s -X POST -H "Content-Type: application/json" \
  -d '{"title":"Prometheus Up and Running","author":"Brian Brazil","price":39.99}' \
  http://localhost:8080/api/books
kubectl delete pod -l app=postgres -n bookstore
kubectl wait --for=condition=Ready pod -l app=postgres -n bookstore --timeout=120s
curl -s http://localhost:8080/api/books

# Trigger counted HTTP 500s for the Grafana alert rule
curl -i -X POST -H "Content-Type: application/json" \
  -d '{"title":"Test","author":"Test","price":"abc"}' \
  http://localhost:8080/api/books
```

# SSED (AI316B) ESE Set-A — Written Questions & Technical Explanations

**Student:** Adarsh Kumar  
**Roll Number:** 202401100300012  
**Branch / Year:** CSE AI, Third Year  
**College:** KIET Group of Institutions  
**GitHub:** [https://github.com/Adarsh165787/SSED-ESE-Set-A](https://github.com/Adarsh165787/SSED-ESE-Set-A)

---

## Q1 — Containerization & Kubernetes Deployment Concepts

### 1. Why use a multi-stage Docker build for the React/Vite frontend and Node.js backend?
- **Frontend (`node:20-alpine` -> `nginx:1.27-alpine`):** The Vite build stage compiles JSX/CSS into static minified assets inside `/app/dist` using `node_modules` and devDependencies (`vite`, `@vitejs/plugin-react`). Copying only `/app/dist` and `nginx.conf` into the final `nginx:1.27-alpine` image eliminates Node.js, source code, and build toolchains from production, reducing image size from hundreds of megabytes to ~45 MB and shrinking the attack surface.
- **Backend (`node:20-alpine` deps -> runtime):** Separating dependency installation (`npm install --omit=dev`) and running as the unprivileged `node` user produces a clean, minimal, reproducible API container with only production dependencies.

### 2. How does backend-to-database communication work in Kubernetes without hardcoding IPs?
- Kubernetes creates an internal ClusterIP Service named `postgres` in the `bookstore` namespace (`k8s/04-database.yaml`), backed by CoreDNS.
- Pods in the same namespace resolve `postgres` (or FQDN `postgres.bookstore.svc.cluster.local`) to the stable ClusterIP on port `5432`.
- Non-sensitive settings (`DB_HOST=postgres`, `DB_PORT=5432`, `DB_NAME=bookstore`, `PORT=3000`) are stored in ConfigMap `bookstore-config`, while sensitive credentials (`POSTGRES_USER`, `POSTGRES_PASSWORD`) are stored in Secret `bookstore-secret`. The backend Deployment composes `DATABASE_URL` via Kubernetes variable interpolation (`postgresql://$(POSTGRES_USER):$(POSTGRES_PASSWORD)@$(DB_HOST):$(DB_PORT)/$(DB_NAME)`).

### 3. Why configure both Liveness and Readiness probes on `/health` and PostgreSQL PVC persistence?
- **Readiness Probe (`/health`):** Controls whether the Pod's IP is added to the `backend` Service endpoints. Before the Node.js API connects to PostgreSQL and initializes the `books` table, traffic is withheld so users never receive connection errors.
- **Liveness Probe (`/health`):** Detects deadlocked or unresponsive backend containers (where `/health` fails repeatedly or DB connectivity is permanently lost) and instructs the kubelet to restart the Pod automatically (self-healing).
- **PersistentVolumeClaim (`postgres-pvc`, `ReadWriteOnce`, `1Gi`):** Mounts persistent storage at `/var/lib/postgresql/data` (with `PGDATA=/var/lib/postgresql/data/pgdata`) so seeded books and application data survive PostgreSQL Pod restarts or rescheduling.

---

## Q2 — PromQL Queries, Dashboarding & Alerting Explanations

### Query 1 — HTTP Request Rate
```promql
sum(rate(http_requests_total[5m]))
```
- **Explanation:** `http_requests_total` is a Prometheus `Counter` instrumented via `prom-client` in `backend/src/server.js` with labels `method`, `route`, and `status_code`.
- `rate(http_requests_total[5m])` computes the per-second average rate of increase of each time series over the trailing 5-minute window, automatically handling counter resets on Pod restarts.
- `sum(...)` aggregates across all routes, HTTP methods, status codes, and backend Pod instances to yield the **overall cluster-wide HTTP requests per second (req/s)** served by the Bookstore backend.

### Query 2 — HTTP Requests Grouped by Status Code
```promql
sum by (status_code) (http_requests_total)
```
- **Explanation:** Aggregates the cumulative `http_requests_total` counter across all `method`, `route`, and `instance` dimensions while preserving the `status_code` label (`200`, `201`, `304`, `400`, `500`, etc.).
- Operators can immediately inspect the distribution of successful responses (`200` GET `/api/books`, `201` POST `/api/orders`) versus client (`4xx`) and server (`5xx`) errors. (For instantaneous rate per status code over time, `sum by (status_code) (rate(http_requests_total[5m]))` can also be used.)

### Query 3 — CPU Usage for Containers in the `bookstore` Namespace
```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```
- **Explanation:** `container_cpu_usage_seconds_total` is a cumulative counter exposed by Kubernetes kubelet **cAdvisor** (`/metrics/cadvisor`) tracking total CPU seconds consumed per container.
- Filtering `namespace="bookstore"` isolates the Bookstore application.
- Filtering `container!=""` excludes pod-level cgroup aggregate rows (which would otherwise double-count), and `container!="POD"` excludes the Kubernetes `pause` infrastructure container.
- Taking `rate(...[5m])` converts cumulative CPU-seconds into **CPU cores utilized** (e.g. `0.02` = 20 millicores), and `sum(...)` totals CPU consumption across all application containers in `bookstore`.

---

### Q2 Part C — Alerting Expression & Avoiding False Alerts on Low/Zero Traffic

```promql
(
  (sum(rate(http_requests_total{status_code=~"5.."}[2m])) or vector(0))
  /
  clamp_min(sum(rate(http_requests_total[2m])) or vector(0), 0.05)
) * 100
```
Combined with a minimum-traffic guard in Grafana Unified Alerting (`($A > 5) && ($B > 0.05)` where `$B = sum(rate(http_requests_total[2m])) or vector(0)`), evaluated every `10s` with `for: 2m`:

1. **Division-by-Zero & No-Data Protection:** When no requests are arriving (`http_requests_total` is flat or no `5..` label exists yet), `or vector(0)` ensures the numerator is `0` instead of an empty vector (preventing `NoData` alert flapping), and `clamp_min(..., 0.05)` clamps the denominator to at least `0.05` req/s so division by zero never happens.
2. **Minimum-Traffic Guard (`$B > 0.05` req/s):** Without a minimum-traffic condition, a single transient `500` error during an idle period (e.g., 1 error out of 1 total request in 5 minutes = 100% error rate) would trigger a false page. Requiring both `error_rate > 5%` AND `total_request_rate > 0.05 req/s` for **2 consecutive minutes (`for: 2m`)** guarantees that alerts fire only during sustained, statistically meaningful service degradation.

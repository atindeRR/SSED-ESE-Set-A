# Final Exam Quick Revision Cheat Sheet (SSED ESE Set-A)

## 1. Architecture at a Glance
```
Browser -> http://localhost:30080 (NodePort 30080)
        -> frontend Service (bookstore ns) -> frontend Pods (Nginx + React Vite build)
           ├─ /        -> static React SPA (/usr/share/nginx/html)
           ├─ /api/*   -> proxy_pass http://backend:3000/api/
           ├─ /health  -> proxy_pass http://backend:3000/health
           └─ /metrics -> proxy_pass http://backend:3000/metrics
        -> backend Service (ClusterIP :3000) -> backend Pods (Node.js/Express + prom-client)
        -> postgres.bookstore.svc.cluster.local:5432 -> postgres Pod + PVC (postgres-pvc, 1Gi)

Monitoring (namespace: monitoring):
- Prometheus (NodePort 30090): scrapes bookstore-backend (K8s endpoints SD), kubernetes-cadvisor, kube-state-metrics
- Grafana    (NodePort 30030): datasource=Prometheus, dashboard="Online Bookstore Monitoring", alert="Bookstore High HTTP 5xx Error Rate"
```

## 2. Key Viva / Conceptual Questions & Concise Answers

1. **Why multi-stage Docker builds for the React frontend?**
   - Stage 1 (`node:20-alpine`) installs dev dependencies (`vite`, `@vitejs/plugin-react`) and compiles static assets into `/app/dist`.
   - Stage 2 (`nginx:1.27-alpine`) copies only `/app/dist` and `nginx.conf`, shrinking the final image from ~350+ MB down to **73.8 MB** and eliminating Node.js build tools from the production attack surface.

2. **How does the backend connect to PostgreSQL inside Kubernetes?**
   - Via Kubernetes CoreDNS Service DNS: `postgres.bookstore.svc.cluster.local:5432` (stored in ConfigMap `bookstore-config`).
   - Credentials (`POSTGRES_USER`, `POSTGRES_PASSWORD`) are injected from Secret `bookstore-secret`, and Kubernetes dependent env-var substitution builds `DATABASE_URL` dynamically without hardcoding secrets in the Deployment spec.

3. **Difference between Liveness Probe and Readiness Probe on `/health`?**
   - **Readiness Probe**: Controls whether the Pod IP is added to the `backend` Service Endpoints (receives traffic). Fails temporarily -> Pod removed from load balancing, not restarted.
   - **Liveness Probe**: Controls whether kubelet restarts a wedged/deadlocked container.

4. **Why PVC (`postgres-pvc`) + `strategy: Recreate` for PostgreSQL?**
   - PVC persists database files across Pod restarts/rescheduling.
   - `ReadWriteOnce` volumes can only be mounted by one Pod at a time; `Recreate` terminates the old PostgreSQL Pod before starting a new one so there is no multi-attach volume lock error.

5. **Why does Prometheus use Kubernetes `endpoints` SD for `bookstore-backend` instead of scraping the ClusterIP directly?**
   - Scraping a ClusterIP behind 2 replicas round-robins between Pod A and Pod B on every scrape, causing counter values (`http_requests_total`) to oscillate and corrupt `rate()` calculations. `role: endpoints` scrapes each Pod directly and independently while still discovering them via the `backend` Service in namespace `bookstore`.

6. **Explain the 3 required PromQL queries:**
   - `sum(rate(http_requests_total[5m]))`: Per-second HTTP request throughput averaged over 5 minutes, summed across all backend pods/routes/status codes.
   - `sum by (status_code) (http_requests_total)`: Total cumulative HTTP requests grouped by response status code (`200`, `201`, `500`).
   - `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))`: Total CPU cores used by real application containers in namespace `bookstore` (excluding parent cgroups and pause `POD` containers).

7. **How does the Grafana 5xx Alert Rule avoid false alerts at zero traffic?**
   - Expression: `((sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100 and (sum(rate(http_requests_total[5m])) > 0.01)`.
   - `clamp_min(..., 0.001)` prevents division by zero, `and (sum(rate(http_requests_total[5m])) > 0.01)` enforces a minimum-traffic guard, `noDataState: OK` treats low/no traffic as `Normal`, and `for: 2m` requires the >5% breach to persist for 2 consecutive minutes before firing.

## 3. GitHub Submission Checklist (Per Set-A Instructions)
- [ ] Fork `https://github.com/atindeRR/SSED-ESE-Set-A` to your GitHub account.
- [ ] Push this completed repository to your fork (`git remote set-url origin <your-fork-url>` -> `git add .` -> `git commit` -> `git push`).
- [ ] Open a Pull Request from your fork to `atindeRR/SSED-ESE-Set-A` with your Name, Roll Number, Docker Hub image links, URLs, and summary.
- [ ] Submit Fork URL, PR URL, screenshots, and README on Moodle.

# Online Bookstore — Containerization, Kubernetes Deployment & Observability (SET A)

- **Student Name:** Yashika Tyagi
- **University Registration No.:** 202401100300286
- **Section:** D
- **Course:** AI316B – Software System Engineering and DevOps
- **Starter Repository:** https://github.com/atindeRR/SSED-ESE-Set-A
- **Question Paper Reference:** [QUESTION_PAPER.md](./QUESTION_PAPER.md)

---

## 1. Architecture & Application URLs

| Component | Namespace | Access / Service Endpoint | Notes |
|---|---|---|---|
| **Frontend (React + Nginx)** | `bookstore` | `http://127.0.0.1:8088` (port-forward) / `NodePort 30088` / Ingress (`bookstore.local`) | Multi-stage Docker build (`nginx:1.27-alpine`), 2 replicas |
| **Backend API (Node.js/Express)** | `bookstore` | `http://backend.bookstore.svc.cluster.local:3000` (ClusterIP) | Non-root `node:20-alpine`, `/health`, `/metrics`, `/api/books`, `/api/orders` |
| **PostgreSQL 16** | `bookstore` | `db.bookstore.svc.cluster.local:5432` (ClusterIP) | Persistent data stored via `postgres-pvc` (`1Gi`) |
| **Prometheus** | `monitoring` | `http://127.0.0.1:9090` (port-forward) / `NodePort 30090` | Scrapes `bookstore-backend`, `kube-state-metrics`, and `kubelet/cadvisor` |
| **Grafana** | `monitoring` | `http://127.0.0.1:3000` (port-forward) / `NodePort 30030` | Credentials: `admin` / `admin`; Dashboard: **Online Bookstore Monitoring** |

---

## 2. Q1 Setup & Verification Steps (Docker + Kubernetes)

### Part A: Build & Push Images
```bash
# Ensure local registry is running at localhost:5000
docker build -t localhost:5000/bookstore-backend:1.0.0 ./backend
docker build -t localhost:5000/bookstore-frontend:1.0.0 ./frontend
docker push localhost:5000/bookstore-backend:1.0.0
docker push localhost:5000/bookstore-frontend:1.0.0
```

### Part B: Deploy to Kubernetes (`bookstore` namespace)
```bash
# Load images into Kind cluster if using Kind
kind load docker-image localhost:5000/bookstore-backend:1.0.0 localhost:5000/bookstore-frontend:1.0.0 --name ssed-cluster

# Apply manifests in ./k8s
kubectl apply -f ./k8s

# Verify Pods, Services, and PVC
kubectl get pods -n bookstore -o wide
kubectl get svc -n bookstore
kubectl get pvc -n bookstore

# Port-forward frontend and test APIs
kubectl port-forward -n bookstore svc/frontend 8088:80
curl http://127.0.0.1:8088/health
curl http://127.0.0.1:8088/api/books
curl -X POST http://127.0.0.1:8088/api/orders -H "Content-Type: application/json" -d '{"bookIds":[1]}'
```

---

## 3. Q2 Setup & Verification Steps (Prometheus & Grafana)

### Deploy Monitoring Stack (`monitoring` namespace)
```bash
kubectl apply -f ./monitoring
kubectl get pods,svc -n monitoring

# Port-forward Prometheus and Grafana
kubectl port-forward -n monitoring svc/prometheus 9090:9090
kubectl port-forward -n monitoring svc/grafana 3000:3000
```

### PromQL Queries & Explanations
1. **HTTP Request Rate:**
   ```promql
   sum(rate(http_requests_total[5m]))
   ```
   Computes total per-second HTTP request throughput across all backend Pods averaged over a 5-minute window.
2. **HTTP Requests Grouped by Status Code:**
   ```promql
   sum by (status_code) (http_requests_total)
   ```
   Aggregates cumulative HTTP requests partitioned by `status_code` (`200`, `201`, `500`, etc.) to track success vs. error counts.
3. **Container CPU Usage in `bookstore` Namespace:**
   ```promql
   sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
   ```
   Measures total CPU cores consumed per second by application containers in `bookstore` while filtering out Kubernetes pause (`POD`) containers.

### Grafana Dashboard & Alert Rule
- **Dashboard Export:** [grafana/online-bookstore-monitoring.json](./grafana/online-bookstore-monitoring.json)
- **Alert Rule Export:** [grafana/alert-rule.json](./grafana/alert-rule.json)
- **Alert Rule:** `High HTTP 5xx Error Rate (>5%)` evaluates every `10s` for `2m` (`$A > 5 && $B > 0.01`), combining the 5xx error percentage with a minimum-traffic threshold (`> 0.01 req/s`) to prevent false positives during idle periods.
- **Controlled Incident Simulation:** Calling `/api/simulate-error` generates HTTP `500` responses so the error rate exceeds 5%, transitioning the alert from `Normal` → `Pending` → `Firing`.

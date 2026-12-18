# Architecture — Online Bookstore (SSED Set A)

## Application Data Flow

```mermaid
flowchart LR
    U["Browser / User"] -->|"HTTP :8080 (port-forward / NodePort :30088)"| FE["Frontend Pod (Nginx + React/Vite)"]
    FE -->|"Static assets /"| FE
    FE -->|"Proxy /api/* & /health & /metrics -> backend:3000"| BE["Backend Pods (Node.js + Express, 2 replicas)"]
    BE -->|"PostgreSQL TCP :5432 (db.bookstore.svc.cluster.local)"| DB["PostgreSQL Pod (postgres:16-alpine)"]
    DB -->|"RWO Mount /var/lib/postgresql/data"| PVC["PersistentVolumeClaim (postgres-pvc, 1Gi)"]
```

## Monitoring & Alerting Flow

```mermaid
flowchart LR
    BE["Backend Pods (/metrics)"] -->|"Scrape every 15s (K8s Pod SD, bookstore ns)"| PROM["Prometheus (monitoring ns)"]
    CAD["Kubelet cAdvisor (/metrics/cadvisor)"] -->|"Scrape every 15s (K8s Node SD)"| PROM
    KSM["kube-state-metrics (:8080)"] -->|"Scrape every 15s"| PROM
    PROM -->|"Datasource http://prometheus.monitoring.svc.cluster.local:9090"| GRAF["Grafana (monitoring ns)"]
    GRAF -->|"4 Dashboard Panels + OnlineBookstoreHighHTTP5xxRate Alert (for 2m)"| OP["Operator / Exam Verification"]
```

## Design Highlights

- **Same-Origin Frontend API:** React uses relative `/api/...` URLs (`VITE_API_URL=""`), eliminating hardcoded `localhost:3000` in browser requests. Nginx reverse-proxies `/api/` to `http://backend:3000/api/` inside the Kubernetes cluster.
- **Kubernetes Service DNS:** Backend connects to PostgreSQL via `db.bookstore.svc.cluster.local:5432`, configured through `ConfigMap` (`bookstore-config`) and `Secret` (`bookstore-secret`).
- **Database Persistence:** PostgreSQL mounts `postgres-pvc` (`1Gi`, `standard` StorageClass) with `PGDATA=/var/lib/postgresql/data/pgdata` so book records survive Pod replacement.
- **Observability:** `prom-client` exposes `http_requests_total` (`method`, `route`, `status_code`) and Node.js process metrics on `/metrics`. Prometheus scrapes the `bookstore` namespace, node cAdvisor, and `kube-state-metrics`; Grafana renders the `Online Bookstore Monitoring` dashboard and evaluates `OnlineBookstoreHighHTTP5xxRate`.

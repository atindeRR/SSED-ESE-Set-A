# Online Bookstore — SET A (SSED AI316B)

Fullstack Online Bookstore (React + Vite, Node.js + Express, PostgreSQL) containerized with Docker, deployed to Kubernetes (Kind), and monitored with Prometheus, `kube-state-metrics`, and Grafana.

## Live Local URLs (Kind NodePort)

- **Frontend (Online Bookstore):** http://127.0.0.1:30080
- **Backend Metrics (via Nginx proxy):** http://127.0.0.1:30080/metrics
- **Prometheus:** http://127.0.0.1:30090
- **Grafana:** http://127.0.0.1:30300

## Quick Start & Reproduction

### 1. Build, Push & Load Docker Images
```bash
docker build -t adityashukla139/online-bookstore-backend:1.0.0 ./backend
docker build --network=host -t adityashukla139/online-bookstore-frontend:1.0.0 ./frontend
docker push adityashukla139/online-bookstore-backend:1.0.0
docker push adityashukla139/online-bookstore-frontend:1.0.0
kind load docker-image adityashukla139/online-bookstore-backend:1.0.0 --name bookstore
kind load docker-image adityashukla139/online-bookstore-frontend:1.0.0 --name bookstore
```

### 2. Deploy Bookstore to Kubernetes (`bookstore` namespace)
```bash
kubectl apply -f ./k8s/00-namespace.yaml
kubectl create secret generic bookstore-secret -n bookstore \
  --from-literal=POSTGRES_USER=bookstore \
  --from-literal=POSTGRES_PASSWORD=<your-password>
kubectl apply -f ./k8s/
```

### 3. Deploy Monitoring (`monitoring` namespace)
```bash
kubectl apply -f ./monitoring/prometheus-k8s.yaml
kubectl create configmap prometheus-config -n monitoring --from-file=prometheus.yml=./prometheus/prometheus.yml
kubectl apply -f ./monitoring/kube-state-metrics.yaml
kubectl create secret generic grafana-admin-secret -n monitoring \
  --from-literal=GF_SECURITY_ADMIN_USER=admin \
  --from-literal=GF_SECURITY_ADMIN_PASSWORD=<your-grafana-password>
kubectl create configmap grafana-dashboards -n monitoring --from-file=online-bookstore-monitoring.json=./monitoring/grafana-dashboard.json
kubectl apply -f ./monitoring/grafana-k8s.yaml
```

### 4. Verify Everything
```bash
bash ./verify-set-a.sh
```

See [PRACTICAL-REPORT.md](file:///c:/Users/shukl/OneDrive/Desktop/DevOps-EndSem/PRACTICAL-REPORT.md) for full details, PromQL queries, and verification results.

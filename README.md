# SSED-ESE-Set-A: Online Bookstore — Kubernetes Deployment & Monitoring

## Student Details
- **Name:** Pawan Kumar Agrahari
- **University Roll Number:** 2400291520168
- **University Registration Number:** 202401100300169
- **Branch & Section:** B.Tech CSE (AI) - C
- **Repository:** https://github.com/Pawan-Kumar-Agrahari/SSED-ESE-Set-A

## Application URLs & Services
All resources are deployed in the `bookstore` Kubernetes namespace.

| Service | Type | Port / NodePort | Local / Port-Forward URL |
| :--- | :--- | :--- | :--- |
| **Frontend (React + Vite)** | NodePort | `80:30080` | `http://localhost:30080` |
| **Backend (Node.js/Express)** | ClusterIP | `3000` | `http://backend.bookstore.svc.cluster.local:3000` |
| **PostgreSQL Database** | ClusterIP | `5432` | `postgres.bookstore.svc.cluster.local:5432` |
| **Prometheus** | NodePort | `9090:30090` | `http://localhost:9090` |
| **Grafana** | NodePort | `3000:30300` | `http://localhost:3000` |

**Backend API Endpoints:** `/api/books`, `/api/orders`, `/health`, `/metrics`

## Q1: Containerization & Kubernetes Deployment
- Built and pushed multi-stage React/Vite frontend (`frontend/Dockerfile`) and Node.js backend (`backend/Dockerfile`) Docker images.
- Deployed Namespace, ConfigMap, Secret, PostgreSQL PVC, PostgreSQL, Backend, and Frontend manifests (`k8s/00-namespace.yaml` to `k8s/06-frontend.yaml`).
- Verified all pods (`frontend`, `backend`, `postgres`) are `Running` (`1/1 Ready`), PVC is `Bound`, and the frontend loads books and submits demo orders.

## Q2: Monitoring, Dashboarding & Alerting
- Deployed Prometheus (`k8s/09-prometheus.yaml`) and Grafana (`k8s/10-grafana.yaml`) in the `bookstore` namespace.
- Verified Prometheus target `bookstore-backend` (`backend.bookstore.svc.cluster.local:3000/metrics`) is **UP**.
- Executed PromQL queries for HTTP request rate, HTTP requests by status code, backend CPU usage, and backend memory usage.
- Created the 4-panel **Online Bookstore Monitoring** dashboard in Grafana.
- Configured the **High Backend Memory** alert rule (`> 50 MB`) in `Alerts > bookstore-alerts` and verified it live in the **Firing** state.

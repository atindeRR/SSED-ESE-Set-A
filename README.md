# Online Bookstore — ESE Practical Exam (Set A | AI316B)

Complete containerization, Kubernetes deployment, and Prometheus/Grafana monitoring solution for the **Online Bookstore** application.

## Submission Metadata

| Field | Details |
| :--- | :--- |
| **Student Name** | `[OM PRAKASH KANNAUJIYA]` |
| **Roll Number** | `[202401100300165]` |
| **Course / Exam** | AI316B — SSED ESE Practical Exam (Set A) |
| **GitHub Fork** | `om4789/SSED-ESE-Set-A` (PR to `atindeRR/SSED-ESE-Set-A`) |
| **Docker Hub Images** | `om4789/bookstore-backend:1.0`, `om4789/bookstore-frontend:1.0` |
| **Kubernetes Namespace** | `bookstore` (Node: `desktop-control-plane`) |
| **Monitoring Stack** | Prometheus (`:9090`) & Grafana (`:3000`) |

---

## Q1 — Containerization & Kubernetes Deployment

### Part A: Docker Images
Built and pushed container images under the `om4789` Docker Hub namespace:
- `om4789/bookstore-backend:1.0` (Node.js / Express REST API + `/metrics`)
- `om4789/bookstore-frontend:1.0` (React UI)

### Part B: Kubernetes Manifests (`k8s/`)
Deployed into the `bookstore` namespace:
- **PostgreSQL:** `postgres-pvc` (PersistentVolumeClaim), `bookstore-secret`, `postgres` Deployment, and `postgres-service` (ClusterIP).
- **Backend:** `backend` Deployment (`om4789/bookstore-backend:1.0`) exposing `/api/books` and `/metrics`.
- **Frontend:** `frontend` Deployment (`om4789/bookstore-frontend:1.0`) exposed via NodePort (`30080`) / port-forward (`8080`).
- **Monitoring:** Prometheus (`:9090`) and Grafana (`:3000`).

### Verification Commands
```powershell
kubectl get pods -n bookstore
kubectl get svc -n bookstore
kubectl get pvc -n bookstore
curl.exe -s http://localhost:5000/api/books
curl.exe -s http://localhost:5000/metrics | findstr http_requests_total

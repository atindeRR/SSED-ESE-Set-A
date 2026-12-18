# Online Bookstore — Kubernetes Deployment & Monitoring (SSED-ESE Set A)

- **Student Name:** Shobhit Tripathi
- **Reg. No.** 202401100300237
- **Course:** Software Systems Engineering & DevOps (AI316B)

---

## 1. Containerization & Docker Images (Q1 Part A)

- **Frontend (React + Vite, multi-stage Nginx build):** `shobhit1605/bookstore-frontend:latest`
- **Backend (Node.js/Express REST API):** `[your-dockerhub-username]/bookstore-backend:latest`
- **Database:** `postgres:15-alpine`

Backend receives its PostgreSQL connection parameters via Kubernetes `ConfigMap` and `Secret` environment variables.

---

## 2. Kubernetes Deployment (Q1 Part B)

All manifests are located in the `k8s/` directory and deployed in the `bookstore` namespace.

### Deploy Application
```bash
kubectl apply -f k8s/

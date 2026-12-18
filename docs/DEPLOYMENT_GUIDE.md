# Deployment Guide — Online Bookstore (Q1)

This guide documents every step to build, push, deploy, and verify the Online Bookstore application on Kubernetes.

---

## 1. Prerequisites

- **Docker Desktop** (Engine `29.9.3` with WSL 2 and built-in `kind` Kubernetes `v1.36.1`, context `docker-desktop`)
- **kubectl** (`v1.36.1`)
- **Node.js** (`v24.15.0`) and **npm** (`11.12.1`)
- **Docker Hub account** (`mukesh9555`) logged in via `docker login`

---

## 2. Docker Image Build & Push

### Build Images

```powershell
docker build -t mukesh9555/bookstore-backend:v1 ./backend
docker build -t mukesh9555/bookstore-frontend:v1 ./frontend
```

- **Backend Dockerfile**: [`backend/Dockerfile`](../backend/Dockerfile) (Node 20 Alpine, production `npm ci --omit=dev`, non-root `appuser`, port `3000`).
- **Frontend Dockerfile**: [`frontend/Dockerfile`](../frontend/Dockerfile) (multi-stage Node 20 Alpine Vite build + Nginx 1.27 Alpine runtime, SPA fallback + `/api/` & `/metrics` reverse proxy in [`frontend/nginx.conf`](../frontend/nginx.conf)).

### Push to Docker Hub

```powershell
docker login
docker push mukesh9555/bookstore-backend:v1
docker push mukesh9555/bookstore-frontend:v1
```

- **Backend Image**: `docker.io/mukesh9555/bookstore-backend:v1` (`https://hub.docker.com/r/mukesh9555/bookstore-backend`)
- **Frontend Image**: `docker.io/mukesh9555/bookstore-frontend:v1` (`https://hub.docker.com/r/mukesh9555/bookstore-frontend`)

### Optional Local Docker Compose Verification

```powershell
docker compose up -d --build
curl.exe http://localhost:3000/health
curl.exe http://localhost:8080/api/books
docker compose down
```

---

## 3. Kubernetes Deployment

### Step 1: Create Namespace & ConfigMap

```powershell
kubectl apply -f k8s/00-namespace.yaml
kubectl apply -f k8s/01-configmap.yaml
```

### Step 2: Create Kubernetes Secret (Local Only — Never Commit Real Credentials)

Use [`k8s/secret.example.yaml`](../k8s/secret.example.yaml) as reference and create the live Secret via `kubectl`:

```powershell
kubectl create secret generic postgres-secret -n bookstore `
  --from-literal=POSTGRES_USER=bookstore `
  --from-literal=POSTGRES_PASSWORD='<your-local-password>' `
  --dry-run=client -o yaml | kubectl apply -f -
```

### Step 3: Deploy PostgreSQL PVC, Database, Backend, Frontend, Ingress & HPA

```powershell
kubectl apply -f k8s/03-database-pvc.yaml
kubectl apply -f k8s/04-database.yaml
kubectl apply -f k8s/05-backend.yaml
kubectl apply -f k8s/06-frontend.yaml
kubectl apply -f k8s/07-ingress.yaml
kubectl apply -f k8s/08-hpa.yaml
```

### Step 4: Wait for Rollouts

```powershell
kubectl rollout status deployment/postgres -n bookstore --timeout=180s
kubectl rollout status deployment/backend -n bookstore --timeout=180s
kubectl rollout status deployment/frontend -n bookstore --timeout=180s
```

---

## 4. Verification

```powershell
kubectl get pods -n bookstore
kubectl get svc -n bookstore
kubectl get pvc -n bookstore
kubectl get deployments -n bookstore
```

### Expose Frontend Locally

Because Docker Desktop `kind` runs inside a container network without an ingress controller pre-installed, forward the `frontend` service locally:

```powershell
kubectl port-forward -n bookstore svc/frontend 8080:80
```

Access the application at `http://localhost:8080`.

### Verify APIs

```powershell
# Health check
curl.exe http://localhost:8080/health

# Book catalogue
curl.exe http://localhost:8080/api/books

# Demo order submission
Invoke-RestMethod -Method Post -Uri http://localhost:8080/api/orders -ContentType "application/json" -Body '{"bookIds":[1]}'

# Prometheus metrics
curl.exe http://localhost:8080/metrics
```

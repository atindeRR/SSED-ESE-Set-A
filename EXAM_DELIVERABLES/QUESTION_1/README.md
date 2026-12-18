# Question 1 — Containerization and Kubernetes Deployment of the Online Bookstore (50 Marks)

## 1. Implementation Summary

### Part A — Docker Containerization (10 Marks)
- **Backend Dockerfile ([backend/Dockerfile](../../backend/Dockerfile))**: Two-stage optimized build on pinned `node:20-alpine`, installs production dependencies only (`npm install --omit=dev`), runs as non-root `USER node`, exposes port `3000`, includes `/health` container `HEALTHCHECK`, and reads PostgreSQL connection settings via environment variables (`DATABASE_URL` with fallback to `POSTGRES_HOST`/`POSTGRES_PORT`/`POSTGRES_DB`/`POSTGRES_USER`/`POSTGRES_PASSWORD`).
- **Frontend Dockerfile ([frontend/Dockerfile](../../frontend/Dockerfile))**: Multi-stage build using `node:20-alpine` (`npm run build` with `ARG VITE_API_URL=""`) copied into minimal `nginx:1.27-alpine` runtime serving `/usr/share/nginx/html` with reverse proxy rules in `frontend/nginx.conf` (`/api/`, `/health`, `/metrics` -> `http://backend:3000` with `Host`, `X-Real-IP`, `X-Forwarded-For`, and `X-Forwarded-Proto` headers).
- **Published Docker Hub Images**:
  - Backend: `chaudharymayank2544/bookstore-backend:1.0.0` (219 MB) — https://hub.docker.com/r/chaudharymayank2544/bookstore-backend
    - OCI Manifest Digest: `sha256:39269198296c76319cff7dae5fb353e90e8d4978876e64660ff8e8dccb2093bc`
  - Frontend: `chaudharymayank2544/bookstore-frontend:1.0.0` (73.8 MB) — https://hub.docker.com/r/chaudharymayank2544/bookstore-frontend
    - OCI Manifest Digest: `sha256:9900876d6c620860b9c9c4aa7f9c625ba9c68073e621ad161fda3a9f3448e429`

### Part B — Kubernetes Deployment (30 Marks)
All manifests reside in `k8s/` (and mirrored in `EXAM_DELIVERABLES/QUESTION_1/k8s/`):
1. `00-namespace.yaml` — Namespace `bookstore`.
2. `01-configmap.yaml` — ConfigMap `bookstore-config` (`POSTGRES_HOST=postgres.bookstore.svc.cluster.local`, `POSTGRES_PORT=5432`, `POSTGRES_DB=bookstore`, `PORT=3000`, `NODE_ENV=production`).
3. `02-secret.yaml` — Secret `bookstore-secret` (`POSTGRES_USER`, `POSTGRES_PASSWORD`, base64-encoded demo values).
4. `03-database-pvc.yaml` — PersistentVolumeClaim `postgres-pvc` (`1Gi`, `ReadWriteOnce`, dynamically `Bound` via `standard` StorageClass).
5. `04-database.yaml` — `postgres` Deployment (`postgres:16-alpine`, `Recreate` strategy, PVC mounted at `/var/lib/postgresql/data` with `PGDATA=/var/lib/postgresql/data/pgdata`, `pg_isready` probes) + `ClusterIP` Service `postgres:5432`.
6. `05-backend.yaml` — `backend` Deployment (`replicas: 2`, ConfigMap + Secret env injection, `DATABASE_URL` assembled via Kubernetes dependent env interpolation using Service DNS `postgres.bookstore.svc.cluster.local`, CPU/memory requests & limits, HTTP `/health` readiness & liveness probes, Prometheus scrape annotations) + `ClusterIP` Service `backend:3000`.
7. `06-frontend.yaml` — `frontend` Deployment (`replicas: 2`, CPU/memory requests & limits, HTTP `/` readiness & liveness probes) + `NodePort` Service `frontend` (`80:30080/TCP`).
8. `07-ingress.yaml` — Ingress `bookstore-ingress` (`networking.k8s.io/v1`, `ingressClassName: nginx`, host `bookstore.local`, routing `/api` -> `backend:3000` and `/` -> `frontend:80`).
9. `08-hpa.yaml` — HorizontalPodAutoscaler `backend-hpa` (`autoscaling/v2`, `minReplicas: 2`, `maxReplicas: 5`, target CPU 70%).

## 2. Execution Commands

```powershell
# Build & tag images
docker build -t chaudharymayank2544/bookstore-backend:1.0.0 ./backend
docker build --build-arg VITE_API_URL="" -t chaudharymayank2544/bookstore-frontend:1.0.0 ./frontend

# Push images to Docker Hub
docker push chaudharymayank2544/bookstore-backend:1.0.0
docker push chaudharymayank2544/bookstore-frontend:1.0.0

# Create local kind cluster with NodePort host mappings (30080, 30090, 30030)
kind create cluster --config ./kind-config.yaml

# Deploy all Q1 Kubernetes manifests
kubectl apply -f ./k8s/

# Verify resources
kubectl get pods,svc,pvc,cm,secret,ingress,hpa -n bookstore
```

## 3. Application URLs & Live Verification Evidence

- **Frontend UI (NodePort):** `http://localhost:30080`
- **Health Endpoint:** `http://localhost:30080/health` -> `{"status":"ok","database":"connected"}`
- **Book Catalogue API:** `http://localhost:30080/api/books` -> Returns 4 seeded PostgreSQL books
- **Demo Order API:** `POST http://localhost:30080/api/orders` -> `{"message":"Demo order accepted","bookIds":[1,2],"orderId":"ORD-..."}`
- **Full Captured Command Output:** See `evidence/q1-live-verification.txt`.

## 4. Troubleshooting Notes
- **Frontend API base URL:** Starter `frontend/src/main.jsx` used `import.meta.env.VITE_API_URL || 'http://localhost:3000'`, which fell back to `localhost:3000` even when `VITE_API_URL=""`. Fixed to check `!== undefined` so Nginx reverse-proxies relative `/api/*` requests directly to Kubernetes Service `backend:3000`.
- **PostgreSQL `PGDATA` subdirectory:** Mounted PVC at `/var/lib/postgresql/data` with `PGDATA=/var/lib/postgresql/data/pgdata` to avoid `initdb` failing on `lost+found` directories in PersistentVolumes.
- **Cold-start DB race:** Added retry loop in `backend/src/server.js` (`initDb`) so backend pods connect smoothly while PostgreSQL finishes initialization.

# Q1 Part B Verification Evidence — Kubernetes Deployment (Minikube)

## 1. Deployed Kubernetes Manifests (`k8s/`)

- `k8s/00-namespace.yaml`: Namespace `bookstore`
- `k8s/01-configmap.yaml`: ConfigMap `bookstore-config` (`DB_HOST=postgres.bookstore.svc.cluster.local`, `DB_PORT=5432`, `POSTGRES_DB=bookstore`, `PORT=3000`)
- `k8s/02-secret.yaml`: Secret `bookstore-secret` (`POSTGRES_USER`, `POSTGRES_PASSWORD` demo placeholder)
- `k8s/03-database-pvc.yaml`: PersistentVolumeClaim `postgres-pvc` (`1Gi`, `ReadWriteOnce`, `storageClassName: standard`)
- `k8s/04-database.yaml`: PostgreSQL Deployment (`postgres:16-alpine`, `PGDATA=/var/lib/postgresql/data/pgdata`) + ClusterIP Service `postgres:5432`
- `k8s/05-backend.yaml`: Backend Deployment (`shikhar147/bookstore-backend:1.0`, CPU/memory requests & limits, `/health` readiness & liveness probes, `DATABASE_URL` using Kubernetes Service DNS) + ClusterIP Service `backend:3000`
- `k8s/06-frontend.yaml`: Frontend Deployment (`shikhar147/bookstore-frontend:1.0`, CPU/memory requests & limits) + NodePort Service `frontend` (`80:30080/TCP`)

## 2. Cluster Resource Status (`kubectl get pods,deployments,svc,pvc -n bookstore`)

```text
NAME                            READY   STATUS    RESTARTS   AGE     IP           NODE
pod/backend-79454756c8-fvg68    1/1     Running   0          46s     10.244.0.7   minikube
pod/frontend-658997756c-mtf5c   1/1     Running   0          14s     10.244.0.8   minikube
pod/postgres-5799ddb498-tk7mv   1/1     Running   0          3m10s   10.244.0.4   minikube

NAME                       READY   UP-TO-DATE   AVAILABLE   IMAGES
deployment.apps/backend    1/1     1            1           shikhar147/bookstore-backend:1.0
deployment.apps/frontend   1/1     1            1           shikhar147/bookstore-frontend:1.0
deployment.apps/postgres   1/1     1            1           postgres:16-alpine

NAME               TYPE        CLUSTER-IP       EXTERNAL-IP   PORT(S)
service/backend    ClusterIP   10.108.201.248   <none>        3000/TCP
service/frontend   NodePort    10.111.54.201    <none>        80:30080/TCP
service/postgres   ClusterIP   10.98.119.138    <none>        5432/TCP

NAME                                 STATUS   VOLUME                                     CAPACITY   ACCESS MODES   STORAGECLASS
persistentvolumeclaim/postgres-pvc   Bound    pvc-f2a71bbd-07f5-46ea-b134-0720927d047b   1Gi        RWO            standard
```

> Troubleshooting note: Initial image pulls from Minikube encountered Docker Hub anonymous pull rate-limiting (`429 Too Many Requests`), resolved by loading the already-built local images (`shikhar147/bookstore-backend:1.0`, `shikhar147/bookstore-frontend:1.0`, and `postgres:16-alpine`) into Minikube (`minikube image load`) with `imagePullPolicy: IfNotPresent`.

## 3. Frontend Access URL & End-to-End Verification

Because Minikube uses the Docker driver on Windows, NodePort `30080` is exposed to the Windows host via:

```powershell
minikube service frontend -n bookstore --url
```

- **Working Frontend URL (active tunnel):** `http://127.0.0.1:7207` (NodePort `30080` in cluster)
- **Frontend UI (`GET http://127.0.0.1:7207/`):** Returned HTTP 200 serving `/assets/index-Br_DyJ41.js`.
- **Book Catalogue (`GET http://127.0.0.1:7207/api/books`):** Returned HTTP 200 with 2 seeded PostgreSQL rows (`The Kubernetes Book`, `Designing Data-Intensive Applications`).
- **Demo Order (`POST http://127.0.0.1:7207/api/orders`):** Returned HTTP 201 (`{"message":"Demo order accepted","bookIds":[1],"orderId":"ORD-1797569031405"}`).
- **Backend Health & Service DNS (`kubectl exec`):**
  - `postgres.bookstore.svc.cluster.local` resolved to `10.98.119.138` (`service/postgres`).
  - `http://127.0.0.1:3000/health` returned `{"status":"ok"}`.
  - `/metrics` showed live probe & API traffic counters (`GET /health` 200: 24, `GET /api/books` 200: 2, `POST /api/orders` 201: 1).

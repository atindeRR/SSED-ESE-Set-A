# Q1 End-to-End Verification Report (Online Bookstore)

- **Student:** Shreya Mittal (Roll Number: 240)
- **Cluster:** Minikube `v1.39.0` (Kubernetes `v1.37.0`, WSL2 Docker driver)
- **Namespace:** `bookstore`
- **Verification Date:** 2026-12-18

---

## Test 1 — Kubernetes Status

All resources in the `bookstore` namespace are healthy and ready:

- **Namespace:** `bookstore` (`Active`)
- **Pods (`kubectl get pods -n bookstore -o wide`):**
  - `postgres-844bff8ccf-wjtss`: `1/1 Running` (`RESTARTS: 0`)
  - `backend-77f9df5654-c8s4c`: `1/1 Running` (`RESTARTS: 0`)
  - `frontend-55bc4b698b-88jlj`: `1/1 Running` (`RESTARTS: 0`)
- **Deployments (`kubectl get deployments -n bookstore`):**
  - `postgres`: `1/1 READY`, `1 UP-TO-DATE`, `1 AVAILABLE`
  - `backend`: `1/1 READY`, `1 UP-TO-DATE`, `1 AVAILABLE`
  - `frontend`: `1/1 READY`, `1 UP-TO-DATE`, `1 AVAILABLE`
- **Services & Endpoints (`kubectl get svc,endpoints -n bookstore`):**
  - `postgres` (`ClusterIP`, `5432/TCP`) -> `10.244.0.9:5432` (updated to new Pod IP after restart)
  - `backend` (`ClusterIP`, `3000/TCP`) -> `10.244.0.10:3000`
  - `frontend` (`NodePort`, `80:30085/TCP`) -> `10.244.0.11:8080`
- **PVC (`kubectl get pvc -n bookstore`):**
  - `postgres-pvc`: `Bound` (`pvc-59d90339-68de-4d21-b29b-418314a4bb38`, `1Gi`, `RWO`, `standard`)

**Result:** **PASS**

---

## Test 2 — Health Probes & Resilience

- **Backend Probe Configuration (`kubectl describe pod -n bookstore -l app=backend`):**
  - `Liveness`: `http-get http://:3000/health delay=15s timeout=3s period=10s #success=1 #failure=3`
  - `Readiness`: `http-get http://:3000/health delay=5s timeout=3s period=5s #success=1 #failure=3`
- **HTTP Probe Verification (`GET /health` via frontend Nginx proxy):**
  - Response: `{"status":"ok","database":"connected"}` (HTTP `200`)
- **Restart Stability:**
  - `backend-77f9df5654-c8s4c` maintained `RESTARTS: 0` even across a forced PostgreSQL Pod deletion/restart (handled `pg.Pool` idle client error gracefully without crashing).

**Result:** **PASS**

---

## Test 3 — Frontend Accessibility

- Accessed via `kubectl port-forward -n bookstore svc/frontend 18085:80` (mapped to `frontend` NodePort Service `80:30085/TCP`):
  - `GET http://127.0.0.1:18085/` -> HTTP `200`
  - `GET http://127.0.0.1:18085/api/books` -> HTTP `200`, returning all 4 seeded books (`The Kubernetes Book`, `Designing Data-Intensive Applications`, `Site Reliability Engineering`, `Prometheus: Up & Running`).
  - No frontend-to-backend connection errors.

**Result:** **PASS**

---

## Test 4 — Order Placement

- **Request:** `POST http://127.0.0.1:18085/api/orders` with `{"bookIds":[2,4]}` through frontend Nginx proxy -> `backend:3000` -> `postgres:5432`
- **HTTP Response (`201`):**
  - `orderId`: `ORD-1797570978585-631`
  - `totalAmount`: `81` (`45.00 + 36.00`)
  - `status`: `CONFIRMED`
- **Database Verification (`psql`):**
  - Confirmed row `id=2`, `order_code='ORD-1797570978585-631'`, `total_amount=81.00`, `status='CONFIRMED'` stored in PostgreSQL `orders` table (alongside prior order `id=1`, `ORD-1797570818352-458`, `69.49`).

**Result:** **PASS**

---

## Test 5 — PostgreSQL PVC Persistence

- **Action:** Deleted PostgreSQL Pod (`kubectl delete pod -n bookstore -l app=postgres`) while retaining `postgres-pvc` (`Bound` on `standard` StorageClass).
- **Rollout:** New Pod `postgres-844bff8ccf-wjtss` reached `1/1 Running` (`RESTARTS: 0`). Backend Pod `backend-77f9df5654-c8s4c` remained `1/1 Running` (`RESTARTS: 0`).
- **Verification after restart:**
  - `GET http://127.0.0.1:18085/api/orders` -> HTTP `200`, returning both `ORD-1797570978585-631` (`$81`) and `ORD-1797570818352-458` (`$69.49`).
  - `psql` inside `postgres-844bff8ccf-wjtss` confirmed both rows remained intact in `orders`.

**Result:** **PASS**

---

## Test 6 — Resource Requests and Limits

Verified directly on live Deployments (`kubectl get deployments -n bookstore -o custom-columns=...`):

| Deployment | Container | CPU Request | Memory Request | CPU Limit | Memory Limit |
|---|---|---:|---:|---:|---:|
| `backend` | `backend` | `100m` | `128Mi` | `300m` | `256Mi` |
| `frontend` | `frontend` | `50m` | `64Mi` | `200m` | `128Mi` |
| `postgres` | `postgres` | `100m` | `128Mi` | `300m` | `384Mi` |

**Result:** **PASS**

---

## Test 7 — Docker Images & Registry Status

- **Local Docker Images (`docker image ls "shreyamittal28/*"`):**
  - `shreyamittal28/bookstore-frontend:v1` (`490f0b40fdb1`, `73.9MB` disk / `21MB` content)
  - `shreyamittal28/bookstore-backend:v1` (`f3eaeb2ceb7a`, `268MB` disk / `66.2MB` content) — loaded in Minikube (`minikube image load`).
- **Docker Hub Manifest Inspection:**
  - `shreyamittal28/bookstore-frontend:v1`: **Verified on Docker Hub** (`sha256:f55200199e57f28604c7dfec66194981dab7c7263a1ba80d3cbaa6c7c40510f3`).
  - `shreyamittal28/bookstore-backend:v1`: **Verified on Docker Hub** (index digest `sha256:f3eaeb2ceb7a8bac7b089ffc0d5fe50bfaf0e3391d1896321343b014cdc03a48`, `linux/amd64` manifest digest `sha256:a03b86f1fa5f5c0e53f9954cf316e7d1c0aa0036e6493f9ac0047319e8b6c93d`).

**Result:** **PASS** (Both `bookstore-frontend:v1` and `bookstore-backend:v1` pushed and manifest-verified on Docker Hub)

---

## Q1 50-Mark Audit (Current Evidence-Backed Score)

| Requirement | Max Marks | Verified Status | Marks Supported by Current Evidence | Notes |
|---|---:|---|---:|---|
| Frontend and backend Dockerfiles/builds | 6 | PASS | 6 | Multi-stage unprivileged Nginx frontend & Alpine non-root backend built and tested |
| Image tagging and registry push | 4 | PASS | 4 | Both `bookstore-frontend:v1` and `bookstore-backend:v1` pushed & manifest-verified on Docker Hub |
| Namespace, Deployments and Services | 10 | PASS | 10 | `bookstore` namespace, 3 Deployments, 2 ClusterIP Services, 1 NodePort Service all healthy |
| ConfigMap and Secret | 4 | PASS | 4 | `bookstore-config` & gitignored `.env.k8s` -> `bookstore-db-secret` verified |
| PostgreSQL PVC and persistence | 4 | PASS | 4 | `postgres-pvc` Bound; orders survived PostgreSQL Pod deletion/restart |
| Ingress/NodePort and connectivity | 4 | PASS | 4 | `frontend` NodePort (`80:30085`) + Nginx -> `backend:3000` -> `postgres:5432` verified |
| Resource requests/limits and health probes | 4 | PASS | 4 | CPU/memory requests/limits on all 3 Deployments; `/health` & `pg_isready` probes verified |
| Demonstration and evidence | 4 | PASS | 4 | Live `kubectl`, API, PostgreSQL persistence outputs + `frontend-catalogue.png` saved in `evidence/` |
| Documentation and submission quality | 4 | PARTIAL | 3 | Comprehensive `README.md`, clean Git repo, and PR description ready (PR creation pending user browser/GitHub step) |
| **Total (Currently Verified)** | **50** | — | **49 / 50** | Remaining 1 mark: PR creation (`1` mark) |

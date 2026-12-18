# Q1 Part A Verification Evidence — Docker Containerization & Registry Push

## 1. Docker Hub Images

- **Backend:** `https://hub.docker.com/r/shikhar147/bookstore-backend`
  - Tags: `shikhar147/bookstore-backend:1.0`, `shikhar147/bookstore-backend:latest`
  - Digest: `sha256:6b6e806f47780daeb80744c69ece4305ef8fe5e31f83c2597839c3825bd7044a`
- **Frontend:** `https://hub.docker.com/r/shikhar147/bookstore-frontend`
  - Tags: `shikhar147/bookstore-frontend:1.0`, `shikhar147/bookstore-frontend:latest`
  - Digest: `sha256:e5d0eb0497cf78a7547d1d84a23b41c8d5f738b69db64082af9dd8cc802a626e`

## 2. Running Containers (`docker compose ps`)

```text
NAME                        IMAGE                               COMMAND                  SERVICE    STATUS                   PORTS
ssed-ese-set-a-backend-1    shikhar147/bookstore-backend:1.0    "docker-entrypoint.s…"   backend    Up (healthy)             0.0.0.0:4000->3000/tcp
ssed-ese-set-a-db-1         postgres:16-alpine                  "docker-entrypoint.s…"   db         Up (healthy)             5432/tcp
ssed-ese-set-a-frontend-1   shikhar147/bookstore-frontend:1.0   "/docker-entrypoint.…"   frontend   Up                       0.0.0.0:8080->80/tcp
```

> Note: Host port `4000` maps to backend container port `3000` because TCP ports `2988–3087` are reserved in Windows' excluded port range. Inside Docker Compose, Nginx proxies `/api/` and `/metrics` to `http://backend:3000`.

## 3. Verified Endpoints & Nginx Reverse Proxy

- **Frontend UI (`GET http://localhost:8080/`):** Served Vite production bundle (`/assets/index-Br_DyJ41.js`, verified relative `/api/books` call with no hardcoded `localhost:3000`).
- **Book Catalogue via Nginx (`GET http://localhost:8080/api/books`):** Returned HTTP 200 with 2 seeded PostgreSQL rows (`The Kubernetes Book`, `Designing Data-Intensive Applications`).
- **Demo Order via Nginx (`POST http://localhost:8080/api/orders`):** Returned HTTP 201 (`{"message":"Demo order accepted","bookIds":[1],"orderId":"ORD-1797568029258"}`).
- **Backend Health (`GET http://localhost:4000/health`):** Returned HTTP 200 (`{"status":"ok"}`).
- **Prometheus Metrics via Nginx (`GET http://localhost:8080/metrics`):** Exposed `http_requests_total` (`GET /health` 200, `GET /api/books` 200, `POST /api/orders` 201) and Node.js default metrics.

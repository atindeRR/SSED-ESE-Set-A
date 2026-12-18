# Online Bookstore — SSED ESE Set A

Containerized React/Vite, Node.js/Express and PostgreSQL bookstore for the
SSED (AI316B) Kubernetes deployment and monitoring exercise.

| Submission detail | Value |
|---|---|
| Student name | Akash_24 |
| University roll number | 202401100300024 |
| Docker Hub username | `akashkush24` |
| GitHub fork | https://github.com/akashh-create/SSED-ESE-Set-A |
| Instructor repository | https://github.com/atindeRR/SSED-ESE-Set-A |
| Pull request | [atindeRR/SSED-ESE-Set-A#186](https://github.com/atindeRR/SSED-ESE-Set-A/pull/186) |

## Architecture

Browser → frontend Nginx → backend Service → PostgreSQL Service → PVC.
Prometheus scrapes backend `/metrics`, kubelet/cAdvisor and kube-state-metrics.
Grafana is provisioned with the Prometheus data source, the required dashboard,
and the 5xx alert.

## Repository layout

- `frontend/` — React/Vite application, multi-stage Dockerfile and Nginx proxy.
- `backend/` — Express API, PostgreSQL access and Prometheus instrumentation.
- `k8s/` — bookstore and monitoring namespaces, workload and monitoring manifests.
- `prometheus/prometheus.yml` — Kubernetes, backend and container scrape jobs.
- `monitoring/` — Grafana dashboard export and PromQL reference.
- `scripts/` — image, deployment, port-forward, verification and alert demo tools.
- `evidence/` — populated by `scripts/verify.sh` with real command/API responses.

## Prerequisites

- Docker Desktop (ARM64 or AMD64) with Docker Buildx.
- A working Kubernetes context and `kubectl`; a dynamic storage provisioner is
  needed for the PostgreSQL PVC.
- A Docker Hub account and authentication (`docker login` prompts securely).
- `curl`; `kubectl` access to create workloads and cluster-scoped monitoring RBAC.

A single-node Kind cluster (`bookstore-exam`, Kubernetes v1.37.0) is currently
running on Docker Desktop ARM64. The app and monitoring manifests were deployed
to it and are verified below. The cluster and port-forward processes must remain
running to use the current local URLs.

## Run locally with Docker Compose

```bash
cp .env.example .env
# Set a local-only POSTGRES_PASSWORD in .env.
docker compose up --build
```

The local Compose application is at `http://localhost:8080`; health, books and
metrics are available at `/health`, `/api/books` and `/metrics`. The API is also
published at `http://localhost:13000` by default (override with
`BACKEND_HOST_PORT`). Place a test order with:

```bash
curl -fsS -X POST http://localhost:8080/api/orders \
  -H 'Content-Type: application/json' \
  -d '{"bookIds":[1]}'
```

Stop the local stack with `docker compose down`. The named PostgreSQL volume is
retained; do not remove it to troubleshoot without first preserving its data.

## Build and publish application images

Authenticate to Docker Hub interactively, then set the username and optional
tag. The default script builds multi-platform ARM64 and AMD64 images and pushes
them; `PUSH_IMAGES=false` builds local ARM64 images without pushing.

```bash
docker login
export DOCKERHUB_USERNAME='akashkush24'
export IMAGE_TAG=v1
./scripts/build-and-push.sh
```

Expected Docker Hub image references:

- `docker.io/akashkush24/bookstore-frontend:v1`
- `docker.io/akashkush24/bookstore-backend:v1`

`scripts/deploy.sh` sets the deployment image from `DOCKERHUB_USERNAME` and
`IMAGE_TAG`. Initial Kind validation used locally loaded images; the final
rollout uses the published Docker Hub tags listed above.

## Kubernetes deployment

Set secrets in the current shell; do not commit them. The database Secret is
generated at deploy time, rather than storing credentials in YAML.

```bash
kubectl config current-context
export DOCKERHUB_USERNAME='akashkush24'
export IMAGE_TAG=v1
export POSTGRES_USER=bookstore
export POSTGRES_PASSWORD='<strong-database-password>'
export GRAFANA_ADMIN_PASSWORD='<strong-grafana-password>'
./scripts/deploy.sh
```

The deployment uses namespace `bookstore` and a separate `monitoring` namespace.
PostgreSQL uses the `postgres` ClusterIP Service and a 1Gi ReadWriteOnce PVC.
The backend receives DB host/name/port from `bookstore-config` and user/password
from `bookstore-db`; the server also accepts a `DATABASE_URL` for local use.

Application resource settings:

| Workload | CPU request / limit | Memory request / limit |
|---|---:|---:|
| Backend | 100m / 500m | 128Mi / 256Mi |
| Frontend | 50m / 200m | 64Mi / 128Mi |

Backend startup, readiness and liveness checks call `/health`; it verifies the
database connection. PostgreSQL seeds two books when the `books` table is empty.
The sample order endpoint returns a demo order and does not persist order data.

The frontend Service is NodePort `30080`. For a reliable local URL, use separate
terminals:

```bash
./scripts/port-forward.sh app
./scripts/port-forward.sh prometheus
./scripts/port-forward.sh grafana
```

The current Kind URLs are `http://127.0.0.1:8081`,
`http://127.0.0.1:19090`, and `http://127.0.0.1:3001`. The first two port
forwards use non-default local ports to avoid collisions with this machine's
other local services. Port-forward processes and the cluster must remain
running. Grafana login is `admin`; the generated password is held only in the
Kubernetes Secret `monitoring/grafana-admin` and is not committed. Retrieve it
locally when logging in:

```bash
kubectl get secret grafana-admin -n monitoring \
  -o jsonpath='{.data.password}' | base64 -D
```

## API

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/books` | List seeded/catalogue books |
| GET | `/api/books/:id` | Read a book by ID |
| POST | `/api/books` | Add a book (`title`, `author`, optional `price`) |
| POST | `/api/orders` | Create a non-persistent demo order (`bookIds`) |
| GET | `/health` | Application and PostgreSQL readiness |
| GET | `/metrics` | Prometheus metrics; scrape requests are excluded from HTTP counters |

Example:

```bash
curl -fsS http://localhost:8080/api/books
curl -fsS -X POST http://localhost:8080/api/orders \
  -H 'Content-Type: application/json' -d '{"bookIds":[1]}'
```

## Prometheus and Grafana

Prometheus uses a 15-second scrape interval. The backend is discovered through
the `backend` Service in `bookstore`; the kubelet/cAdvisor job uses the API
server node proxy and requires the included `nodes/proxy` RBAC permission.
`kube-state-metrics` provides Pod readiness metrics.

Run the PromQL queries in [monitoring/promql.md](monitoring/promql.md):

1. `sum(rate(http_requests_total[5m]))` — average HTTP requests per second.
2. `sum by (status_code) (http_requests_total)` — request count by response code.
3. `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))` — CPU cores used by namespace containers.

The provisioned dashboard is named **Online Bookstore Monitoring** and contains
request rate, requests by status, backend container CPU, and ready backend Pod
panels. Its source export is
[monitoring/grafana-dashboard.json](monitoring/grafana-dashboard.json).

The Grafana-managed rule **Bookstore High HTTP 5xx Error Rate** evaluates every
30 seconds, fires above 5% for 2 minutes, and requires at least 20 requests in
the previous 5 minutes. With no qualifying traffic its expression returns no
series and the provisioned no-data state is OK.

For a controlled alert demonstration, first port-forward the app and Prometheus
and check that the target is UP. Then run:

```bash
APP_URL=http://127.0.0.1:8081 ./scripts/generate-traffic.sh
```

The script temporarily enables `/api/demo-error`, sends successful book requests
and 500 responses for 5 minutes, then disables the endpoint even when interrupted.
The endpoint is disabled by default and changes no database data. Allow at least
one 15-second scrape and the configured 2-minute pending duration to observe
Pending/Firing; the 5-minute rolling query may take longer to settle. The
the controlled run produced real 500 responses and crossed the configured
threshold. The Grafana rule details and firing condition are captured in
[evidence/grafana-alert-firing.png](evidence/grafana-alert-firing.png), with the
rule configuration in
[evidence/grafana-alert-configuration.png](evidence/grafana-alert-configuration.png).
The dashboard screenshot
[evidence/grafana-dashboard-panels.png](evidence/grafana-dashboard-panels.png)
shows live data in all four panels, including the 500-status series. After the
run, the demo switch is disabled and `/api/demo-error` returns 404.

## Verification and evidence

With the three port-forwards running, capture real cluster and API outputs:

```bash
./scripts/verify.sh
kubectl get pods,services,pvc -n bookstore -o wide
kubectl get pods,services -n monitoring -o wide
```

`scripts/verify.sh` saves real command/API responses under `evidence/`; the
Kubernetes resource status, PVC, Prometheus targets and PromQL responses are
included. A genuine storefront screenshot is
[evidence/bookstore-home.png](evidence/bookstore-home.png), and the target page
is [evidence/prometheus-targets.png](evidence/prometheus-targets.png).
Screenshots for the three PromQL queries are
[query 1](evidence/promql-query-1.png),
[query 2](evidence/promql-query-2.png), and
[query 3](evidence/promql-query-3.png). The four Grafana dashboard query
responses are [panel 1](evidence/grafana-panel-1-query.json),
[panel 2](evidence/grafana-panel-2-query.json),
[panel 3](evidence/grafana-panel-3-query.json), and
[panel 4](evidence/grafana-panel-4-query.json). Grafana UI evidence includes
the [four populated dashboard panels](evidence/grafana-dashboard-panels.png),
[alert configuration](evidence/grafana-alert-configuration.png), and
[firing condition](evidence/grafana-alert-firing.png). Provisioned dashboard
and alert API responses are [here](evidence/grafana-dashboard-api.json) and
[here](evidence/grafana-alert-rules.json). The criterion-by-criterion audit and
verification limitations are in [final-summary.md](final-summary.md).

## Submission checklist

| Requirement | Status |
|---|---|
| Dockerfiles, Nginx routing and API metrics | PASS: both ARM64 images built and local Compose API verified |
| Docker Hub image tags and push | PASS: multi-platform `v1` tags published under `akashkush24` |
| Kubernetes workloads, services, PVC, probes and limits | PASS: Kind workloads Ready with public application images; PVC Bound |
| Prometheus backend and cAdvisor scraping | PASS: backend, kube-state-metrics and cAdvisor targets UP |
| Grafana dashboard and managed alert | PASS: four-panel dashboard and managed rule provisioned; controlled firing verified |
| Genuine evidence/screenshots | PASS: CLI/API outputs, PromQL screenshots, storefront, populated Grafana panels and alert UI evidence saved |
| Student name and roll number | PASS: included above |
| Push to fork and existing PR | PASS: submission branch pushed; [PR #186](https://github.com/atindeRR/SSED-ESE-Set-A/pull/186) updated without creating or merging a PR |

PostgreSQL uses a Bound PVC; a deliberate delete-and-recreate persistence test
was not performed. The demo order endpoint is intentionally non-persistent.

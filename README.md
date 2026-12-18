# 📚 Online Bookstore on Kubernetes — Deployment & Monitoring

**Ridhima Goyal** · University Roll No. **2400291520197**
SSED (AI316B) — End Semester Examination, **Set A**

This repository contains my solution for the Set A project: containerizing a full-stack **Online Bookstore** (React + Node.js/Express + PostgreSQL), deploying it on **Kubernetes**, and monitoring it with **Prometheus** and **Grafana**, including an alert for HTTP 5xx errors.

> The original problem statement is in the instructor's repository: [atindeRR/SSED-ESE-Set-A](https://github.com/atindeRR/SSED-ESE-Set-A).

---

## Contents

1. [Project at a glance](#project-at-a-glance)
2. [Architecture](#architecture)
3. [Repository structure](#repository-structure)
4. [How to run it](#how-to-run-it)
5. [Q1 — Containerization and Kubernetes deployment](#q1--containerization-and-kubernetes-deployment)
6. [Q2 — Monitoring, dashboard and alerting](#q2--monitoring-dashboard-and-alerting)
7. [Screenshots](#screenshots)
8. [Problems I faced and how I solved them](#problems-i-faced-and-how-i-solved-them)
9. [What I learned](#what-i-learned)

---

## Project at a glance

| | |
|---|---|
| **Application** | Campus Bookstore — browse books, place demo orders |
| **Frontend** | React 18 + Vite, served by nginx |
| **Backend** | Node.js / Express REST API (`/api/books`, `/api/orders`, `/health`, `/metrics`) |
| **Database** | PostgreSQL 16 with a persistent volume |
| **Cluster** | k3d (k3s) on Docker Desktop, Traefik Ingress, `local-path` storage. The manifests also work on Minikube / Kind. |
| **Monitoring** | Prometheus v3, kube-state-metrics, Grafana 13 |
| **Docker images** | [`rids08/bookstore-frontend:1.0`](https://hub.docker.com/r/rids08/bookstore-frontend) · [`rids08/bookstore-backend:1.0`](https://hub.docker.com/r/rids08/bookstore-backend) |

### Application URLs

| Service | URL |
|---|---|
| Bookstore (NodePort) | http://localhost:30080 |
| Bookstore (Ingress) | http://localhost:8080 |
| Books API | http://localhost:30080/api/books |
| Backend metrics | http://localhost:30080/metrics |
| Prometheus | http://localhost:30090 |
| Grafana (`admin` / `admin123`) | http://localhost:30030 → Dashboards → Online Bookstore → **Online Bookstore Monitoring** |

---

## Architecture

```mermaid
flowchart LR
    U([Browser]) -->|Ingress :80 / NodePort :30080| FE

    subgraph bookstore [namespace: bookstore]
        FE["frontend ×2<br/>nginx + React build"] -->|/api → backend:3000| BE["backend ×2<br/>Express API"]
        BE -->|postgres.bookstore.svc.cluster.local:5432| DB[("postgres ×1")]
        DB --- PVC[[PVC 1Gi]]
        CM[/ConfigMap/] -.-> BE
        SEC[/Secret/] -.-> BE
        SEC -.-> DB
        HPA{{HPA 2–5}} -.-> BE
    end

    subgraph monitoring [namespace: monitoring]
        P[Prometheus] -->|scrape /metrics| BE
        P -->|cAdvisor via API server| K[(kubelet)]
        P --> KSM[kube-state-metrics]
        G[Grafana<br/>dashboard + alert] -->|PromQL| P
    end
```

- The browser only talks to the **frontend**. Its nginx serves the React app and forwards `/api/*` to the `backend` Service, so the backend URL is not hard-coded into the JavaScript bundle.
- The **backend** reaches PostgreSQL through the Kubernetes Service DNS name `postgres.bookstore.svc.cluster.local`.
- **Prometheus** discovers every backend Pod automatically and scrapes its `/metrics`. Container CPU/memory comes from cAdvisor, and Pod readiness from kube-state-metrics.
- **Grafana** loads its data source, dashboard and alert rule from files in this repo when it starts, so nothing has to be set up by hand.

---

## Repository structure

```
├── backend/                  Express API, Dockerfile, .dockerignore
├── frontend/                 React/Vite app, multi-stage Dockerfile, nginx.conf
├── k8s/
│   ├── 00-namespace.yaml     bookstore namespace
│   ├── 01-configmap.yaml     DB host/port/name, app port
│   ├── 02-secret.yaml        PostgreSQL username & password
│   ├── 03-database-pvc.yaml  1Gi PersistentVolumeClaim
│   ├── 04-database.yaml      PostgreSQL Deployment + ClusterIP Service
│   ├── 05-backend.yaml       Backend Deployment (probes, limits) + ClusterIP Service
│   ├── 06-frontend.yaml      Frontend Deployment + NodePort Service
│   ├── 07-ingress.yaml       Ingress → frontend
│   ├── 08-hpa.yaml           HorizontalPodAutoscaler for the backend
│   └── monitoring/           Prometheus (+RBAC), kube-state-metrics, Grafana
├── prometheus/prometheus.yml Prometheus scrape configuration
├── grafana/
│   ├── dashboards/online-bookstore.json          Dashboard JSON export
│   └── provisioning/                             Data source, dashboard provider, alert rule
├── scripts/
│   ├── deploy-monitoring.sh   Deploys the monitoring stack
│   ├── generate-traffic.sh    Load generator (optionally with HTTP 500s)
│   └── gen-dashboard.mjs      Builds the dashboard JSON
├── docs/screenshots/          Evidence of deployment and monitoring
└── docker-compose.yml         Local test without Kubernetes
```

---

## How to run it

**Prerequisites:** Docker, kubectl and a Kubernetes cluster (k3d, Minikube or Kind).

```bash
# 1. Create a cluster (k3d), exposing the ports used in this README
k3d cluster create bookstore \
  -p "8080:80@loadbalancer" -p "30080:30080@server:0" \
  -p "30090:30090@server:0" -p "30030:30030@server:0"
#    Minikube instead: minikube start && minikube addons enable ingress && minikube addons enable metrics-server

# 2. Deploy the bookstore
kubectl apply -f k8s/
kubectl -n bookstore rollout status deploy/postgres deploy/backend deploy/frontend

# 3. Deploy Prometheus, kube-state-metrics and Grafana
./scripts/deploy-monitoring.sh

# 4. Generate some traffic (300 s, ~25 % simulated errors) to fill the dashboard and fire the alert
./scripts/generate-traffic.sh http://localhost:30080 300 25
```

If the node ports are not reachable on your cluster, use port-forwarding:

```bash
kubectl -n bookstore  port-forward svc/frontend   8080:80
kubectl -n monitoring port-forward svc/prometheus 9090
kubectl -n monitoring port-forward svc/grafana    3000
```

To try the app without Kubernetes: `cp .env.example .env && docker compose up --build`, then open http://localhost:8081.

---

## Q1 — Containerization and Kubernetes deployment

### Part A — Docker images

| Image | How it is built | Size |
|---|---|---|
| `rids08/bookstore-frontend:1.0` | **Multi-stage**: `node:20-alpine` runs `vite build`, then only the `dist/` folder is copied into `nginx:1.27-alpine` | ~74 MB |
| `rids08/bookstore-backend:1.0` | Dependencies installed with `--omit=dev` in a separate stage. Runs as a **non-root** user (UID 1000) with a `HEALTHCHECK` on `/health` | ~206 MB |

```bash
docker build -t rids08/bookstore-backend:1.0  backend
docker build -t rids08/bookstore-frontend:1.0 frontend
docker push rids08/bookstore-backend:1.0
docker push rids08/bookstore-frontend:1.0
```

The backend reads its database connection only from the `DATABASE_URL` environment variable. In Kubernetes I build it from the ConfigMap and the Secret:

```yaml
- name: DATABASE_URL
  value: postgresql://$(POSTGRES_USER):$(POSTGRES_PASSWORD)@$(DB_HOST):$(DB_PORT)/$(DB_NAME)
```

### Part B — Kubernetes resources

| Requirement | How I did it | File |
|---|---|---|
| Namespace | `bookstore` | `k8s/00-namespace.yaml` |
| Deployments | frontend (2 replicas), backend (2 replicas), PostgreSQL (1 replica, `Recreate` strategy) | `k8s/04`–`06` |
| ClusterIP Services | `backend:3000`, `postgres:5432` | `k8s/04`, `k8s/05` |
| Frontend exposure | **Ingress** (Traefik) and a **NodePort** `30080` as a fallback | `k8s/06`, `k8s/07` |
| ConfigMap | `DB_HOST`, `DB_PORT`, `DB_NAME`, `PORT` | `k8s/01-configmap.yaml` |
| Secret | `POSTGRES_USER`, `POSTGRES_PASSWORD` | `k8s/02-secret.yaml` |
| Persistence | 1Gi `ReadWriteOnce` PVC mounted at `/var/lib/postgresql/data` | `k8s/03`, `k8s/04` |
| Requests / limits | frontend 50m–200m CPU, 64–128Mi · backend 100m–500m CPU, 128–256Mi | `k8s/05`, `k8s/06` |
| Health probes | backend liveness + readiness on `GET /health`. I also added probes for postgres (`pg_isready`) and the frontend | `k8s/05` |
| Service DNS | `DB_HOST=postgres.bookstore.svc.cluster.local` | `k8s/01` |
| Extra | HPA scales the backend from 2 to 5 replicas at 70 % CPU | `k8s/08-hpa.yaml` |

### Verification

```bash
kubectl get pods,svc,pvc,ingress -n bookstore
curl http://localhost:30080/api/books
curl -X POST -H 'Content-Type: application/json' -d '{"bookIds":[1]}' http://localhost:30080/api/orders
# {"message":"Demo order accepted","bookIds":[1],"orderId":"ORD-1797567951488"}   -> HTTP 201
```

- All 5 Pods are `1/1 Running`, the PVC is `Bound`, and the Ingress has an address.
- The book catalogue loads in the browser, and a demo order returns **201 Demo order accepted**.
- **Persistence test:** I added a book ("Persistence Test") with `POST /api/books`, deleted the PostgreSQL Pod, and the book was still there after the new Pod started.

---

## Q2 — Monitoring, dashboard and alerting

### Part A — Metrics and Prometheus

**Backend instrumentation** (`prom-client`):
- `collectDefaultMetrics()` provides process CPU, memory, event-loop lag and GC metrics.
- `http_requests_total{method, route, status_code}` is a counter increased for every response.
- I added `GET /api/simulate-error`, which returns HTTP 500, so the alert can be tested in a controlled way. It can be switched off with `ENABLE_ERROR_SIMULATION=false` in the ConfigMap.

**Scrape jobs** in [`prometheus/prometheus.yml`](prometheus/prometheus.yml):

| Job | What it scrapes |
|---|---|
| `bookstore-backend` | Kubernetes service discovery (`endpointslice`) in the `bookstore` namespace. It keeps the `backend` Service, port `http`, so **every backend Pod** is a separate target with `namespace` and `pod` labels |
| `kubernetes-cadvisor` | kubelet cAdvisor through the API server: `container_cpu_usage_seconds_total`, `container_memory_working_set_bytes` |
| `kube-state-metrics` | `kube_pod_status_ready`, `kube_deployment_status_replicas_available` |
| `prometheus` | Prometheus itself |

All targets are **UP** (see [screenshot 6](#screenshots)).

### PromQL queries and what they mean

**Query 1: HTTP request rate**
```promql
sum(rate(http_requests_total[5m]))
```
`rate()` turns the ever-growing counter into requests per second over the last 5 minutes, and `sum()` adds up all backend Pods.
**Result: 2.15 req/s during the load test.** When idle it stays at about 0.45 req/s, which comes only from Prometheus scrapes and kubelet health checks.

**Query 2: Requests grouped by status code**
```promql
sum by (status_code) (http_requests_total)
```
Total requests since the Pods started, one line per status code.
**Result: `200` = 836, `201` = 306 (orders), `500` = 79 (simulated errors), `304` = 1.**

**Query 3: CPU usage of the bookstore containers**
```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```
CPU cores used by all containers in the namespace. `container!=""` drops the Pod-level total and `container!="POD"` drops the pause container, so nothing is counted twice.
**Result: about 0.055 cores at peak load and about 0.02 cores when idle.**

### Part B — Grafana dashboard "Online Bookstore Monitoring"

The dashboard is provisioned automatically. Its export is [`grafana/dashboards/online-bookstore.json`](grafana/dashboards/online-bookstore.json).

| Panel | Visualization | Query |
|---|---|---|
| HTTP Request Rate | Time series | `sum(rate(http_requests_total[5m]))` |
| HTTP Requests by Status Code | Bar chart | `sum by (status_code) (http_requests_total)` |
| Request Rate by Status Code | Time series | `sum by (status_code) (rate(http_requests_total[5m]))` |
| HTTP 5xx Error Rate (%) | Time series with a 5 % threshold line | Same expression as the alert |
| Backend CPU Usage | Time series, one line per Pod | `rate(container_cpu_usage_seconds_total{container="backend"}[5m])` |
| Backend Memory Usage | Time series | `container_memory_working_set_bytes{container="backend"}` |
| Backend Pods Ready | Stat | `sum(kube_pod_status_ready{pod=~"backend-.*", condition="true"})` |
| Backend Deployment Availability | Gauge | available replicas ÷ desired replicas × 100 |
| Backend Scrape Target Up | Stat (UP / DOWN) | `up{job="bookstore-backend"}` |

### Part C — Alert rule "Bookstore High 5xx Error Rate"

Defined in [`grafana/provisioning/alerting/bookstore-alerts.yaml`](grafana/provisioning/alerting/bookstore-alerts.yaml).

| Setting | Value |
|---|---|
| Folder / group | Online Bookstore / `bookstore-availability` |
| Evaluation interval | every **1 minute** |
| Pending period | **2 minutes**, so the condition must hold on consecutive evaluations for 2 minutes |
| Condition | 5xx error rate **> 5 %** |
| No data | **OK** |
| Labels | `severity=critical`, `service=bookstore-backend` |

```promql
(
  (sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0))
  /
  clamp_min(sum(rate(http_requests_total{route!~"/metrics|/health"}[5m])), 0.001)
) * 100
and on()
(sum(rate(http_requests_total{route!~"/metrics|/health"}[5m])) > 0.05)
```

**How I avoid false alerts:**
1. **Minimum traffic.** The `and on() (... > 0.05)` part only returns a value when real traffic is above 0.05 req/s (about 15 requests in 5 minutes). One failed request at night cannot look like a "100 % error rate".
2. **No data = OK.** When the service is idle the query returns nothing, and the rule stays Normal.
3. **Monitoring traffic is excluded.** Prometheus scrapes (`/metrics`) and health probes (`/health`) are left out of the denominator, so they neither hide real errors nor count as user traffic.
4. `clamp_min(..., 0.001)` prevents division by zero.

**Demonstration:** I ran `./scripts/generate-traffic.sh http://localhost:30080 300 25`, which sends about 25 % of requests to `/api/simulate-error`. The error rate went up to about 10–14 %, and the alert moved **Normal → Pending → Firing** exactly 2 minutes later (see [screenshot 11](#screenshots)).

---

## Screenshots

All images are in [`docs/screenshots/`](docs/screenshots/).

### Q1 — Deployment

**1. Pods Running, Services, PVC Bound, Ingress** (`kubectl get pods,svc,pvc,ingress -n bookstore`)

![kubectl get pods](docs/screenshots/01a-kubectl-pods.png)
![kubectl get svc and pvc](docs/screenshots/01b-kubectl-svc-pvc.png)
![kubectl get pvc and ingress](docs/screenshots/01c-kubectl-pvc-ingress.png)

**2. Book catalogue loaded from the backend.** "Persistence Test" was added before restarting PostgreSQL, so it also shows the data survived.

![Bookstore catalogue](docs/screenshots/02-frontend-catalogue.png)

**3. Demo order accepted**

![Demo order accepted](docs/screenshots/03-demo-order-accepted.png)

**4. Images pushed to Docker Hub**

![Docker Hub repositories](docs/screenshots/04-dockerhub-images.png)

### Q2 — Monitoring

**5. Backend `/metrics` endpoint**: default process/Node.js metrics and `http_requests_total`

![metrics: process](docs/screenshots/05a-metrics-process.png)
![metrics: nodejs](docs/screenshots/05b-metrics-nodejs.png)
![metrics: http_requests_total](docs/screenshots/05c-metrics-http-requests-total.png)

**6. Prometheus targets, all UP**

![Prometheus targets 1](docs/screenshots/06a-prometheus-targets.png)
![Prometheus targets 2](docs/screenshots/06b-prometheus-targets.png)

**7. Query 1: HTTP request rate.** The graph shows two load-test runs and the idle baseline between them.

![Query 1 table](docs/screenshots/07a-query1-request-rate-table.png)
![Query 1 graph](docs/screenshots/07b-query1-request-rate-graph.png)

**8. Query 2: requests by status code**

![Query 2](docs/screenshots/08-query2-requests-by-status-code.png)

**9. Query 3: CPU usage in the bookstore namespace**

![Query 3](docs/screenshots/09-query3-bookstore-cpu-graph.png)

**10. Grafana dashboard "Online Bookstore Monitoring"**: all 9 panels with data. The yellow and red dashed lines on the 5xx panel mark the alert going Pending and then Firing.

![Grafana dashboard](docs/screenshots/10-grafana-dashboard.png)

**11. Alert rule "Bookstore High 5xx Error Rate": Firing**

![Alert rule group](docs/screenshots/11a-alert-rule-group.png)
![Alert rule firing](docs/screenshots/11b-alert-rule-firing.png)
![Alert rule conditions](docs/screenshots/11c-alert-rule-conditions.png)

---

## Problems I faced and how I solved them

| Problem | Cause | Fix |
|---|---|---|
| Backend Pods crashed when the PostgreSQL Pod was restarted | The `pg` connection pool had no `error` handler, so a dropped idle connection crashed Node.js. On restart the API also exited if the database was not ready yet | Added `pool.on('error', ...)` and a retry loop (30 attempts, 2 s apart) for database initialization. The backend now survives database restarts with 0 restarts |
| Backend Pod would not start with `runAsNonRoot: true` | The Dockerfile used `USER node` (a name), which Kubernetes cannot verify as non-root | Changed it to the numeric `USER 1000` |
| Frontend called `http://localhost:3000` from the browser | The API URL was built into the React bundle | The frontend now calls `/api` on its own origin, and nginx forwards it to the `backend` Service |
| `ImagePullBackOff` for my local images in k3d | `k3d image import` silently skipped images built with Docker Desktop's containerd image store | Pushed the images to Docker Hub. For local testing I exported a single-platform tar and imported it into the node with `ctr` |
| The error-rate alert could fire with almost no traffic | A single 500 among a few requests is already a high percentage | Added the minimum-traffic condition and excluded `/metrics` and `/health` from the calculation |

---

## What I learned

- How multi-stage builds keep images small: the frontend image contains only nginx and static files.
- How ConfigMaps, Secrets and Service DNS let the same image run in any environment without code changes.
- Why readiness and liveness probes matter: Kubernetes only sends traffic to Pods that are ready.
- How Prometheus service discovery finds Pods automatically, and how `rate()` and `sum by` turn raw counters into useful numbers.
- How to design an alert that catches real problems without firing on low traffic, using a threshold, a pending period and a minimum-traffic guard.

# Written Answers — SSED End-Semester Examination (Set A)

**Course:** Software System Engineering and DevOps (SSED / AI316B)  
**Project:** Online Bookstore — Kubernetes Deployment, Monitoring, Dashboarding, and Alerting  
**Student Name:** [ENTER NAME]  
**University Roll Number:** [ENTER ROLL NUMBER]

---

## Question 1 — Containerization and Kubernetes Deployment

### 1. Explain Docker containerization.
Docker containerization packages an application together with its runtime, libraries, system tools, and configuration into a lightweight, portable unit called a **container**. Unlike full virtual machines, containers share the host OS kernel while isolating processes, filesystems, and networking through Linux namespaces and cgroups. This guarantees consistent execution across development, testing, and Kubernetes production environments ("build once, run anywhere").

### 2. Explain multi-stage Docker builds.
A **multi-stage Docker build** uses multiple `FROM` instructions within a single `Dockerfile` to separate build-time dependencies from the final runtime image. For example, in `frontend/Dockerfile`, Stage 1 (`node:20-alpine`) installs npm packages and runs `vite build` to produce static HTML/JS/CSS bundles in `/app/dist`, while Stage 2 (`nginx:1.27-alpine`) copies only the compiled `dist/` directory and `nginx.conf`. This excludes Node.js, npm caches, and `node_modules` from the final image, drastically reducing image size, build surface area, and security vulnerabilities.

### 3. Explain Docker image tagging and pushing.
**Tagging** assigns a human-readable repository and version label (`<registry-username>/<image-name>:<tag>`, e.g., `nehaydv06/bookstore-backend:1.0.0`) to a built image ID. Explicit version tags such as `1.0.0` prevent accidental overwrites associated with `:latest` and enable deterministic Kubernetes rollouts and rollbacks. **Pushing** (`docker push <image>:<tag>`) uploads the image layers and manifest to a container registry such as Docker Hub so that Kubernetes worker nodes or remote evaluators can pull the exact image.

### 4. Explain Kubernetes Namespace.
A **Namespace** provides logical isolation and resource scoping inside a shared Kubernetes cluster. Creating the `bookstore` namespace groups all Online Bookstore resources (ConfigMap, Secret, PVC, Deployments, Services, HPA) together, avoids naming collisions with other workloads (such as `default` or `monitoring`), and allows independent RBAC policies, resource quotas, and clean teardown.

### 5. Explain Deployment and ReplicaSets.
A **Deployment** is a declarative controller that manages stateless application Pods and handles rolling updates, scaling, and rollbacks. Instead of creating Pods directly, the Deployment manages an underlying **ReplicaSet**, which continuously reconciles the actual number of healthy matching Pods against the desired `replicas` count (e.g., 2 replicas for `backend` and `frontend`). When the Pod template changes, the Deployment creates a new ReplicaSet and shifts traffic gradually without downtime.

### 6. Explain ClusterIP Service.
A **ClusterIP Service** is the default internal Kubernetes Service type. It assigns a stable virtual IP address and DNS entry reachable only from inside the cluster, load-balancing traffic across healthy backend Pods matching its label selector (`app: backend` or `app: db`). Both PostgreSQL (`db:5432`) and the Node.js API (`backend:3000`) use `ClusterIP` Services so they are never exposed unnecessarily outside the cluster.

### 7. Explain Kubernetes Service DNS.
Kubernetes runs an internal DNS server (`CoreDNS` in `kube-system`) that automatically creates A/AAAA records for every Service in the format `<service-name>.<namespace>.svc.cluster.local` (and short names `<service-name>` within the same namespace). In this project, the backend connects to PostgreSQL using `db.bookstore.svc.cluster.local:5432` via `DATABASE_URL`, and the frontend Nginx proxy forwards `/api/` requests to `http://backend:3000/api/` without hardcoding volatile Pod IPs.

### 8. Explain ConfigMap versus Secret.
A **ConfigMap** stores non-sensitive configuration key-value pairs in plain text—such as `DB_HOST`, `DB_PORT`, `POSTGRES_DB`, and `PORT`—allowing configuration to change independently of container images. A **Secret** (`type: Opaque`) is designed for sensitive credentials such as `POSTGRES_USER` and `POSTGRES_PASSWORD`. Kubernetes keeps Secrets base64-encoded in the API object, restricts access via RBAC, and avoids leaking credentials in application images or non-sensitive manifests.

### 9. Explain PersistentVolume and PersistentVolumeClaim.
A **PersistentVolume (PV)** represents a piece of cluster storage provisioned statically by an administrator or dynamically by a `StorageClass`. A **PersistentVolumeClaim (PVC)** (`postgres-pvc`, `1Gi`, `ReadWriteOnce`) is a namespace-scoped request for storage by a workload. Mounting `postgres-pvc` at `/var/lib/postgresql/data` ensures that PostgreSQL tables and book records survive Pod restarts, crashes, or rescheduling—unlike `emptyDir`, which is lost when a Pod terminates.

### 10. Explain Ingress and NodePort.
A **NodePort** Service exposes a Service on a static port (`30000–32767`, here `30088`) on every cluster node's IP, forwarding external traffic to the target Service Pods. An **Ingress** operates at Layer 7 (HTTP/HTTPS) and uses an Ingress Controller to route hostnames and URL paths (e.g., `/` and `/api`) to internal Services with TLS termination. When no Ingress Controller is installed in a local cluster, `NodePort` (along with `kubectl port-forward`) provides reliable access without installing unnecessary cluster components.

### 11. Explain CPU and memory requests and limits.
**Requests** specify the minimum CPU (e.g., `100m`) and memory (e.g., `128Mi`) guaranteed to a container, which the `kube-scheduler` uses to place Pods onto nodes with sufficient capacity and which `HorizontalPodAutoscaler` uses to compute utilization percentages. **Limits** (`300m` CPU, `256Mi` memory) cap maximum resource consumption so a single misbehaving container cannot starve neighboring Pods or trigger node-level out-of-memory failures.

### 12. Explain liveness and readiness probes.
A **readiness probe** determines whether a container is ready to accept network traffic; if `/health` fails, Kubernetes removes the Pod's IP from Service Endpoints so no user requests fail during startup or temporary overload. A **liveness probe** checks whether the process is still healthy and responsive; if `/health` fails repeatedly, the `kubelet` restarts the container to recover from deadlocks or hung event loops.

### 13. Explain how the frontend retrieves books and submits orders.
The browser loads the React bundle served by Nginx (`frontend` Pod) via relative URLs (`/api/books`, `/api/orders`). Nginx matches `location /api/` and reverse-proxies the request over the internal Kubernetes network to `http://backend:3000/api/`. For `GET /api/books`, the Express backend queries PostgreSQL (`SELECT * FROM books ORDER BY id`) over `db.bookstore.svc.cluster.local:5432` and returns JSON. For `POST /api/orders`, the backend validates the request and responds with HTTP `201 Created` and a generated `orderId`, which the React UI displays as a confirmation message.

---

## Question 2 — Monitoring, Dashboarding, and Alerting

### 1. What is Prometheus?
**Prometheus** is an open-source, time-series monitoring and alerting system designed for cloud-native environments. It uses a **pull (scrape) model** to periodically collect metrics over HTTP from configured targets (via static configs or Kubernetes service discovery), stores them in a local time-series database (TSDB), and exposes a query engine using **PromQL**.

### 2. What is Grafana?
**Grafana** is an open-source observability and visualization platform. It connects to data sources like Prometheus, executes PromQL queries across configurable time ranges, renders interactive dashboards (time-series charts, status breakdowns, stat panels), and evaluates unified alerting rules.

### 3. What is application instrumentation?
**Application instrumentation** is the practice of embedding metric-collection code directly inside an application so it records internal behavior—such as request counts, HTTP status codes, latencies, and process resource usage—in real time. In Node.js, middleware hooks into `res.on('finish')` to increment counters whenever an HTTP response completes.

### 4. What is `prom-client`?
`prom-client` is the official Prometheus client library for Node.js. It provides metric types (`Counter`, `Gauge`, `Histogram`, `Summary`), collects default Node.js process/GC/CPU/memory metrics (`collectDefaultMetrics()`), and formats all registered metrics into the Prometheus text exposition format served at `/metrics`.

### 5. What is a metrics endpoint?
A **metrics endpoint** (`GET /metrics` on the backend) is an HTTP route exposed by an instrumented service that outputs current counter, gauge, and histogram values in Prometheus exposition format (`text/plain; version=0.0.4`). Prometheus polls this endpoint every `scrape_interval` (`15s`).

### 6. What is a Prometheus scrape target?
A **scrape target** is an HTTP endpoint (`<pod-ip>:<port>/metrics`) discovered or statically configured inside `prometheus.yml`. Prometheus tracks each target's health (`up == 1` for `UP`, `up == 0` for `DOWN`), last scrape timestamp, and scrape duration. Using Kubernetes `pod` service discovery restricted to the `bookstore` namespace, Prometheus automatically discovers every `backend` replica Pod with `prometheus.io/scrape: "true"`.

### 7. Explain the three required PromQL queries.
1. `sum(rate(http_requests_total[5m]))`: Computes the per-second rate of increase of the `http_requests_total` counter over a 5-minute rolling window for every time series and sums them across all backend pods, routes, methods, and status codes to yield total application throughput (req/s).
2. `sum by (status_code) (http_requests_total)`: Aggregates the cumulative `http_requests_total` counter grouped by the `status_code` label (`200`, `201`, `400`, `404`, `500`), showing total requests per HTTP status code.
3. `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))`: Calculates the per-second rate of CPU seconds consumed over 5 minutes for all real application containers in the `bookstore` namespace (excluding the pause `"POD"` sandbox container and empty aggregate cgroups) and sums them to give total namespace CPU usage in cores.

### 8. Explain HTTP request rate.
**HTTP request rate** measures how many HTTP requests the application serves per second (`req/s`). Because `http_requests_total` is a monotonically increasing counter, raw counter values depend on pod uptime; applying `rate(...[5m])` handles counter resets on Pod restarts and converts cumulative counts into instantaneous throughput.

### 9. Explain HTTP status-code grouping.
**Status-code grouping** (`sum by (status_code)`) partitions request metrics into categories such as `2xx` (success), `4xx` (client errors), and `5xx` (server failures). Grouping by status code makes it immediately visible whether rising traffic consists of healthy responses or failing requests.

### 10. Explain container CPU usage.
`container_cpu_usage_seconds_total` is a cAdvisor counter exposed by Kubelet (`/metrics/cadvisor`) tracking cumulative CPU time consumed by each container in seconds. Taking `rate(...[5m])` produces dimensionless **CPU cores** used (e.g., `0.02` equals 20 millicores, `20m`). Filtering `container!="", container!="POD"` removes parent cgroup rollups and Kubernetes pause containers to prevent double counting.

### 11. Explain Grafana dashboard panels.
Each panel in **Online Bookstore Monitoring** visualizes one operational signal:
- **HTTP Request Rate** (Time series): Monitors overall traffic load (`reqps`).
- **HTTP Requests by Status Code** (Time series): Tracks `200`, `201`, `4xx`, and `5xx` responses independently.
- **Backend CPU Usage** (Time series): Shows per-pod backend CPU consumption from cAdvisor.
- **Backend Pod Availability** (Stat/Area): Uses `kube-state-metrics` (`kube_deployment_status_replicas_available` and `kube_pod_status_ready`) to verify desired backend replicas are healthy and ready.

### 12. Explain alert thresholds.
An **alert threshold** is the numeric boundary at which a metric indicates degraded or unhealthy behavior—here, when the HTTP 5xx error percentage exceeds **5%** (`$B > 5`). Setting a percentage threshold rather than a raw error count scales naturally with traffic volume, while pairing it with a minimum traffic condition (`$E > 0.01` req/s) prevents noisy alerts during idle periods or single stray probes.

### 13. Explain the two-minute pending period.
The `for: 2m` setting configures a **pending period**: when the alert condition first evaluates true, Grafana transitions the alert state from `Normal` to `Pending` rather than firing immediately. Only if the threshold remains breached across consecutive evaluations for 2 full minutes does the state transition to `Firing`. This filters out transient spikes or brief Pod restarts.

### 14. Explain the HTTP 5xx alert.
The `OnlineBookstoreHighHTTP5xxRate` rule computes:
```promql
(sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0))
/
clamp_min(sum(rate(http_requests_total[5m])), 0.001) * 100
```
`status_code=~"5.."` selects all server errors (`500`–`599`), `or vector(0)` ensures zero 5xx series evaluate cleanly to `0%` instead of `NoData`, and `clamp_min(..., 0.001)` prevents division by zero when there is no traffic. Combined with the minimum-traffic check (`sum(rate(http_requests_total[5m])) > 0.01`), it fires a `critical` alert only when real user traffic experiences >5% server errors for 2 consecutive minutes.

### 15. Explain how monitoring helps identify application failures.
Monitoring provides early, objective visibility into application health before users report outages. Sudden drops in HTTP request rate or `Backend Pod Availability < 2` reveal Pod crashes or network issues; spikes in `5xx` status codes and the `OnlineBookstoreHighHTTP5xxRate` alert pinpoint database outages or unhandled exceptions; and rising `Backend CPU Usage` warns of resource saturation so teams can scale replicas or optimize queries proactively.

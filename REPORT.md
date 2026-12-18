# Online Bookstore Deployment and Monitoring Report

## Student details

| Field | Details |
|---|---|
| Name | Ayushman Bhowmik |
| Course | B.Tech |
| Branch | CSEAI |
| Section | B |
| Registration number | 202401100300089 |
| Assignment | SSED - ESE - SET A |

## Project summary

The same React/Vite, Node.js/Express, and PostgreSQL Online Bookstore was containerized and deployed to a single-node Docker Desktop Kubernetes cluster. Prometheus scrapes backend HTTP metrics, cAdvisor, and kube-state-metrics. Grafana is provisioned with the required dashboard and a 5xx error-rate alert.

The screenshots in this report were extracted from the student-provided DOCX, `Ayushman-CSEAI-B-202401100300089-ESE-SET-A.docx`.

## Deployment environment and access

- Kubernetes: Docker Desktop Kubernetes `v1.36.1`, one node (`docker-desktop`, Ready)
- Namespace: `bookstore`
- Frontend: [http://localhost:30080](http://localhost:30080)
- Prometheus: [http://localhost:30900](http://localhost:30900)
- Grafana: [http://localhost:30300](http://localhost:30300)
- Grafana demonstration credentials: `admin` / `admin` (local lab only)

The Ingress manifest is present, but no Ingress controller was enabled. The verified frontend access method is NodePort.

## Q1 — Containerization and Kubernetes deployment

### Container images

The multi-stage frontend and production-oriented backend images were built and used by the local Docker Desktop cluster:

| Image | Purpose | Registry status |
|---|---|---|
| `bookstore-frontend:latest` | React static assets served by Nginx | Built and used as a local Docker image |
| `bookstore-backend:latest` | Node.js/Express API | Built and used as a local Docker image |

The images were built and used in the local Docker Desktop cluster. No remote registry URL is included in this deployment report.

### Kubernetes resources and verification

| Requirement | Implementation / observed result |
|---|---|
| Namespace | `bookstore` |
| Frontend | 2 Ready Pods; NodePort `30080` |
| Backend | 2 Ready Pods; ClusterIP Service on port `3000` |
| PostgreSQL | 1 Ready Pod; ClusterIP Service on port `5432` |
| Configuration and credentials | ConfigMap for non-sensitive settings; Secret for PostgreSQL credentials |
| Persistent storage | `postgres-pvc`, 1 GiB, `Bound` |
| Health checks | Backend startup, readiness, and liveness probes use `/health` |
| Resource management | CPU and memory requests/limits are configured for frontend and backend |
| Service discovery | Frontend proxies API calls to the backend Service; backend connects to PostgreSQL by Service DNS |
| Application test | Catalogue returned 2 books; demo order returned `Demo order accepted` |

Relevant manifests: [`k8s/00-namespace.yaml`](k8s/00-namespace.yaml), [`k8s/01-configmap.yaml`](k8s/01-configmap.yaml), [`k8s/02-secret.yaml`](k8s/02-secret.yaml), [`k8s/03-database-pvc.yaml`](k8s/03-database-pvc.yaml), [`k8s/04-database.yaml`](k8s/04-database.yaml), [`k8s/05-backend.yaml`](k8s/05-backend.yaml), [`k8s/06-frontend.yaml`](k8s/06-frontend.yaml), and [`k8s/07-ingress.yaml`](k8s/07-ingress.yaml).

### Q1 marking-scheme alignment

| Marking area | Status and evidence |
|---|---|
| Frontend and backend Dockerfiles/builds | Implemented; see image tags and deployment evidence below |
| Image tagging and registry push | Local image tags were built and used by the deployment; no remote registry URL is included |
| Namespace, Deployments, and Services | Implemented; Docker Desktop and `kubectl` screenshots below |
| ConfigMap and Secret | Implemented; visible in the cluster resources screenshot |
| PostgreSQL PVC and persistence | Implemented; PVC is shown `Bound` |
| Ingress/NodePort and application connectivity | NodePort verified; Ingress controller not enabled |
| Resource requests/limits and health probes | Configured in frontend/backend manifests; rollouts succeeded |
| Demonstration and deployment evidence | Catalogue and demo-order screenshots below |
| Documentation and submission quality | This report and the reproduction guide in [`README.md`](README.md) |

### Q1 evidence

#### Cluster and Kubernetes resources

![Docker Desktop Kubernetes cluster overview](evidence/screenshots/02-docker-desktop-cluster-overview.png)

![Docker Desktop Kubernetes services, ingress, ConfigMaps, and Secrets](evidence/screenshots/03-docker-desktop-k8s-resources.png)

![Ready Kubernetes node](evidence/screenshots/01-cluster-node-ready.png)

![Docker Desktop containers, including bookstore workloads](evidence/screenshots/04-docker-containers.png)

![Successful backend and frontend rollouts](evidence/screenshots/05-deployment-rollout-success.png)

![Pods Ready, Services present, and PostgreSQL PVC Bound](evidence/screenshots/06-pods-services-pvc-bound.png)

#### Application verification

![Book catalogue at the frontend NodePort](evidence/screenshots/07-frontend-catalogue.png)

![Successful demo-order response](evidence/screenshots/08-demo-order-accepted.png)

![Backend health endpoint returning HTTP 200](evidence/screenshots/09-backend-health.png)

![Book catalogue API returning HTTP 200 and book records](evidence/screenshots/10-backend-books.png)

## Q2 — Metrics, Prometheus, Grafana, and alerting

### Backend metrics and Prometheus scraping

The backend exposes `/metrics` using `prom-client`. HTTP request counts include `method`, `route`, and `status_code` labels. Default process metrics are also exposed.

Prometheus configuration: [`prometheus/prometheus.yml`](prometheus/prometheus.yml). Kubernetes configuration is provisioned in [`k8s/09-prometheus-grafana.yaml`](k8s/09-prometheus-grafana.yaml), with kube-state-metrics in [`k8s/11-kube-state-metrics.yaml`](k8s/11-kube-state-metrics.yaml).

At verification, the following scrape targets were `UP`: two `bookstore-backend` endpoints, `kube-state-metrics`, and `kubernetes-cadvisor`.

![Backend metrics endpoint response](evidence/screenshots/11-backend-metrics.png)

![Prometheus runtime and successful configuration reload](evidence/screenshots/12-prometheus-runtime-info.png)

![Prometheus backend and monitoring targets shown as UP](evidence/screenshots/13-prometheus-targets.png)

![Prometheus kube-state-metrics and cAdvisor target details](evidence/screenshots/14-prometheus-cadvisor-details.png)

### PromQL queries and observed results

The following queries were executed against Prometheus. Values are samples from the verification session and change as requests and CPU usage change.

**1. HTTP request rate**

```promql
sum(rate(http_requests_total[5m]))
```

Observed sample: approximately `0.0489` requests per second.

**2. HTTP requests grouped by status code**

```promql
sum by (status_code) (http_requests_total)
```

Observed responses included status codes `200` and `201`; the earlier query sample showed 172 HTTP 200 responses.

**3. Backend CPU usage**

The assignment's container-label query is:

```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```

Docker Desktop cAdvisor exposes the relevant CPU series with `namespace` and `pod` labels but no non-empty `container` label for its Pod-level cgroup series. The following adapted query was verified and is used by the dashboard:

```promql
sum by (pod) (rate(container_cpu_usage_seconds_total{namespace="bookstore", pod=~"backend.*", container!="POD"}[5m]))
```

It returned two backend Pod series during verification. The readiness query also returned `2`:

```promql
sum(kube_deployment_status_replicas_ready{namespace="bookstore", deployment="backend"})
```

The DOCX contains Prometheus target and Grafana dashboard screenshots, but no separate Prometheus query-editor views for each PromQL expression. The observed query outputs are documented above, and the corresponding populated Grafana panels are shown below.

### Grafana dashboard

Grafana is provisioned with the Prometheus datasource and dashboard export [`grafana/online-bookstore-dashboard.json`](grafana/online-bookstore-dashboard.json). The dashboard includes:

1. HTTP request rate
2. HTTP requests by status code
3. Backend CPU usage per Pod
4. Backend Pod availability/readiness

![Online Bookstore Monitoring dashboard with populated panels](evidence/screenshots/15-grafana-dashboard.png)

### Alert rule

The provisioned rule is named **Online Bookstore HTTP 5xx Error Rate Above 5 Percent**. It evaluates every minute and uses a 2-minute hold duration. Its denominator uses `clamp_min(..., 0.001)` to avoid misleading percentages when traffic is zero.

Alert configuration: [`grafana/alert-rule.yaml`](grafana/alert-rule.yaml).

![Grafana alert rule details and evaluation state](evidence/screenshots/16-grafana-alert-rule-no-data.png)

![Grafana alert instance state](evidence/screenshots/17-grafana-alert-instance-no-data.png)

The captured alert state is **No data**; the supplied evidence does not show a firing state.

### Q2 marking-scheme alignment

| Marking area | Status and evidence |
|---|---|
| Backend metrics endpoint and instrumentation | Implemented; `/metrics` screenshot above |
| Prometheus scrape configuration and target verification | Implemented; configuration link and `UP` target screenshots above |
| Three PromQL queries and interpretation | Queries and observed samples documented above; the supplied DOCX has no separate query-editor views |
| Grafana datasource and dashboard panels | Provisioned; dashboard screenshot shows all four panels |
| Alert rule configuration and demonstration | Rule configuration is captured; the supplied evidence shows a `No data` state and no firing state |
| Documentation and evidence | README reproduction guide and this report with extracted screenshots |

## Reproduction commands

```powershell
kubectl apply -k k8s/
kubectl get pods,svc,pvc -n bookstore
kubectl rollout status deployment/backend -n bookstore
kubectl rollout status deployment/frontend -n bookstore
```

Open the frontend at [http://localhost:30080](http://localhost:30080), Prometheus at [http://localhost:30900](http://localhost:30900), and Grafana at [http://localhost:30300](http://localhost:30300).

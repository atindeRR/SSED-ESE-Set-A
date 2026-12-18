# PR TITLE:
[SSED ESE Set A] Online Bookstore Kubernetes Deployment and Monitoring

## STUDENT DETAILS:
- **Name**: Mukesh Chauhan
- **University Roll Number**: 2400291520157
- **Course**: SSED (AI316B)
- **Set**: A

## PROJECT:
Online Bookstore – Full Stack Deployment in Kubernetes with Prometheus and Grafana.

## REPOSITORIES:
- **Student Fork**: https://github.com/mukesh9555/SSED-ESE-Set-A
- **Original**: https://github.com/atindeRR/SSED-ESE-Set-A

## DEPLOYMENT:
- **Kubernetes Platform**: Docker Desktop Built-in Kubernetes (`kind` v1.36.1, context `docker-desktop`, node `desktop-control-plane`)
- **Namespace**: `bookstore` (application), `monitoring` (Prometheus, Grafana, `kube-state-metrics`)
- **Frontend Docker Image**: `mukesh9555/bookstore-frontend:v1` (https://hub.docker.com/r/mukesh9555/bookstore-frontend)
- **Backend Docker Image**: `mukesh9555/bookstore-backend:v1` (https://hub.docker.com/r/mukesh9555/bookstore-backend)
- **Application URL**: `http://localhost:8080` (via `kubectl port-forward -n bookstore svc/frontend 8080:80`; NodePort `30080` configured in cluster)
- **Prometheus URL**: `http://localhost:9090` (via `kubectl port-forward -n monitoring svc/prometheus 9090:9090`; NodePort `30090`)
- **Grafana URL**: `http://localhost:3001` (via `kubectl port-forward -n monitoring svc/grafana 3001:3000`; NodePort `30300`)

## Q1 COMPLETED:
- **Dockerfiles**: Multi-stage Vite + Nginx [`frontend/Dockerfile`](../frontend/Dockerfile) and production Node 20 Alpine non-root [`backend/Dockerfile`](../backend/Dockerfile) with `.dockerignore` files and `docker-compose.yml`.
- **Image builds and registry push**: Built and pushed `mukesh9555/bookstore-frontend:v1` and `mukesh9555/bookstore-backend:v1` to Docker Hub.
- **Kubernetes Namespace**: `bookstore` ([`k8s/00-namespace.yaml`](../k8s/00-namespace.yaml)).
- **Deployments and Services**: PostgreSQL Deployment + ClusterIP Service (`postgres:5432`), Backend Deployment + ClusterIP Service (`backend:3000`), Frontend Deployment (2 replicas) + NodePort Service (`frontend:80`, nodePort `30080`).
- **ConfigMap and Secret**: [`k8s/01-configmap.yaml`](../k8s/01-configmap.yaml) for non-sensitive DB/port config and [`k8s/secret.example.yaml`](../k8s/secret.example.yaml) template; live `postgres-secret` created via `kubectl` without committing credentials.
- **PostgreSQL PVC**: [`k8s/03-database-pvc.yaml`](../k8s/03-database-pvc.yaml) (`postgres-pvc`, `1Gi`, `ReadWriteOnce`, `Bound`).
- **Ingress/NodePort**: [`k8s/07-ingress.yaml`](../k8s/07-ingress.yaml) and NodePort `30080` (accessed via `kubectl port-forward` on `localhost:8080`).
- **Resource requests and limits & Health probes**: Configured CPU/memory requests and limits on PostgreSQL, backend, and frontend; configured `/health` startup, readiness, and liveness probes on backend.
- **Book catalogue & Demo order verification**: Verified catalogue load (`GET /api/books`) and order submission (`POST /api/orders`) through the browser UI and API.

## Q2 COMPLETED:
- **Prometheus metrics**: Verified and hardened `prom-client` instrumentation in [`backend/src/server.js`](../backend/src/server.js) (`http_requests_total` with bounded `method`, `route`, `status_code` labels + `collectDefaultMetrics()` + lightweight `/health`).
- **Prometheus scrape configuration**: Configured [`monitoring/prometheus/prometheus.yml`](../monitoring/prometheus/prometheus.yml) and [`prometheus/prometheus.yml`](../prometheus/prometheus.yml) to scrape `bookstore-backend`, `kube-state-metrics`, `kubernetes-cadvisor`, and `prometheus`; all 4 targets verified `UP`.
- **Three PromQL queries**: Executed and verified `sum(rate(http_requests_total[5m]))`, `sum by (status_code) (http_requests_total)`, and `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))`.
- **Grafana dashboard**: Provisioned `Online Bookstore Monitoring` ([`monitoring/grafana/dashboards/online-bookstore-monitoring.json`](../monitoring/grafana/dashboards/online-bookstore-monitoring.json)) connected to Prometheus.
- **Four monitoring panels**: *HTTP Request Rate*, *HTTP Requests by Status Code*, *Backend CPU Usage*, and *Backend Pod Availability* (via `kube-state-metrics`), all verified with live data.
- **Grafana alert rule**: Provisioned `BookstoreHighHTTP5xxRate` ([`monitoring/grafana/alerts/bookstore-alerts.yaml`](../monitoring/grafana/alerts/bookstore-alerts.yaml)) triggering when 5xx > 5% for 2m with minimum traffic (`>= 0.02 req/s`); verified `Normal` → `Pending` → `Firing` → `Normal` recovery.
- **Screenshots and test evidence**: Genuine screenshots captured in [`screenshots/q1/`](../screenshots/q1/) and [`screenshots/q2/`](../screenshots/q2/), documented in [`docs/TEST_REPORT.md`](TEST_REPORT.md).

## TEST RESULTS:
- **Frontend Vite build (`npm run build`)**: PASS
- **Docker Compose end-to-end local stack**: PASS
- **Docker Hub image builds & pushes (`v1`)**: PASS
- **Kubernetes Pods, Services, and Bound PVC (`bookstore`)**: PASS
- **Frontend UI book catalogue & demo order submission**: PASS
- **Backend `/metrics` & Prometheus 4/4 targets `UP`**: PASS
- **All 3 required PromQL queries returning real metrics**: PASS
- **Grafana dashboard (`Online Bookstore Monitoring`, 4 panels)**: PASS
- **Grafana alert (`BookstoreHighHTTP5xxRate` Pending → Firing → Normal)**: PASS

## EVIDENCE:
- Documentation: [`README.md`](../README.md), [`docs/IMPLEMENTATION_PLAN.md`](IMPLEMENTATION_PLAN.md), [`docs/DEPENDENCIES.md`](DEPENDENCIES.md), [`docs/DEPLOYMENT_GUIDE.md`](DEPLOYMENT_GUIDE.md), [`docs/MONITORING_GUIDE.md`](MONITORING_GUIDE.md), [`docs/TEST_REPORT.md`](TEST_REPORT.md), [`docs/EVIDENCE_CHECKLIST.md`](EVIDENCE_CHECKLIST.md)
- Kubernetes Manifests: [`k8s/`](../k8s/)
- Monitoring & Dashboards: [`monitoring/`](../monitoring/), [`prometheus/prometheus.yml`](../prometheus/prometheus.yml)
- Q1 Screenshots: [`screenshots/q1/`](../screenshots/q1/) (`01-docker-build.png` through `09-successful-demo-order.png`)
- Q2 Screenshots: [`screenshots/q2/`](../screenshots/q2/) (`01-backend-metrics.png` through `09-grafana-alert-firing.png`)

## SUMMARY:
Containerized the Online Bookstore React + Vite frontend and Node.js + Express backend with multi-stage/non-root Dockerfiles, hardened PostgreSQL startup retry and Prometheus metric cardinality, published `v1` images to Docker Hub (`mukesh9555`), deployed the full stack to Kubernetes (`bookstore` namespace) with persistent storage, health probes, ConfigMap, Secret template, and resource limits, and deployed Prometheus, `kube-state-metrics`, and Grafana (`monitoring` namespace) with the `Online Bookstore Monitoring` dashboard and verified `BookstoreHighHTTP5xxRate` HTTP 5xx alert rule.

## LIMITATIONS:
- Because Docker Desktop's built-in `kind` cluster runs inside a Linux VM network without an external ingress controller pre-installed, live browser verification used `kubectl port-forward` (`localhost:8080`, `localhost:9090`, `localhost:3001`) alongside the configured `NodePort` (`30080`, `30090`, `30300`) and `Ingress` manifests.

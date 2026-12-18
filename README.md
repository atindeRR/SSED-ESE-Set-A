# Online Bookstore

Anant Singhal — 202401100300037
SSED AI316B, Set A

React/Nginx frontend, Express backend and PostgreSQL, deployed in the `bookstore` namespace. PostgreSQL uses a 1 GiB PVC. Prometheus and Grafana monitor the same application.

## Images and access

Published images:
- [Frontend v3](https://hub.docker.com/r/anant0705/bookstore-frontend/tags)
- [Backend v3](https://hub.docker.com/r/anant0705/bookstore-backend/tags)

Local URLs after deployment:
- Application: http://localhost:8080
- Prometheus: http://localhost:9090
- Grafana: http://localhost:3300
- Dashboard: http://localhost:3300/d/online-bookstore/online-bookstore-monitoring

These URLs are local to the cluster machine.

Deployment and monitoring evidence: [Report PDF with all 15 screenshots](submission/Anant_Singhal_SSED_Set_A.pdf).

## Deployment

Prerequisites: Docker, kind, kubectl and OpenSSL. Tested with kind 0.30.0 and Kubernetes 1.34.0 under Ubuntu/WSL2. Keep an Ubuntu session running while using the local cluster.

Run in Bash from the repository:

```sh
kind create cluster --name bookstore --image kindest/node:v1.34.0 --config kind-config.yaml
kubectl config use-context kind-bookstore
kubectl apply -f k8s/00-namespace.yaml

kubectl -n bookstore get secret bookstore-db >/dev/null 2>&1 || \
  kubectl -n bookstore create secret generic bookstore-db \
    --from-literal=POSTGRES_USER=bookstore \
    --from-literal=POSTGRES_PASSWORD="$(openssl rand -hex 24)"

kubectl -n bookstore get secret grafana-admin >/dev/null 2>&1 || \
  kubectl -n bookstore create secret generic grafana-admin \
    --from-literal=password="$(openssl rand -hex 16)"

kubectl apply -f k8s/01-configmap.yaml -f k8s/03-database-pvc.yaml \
  -f k8s/04-database.yaml -f k8s/05-backend.yaml \
  -f k8s/06-frontend.yaml -f k8s/09-monitoring.yaml

for name in postgres backend frontend prometheus kube-state-metrics grafana; do
  kubectl -n bookstore rollout status deployment/$name --timeout=300s
done
kubectl -n bookstore get pods,svc,pvc
```

`k8s/02-secret.yaml` documents the Secret structure with a placeholder. Use the commands above to generate real credentials; do not apply the placeholder over an existing Secret. A default StorageClass is required for the PVC.

If Docker Hub rate limits prevent startup, sign in with `docker login`, pull the listed images and import them into kind. With Docker's containerd image store, use an explicit platform:

```sh
for image in anant0705/bookstore-backend:v3 anant0705/bookstore-frontend:v3 postgres:17-alpine prom/prometheus:v3.5.0 grafana/grafana:12.1.1 registry.k8s.io/kube-state-metrics/kube-state-metrics:v2.16.0; do
  docker pull --platform linux/amd64 "$image"
  docker image save --platform linux/amd64 "$image" | \
    docker exec -i bookstore-control-plane ctr -n k8s.io images import --platform linux/amd64 --digests -
done
```

The frontend uses NodePort 30080. kind maps it to localhost:8080; Prometheus and Grafana map to 9090 and 3300. On another cluster, use separate terminals:

```sh
kubectl -n bookstore port-forward service/frontend 8080:80
kubectl -n bookstore port-forward service/prometheus 9090:9090
kubectl -n bookstore port-forward service/grafana 3300:3000
```

Grafana username: `admin`. Retrieve its generated password locally:

```sh
kubectl -n bookstore get secret grafana-admin -o jsonpath='{.data.password}' | base64 -d
```

## Build images

The frontend uses a multi-stage Node/Nginx Dockerfile. The backend uses production dependencies and the non-root `node` user. Both lockfiles are included.

```sh
docker login -u anant0705
docker build -t anant0705/bookstore-frontend:v4 frontend
docker build -t anant0705/bookstore-backend:v4 backend
docker push anant0705/bookstore-frontend:v4
docker push anant0705/bookstore-backend:v4
```

Use a new tag for changed code and update the images in the Deployment manifests before applying them.

## Verification

Open the frontend, load the catalogue and place a demo order. The backend returns a 201 demo response; orders are not persisted. A test book survived PostgreSQL Pod replacement with the same PVC.

Backend startup/liveness probes use `/health`; readiness uses `/health?database=true`. Frontend and backend have CPU/memory requests and limits. ConfigMap and Secret values provide database settings; communication uses Kubernetes Service DNS.

Prometheus scrapes `/metrics` every 10 seconds. HTTP counters exclude health checks and scrapes. kube-state-metrics supplies Pod readiness; kubelet cAdvisor supplies container CPU. All four targets were verified UP.

Required PromQL queries:

```promql
sum(rate(http_requests_total[5m]))
```

Average application requests per second over five minutes.

```promql
sum by (status_code) (http_requests_total)
```

Cumulative requests by status; counters reset on process replacement.

```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```

CPU cores used by containers in the namespace. The dashboard narrows this query to backend containers for its backend CPU panel.

`grafana/exports/Online-Bookstore-Monitoring.json` is the dashboard export. Data source, dashboard provider and alert configuration are in `grafana/provisioning/`. The monitoring manifest contains the ConfigMaps used by the running services. All four dashboard panels were verified with collected data.

## Alert test

The Grafana rule fires when the 5-minute HTTP 5xx ratio exceeds 5% for 2 minutes, evaluated every 10 seconds. Traffic must exceed 0.1 requests/second. Missing 5xx counts mean zero; no traffic is OK. Query errors remain Error.

To generate controlled failures:

```sh
kubectl -n bookstore set env deployment/backend ENABLE_DEMO_ERRORS=true
kubectl -n bookstore rollout status deployment/backend --timeout=180s
for i in $(seq 1 240); do
  curl -s -X POST http://localhost:8080/api/demo/error >/dev/null
  for j in 1 2 3 4; do curl -s http://localhost:8080/api/books >/dev/null; done
  sleep 1
done
kubectl -n bookstore set env deployment/backend ENABLE_DEMO_ERRORS=false
kubectl -n bookstore rollout status deployment/backend --timeout=180s
```

Continue successful catalogue requests until the error ratio falls below the threshold. The actual test reached Pending, Firing, then Normal. Recovery traffic completed 1,755 successful requests with no failures. The controlled endpoint is disabled in the final deployment. External email delivery is not configured.

PostgreSQL storage persists across Pod replacement. Prometheus/Grafana history uses temporary volumes; configuration is reprovisioned from ConfigMaps. Deleting the local kind cluster removes its storage.

The completed work is on `complete-bookstore`.

Pull Request to the instructor repository: https://github.com/atindeRR/SSED-ESE-Set-A/pull/54

Submit the fork URL, this PR URL, project files, and the separate report/screenshots on Moodle.

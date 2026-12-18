# Online Bookstore

SSED ESE Set A (AI316B) · Mohammad Fahim · 2400291520153

The Campus Bookstore lists two starter books and accepts demo orders. Nginx serves the React build and forwards `/api/` to Express. Express reads the catalogue from PostgreSQL. Demo orders return a confirmation without taking payment.

```text
Browser -> Nginx / React -> Express API -> PostgreSQL (PVC)
                               |
                            /metrics
                               |
              cAdvisor and kube-state-metrics -> Prometheus -> Grafana
```

## Prerequisites

On Windows, start Docker Desktop with Linux containers and enable Kubernetes in Settings. A local cluster with a default StorageClass also works. Check the current context before deploying.

```powershell
docker version
kubectl config current-context
kubectl get nodes
kubectl get storageclass
```

For the dedicated Kind cluster created for this submission, use the workspace kubeconfig in each PowerShell session that runs kubectl.

```powershell
$env:KUBECONFIG = (Resolve-Path .npm-cache/bookstore.kubeconfig).Path
kubectl config current-context
```

## Build and run with Docker

```powershell
Copy-Item .env.example .env
docker compose up -d --build
```

Open [http://localhost:8180](http://localhost:8180), check the catalogue and click **Place demo order**. If you change the local password in `.env`, update both `POSTGRES_PASSWORD` and the password in `DATABASE_URL` before the first start. Stop with `docker compose down` before using the same host port for Kubernetes.

Build and optionally publish the images to Docker Hub. Sign in with `docker login` before publishing and make both repositories public for an unauthenticated cluster pull.

```powershell
.\scripts\images.ps1
.\scripts\images.ps1 -Publish
```

Published Docker Hub images

- `fahim05/bookstore-backend:1.0` [Docker Hub](https://hub.docker.com/r/fahim05/bookstore-backend/tags)
- `fahim05/bookstore-frontend:1.0` [Docker Hub](https://hub.docker.com/r/fahim05/bookstore-frontend/tags)

## Deploy to Kubernetes

```powershell
.\scripts\deploy.ps1
```

The script deploys the registry tags above. For local tags on a cluster that shares Docker's image store, run `.\scripts\images.ps1 -Registry ''` and `.\scripts\deploy.ps1 -Registry ''`. Kind and Minikube need their own copy of local images. For Kind, run `kind load docker-image --name bookstore fahim05/bookstore-backend:1.0 fahim05/bookstore-frontend:1.0` after building the default tags, then run the deployment script. Use `-Tag` on both scripts when publishing a new build.

The app runs in `bookstore`. The frontend has NodePort 30080, and the other Services use ClusterIP. PostgreSQL uses a 1 GiB PVC. The script creates the database and Grafana Secrets once and reuses them on subsequent runs. `k8s/02-secret.yaml` is a template. Backend liveness uses `/health` and readiness uses `/health?ready=1` to check PostgreSQL.

Run these forwards in separate PowerShell tabs and leave them open.

```powershell
kubectl -n bookstore port-forward svc/frontend 8180:80
kubectl -n bookstore port-forward svc/backend 3301:3000
kubectl -n monitoring port-forward svc/prometheus 9090:9090
kubectl -n monitoring port-forward svc/grafana 3300:3000
```

| Service | URL |
| --- | --- |
| Bookstore | [http://localhost:8180](http://localhost:8180) |
| Catalogue | [http://localhost:8180/api/books](http://localhost:8180/api/books) |
| Health | [http://localhost:3301/health](http://localhost:3301/health) |
| Metrics | [http://localhost:3301/metrics](http://localhost:3301/metrics) |
| Prometheus targets | [http://localhost:9090/targets](http://localhost:9090/targets) |
| Grafana dashboard | [http://localhost:3300/d/online-bookstore](http://localhost:3300/d/online-bookstore) |

## Prometheus and Grafana

Prometheus scrapes the backend Service, kube-state-metrics, and kubelet cAdvisor every 15 seconds. It keeps cAdvisor CPU series for the bookstore namespace. Express counts API responses using the `status_code` label and exposes Node.js process metrics. Run these in Prometheus after generating some catalogue and order requests and waiting for two or more scrapes.

| Query | Meaning |
| --- | --- |
| `sum(rate(http_requests_total[5m]))` | Average API requests per second over five minutes. |
| `sum by (status_code) (http_requests_total)` | Cumulative request count for each HTTP response code across scraped backend instances. |
| `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))` | CPU cores used by application containers in the bookstore namespace, averaged over five minutes. |

Grafana provisions the data source, four panels and the alert rule at startup. Sign in as `admin`. Retrieve the generated password locally and keep it out of screenshots.

```powershell
$encoded = kubectl -n monitoring get secret grafana-credentials -o jsonpath='{.data.password}'
[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($encoded))
```

Open **Online Bookstore Monitoring** to view API rate, status totals, backend CPU in cores and the number of ready backend pods. The export is [grafana/online-bookstore.json](grafana/online-bookstore.json). After changing startup provisioning, rerun the deployment script and restart the relevant Grafana or Prometheus deployment.

### Alert demo

The Grafana rule checks the five-minute HTTP 5xx percentage every 30 seconds. It fires when the percentage stays above 5% for two minutes and the window contains an estimated 20 or more requests. Open **Alerting → Alert rules** to watch it. With the frontend port-forward running, run the test below. It enables a local demo endpoint for four minutes, sends genuine HTTP 503s, and disables the route afterward. Capture the Firing state while the script runs.

```powershell
.\scripts\alert-demo.ps1
```

The demo replaces the backend pod. Restart the backend port-forward afterward to reopen the health and metrics URLs.

## Verification and cleanup

Keep the forwards open. The verification script checks the frontend, catalogue, order, health, metrics, targets and three queries. Use the optional persistence check on the local exam cluster to insert a test book and restart PostgreSQL.

```powershell
.\scripts\verify.ps1
.\scripts\verify.ps1 -CheckPersistence
```

See [submission report](docs/submission-report.md) for actual results and [evidence checklist](docs/screenshots/README.md) for screenshots.

Stop the forwards with Ctrl+C. The following deletes the dedicated deployment namespaces, including the PostgreSQL claim, and removes Prometheus's cluster permissions.

```powershell
kubectl delete namespace bookstore monitoring
kubectl delete clusterrolebinding bookstore-prometheus
kubectl delete clusterrole bookstore-prometheus
```

## Files

- `frontend/` and `backend/` hold the starter app and Dockerfiles.
- `k8s/` and `monitoring/` hold the app and monitoring manifests.
- `prometheus/` holds scrape targets and the required PromQL.
- `grafana/` holds provisioning files and the dashboard export.
- `scripts/` holds the PowerShell build, deploy, verification and alert demo commands.
- `docs/` holds the original question paper, submission report and evidence.

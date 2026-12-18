# Online Bookstore: Kubernetes, Prometheus, Grafana

Full stack bookstore for the SSED ESE Set A deployment and monitoring assignment. It uses the supplied React/Vite frontend, Node.js/Express API, and PostgreSQL database. The API exposes `/api/books`, `/api/orders`, `/health`, and Prometheus metrics at `/metrics`.

## Architecture

```text
Browser -> frontend Service (NodePort 30080) -> Nginx -> backend Service:3000 -> PostgreSQL Service:5432 -> PVC
                                                   ^
                                                   +-- Prometheus scrapes /metrics
Prometheus -> Grafana dashboard and 5xx alert
```

All application resources use namespace `bookstore`. Kubernetes service DNS is used internally (`backend` and `postgres`). Grafana and Prometheus are also installed in this namespace for a self-contained lab deployment.

## Local environment and deployment status (2026-12-18)

- Docker CLI and Engine 29.9.3 are available; `docker info` verified Engine connectivity (8 CPUs, about 12.4 GB memory).
- kubectl v1.36.1 and Kustomize v5.8.1 (via kubectl) are available. Minikube v1.39.0 with Kubernetes v1.37.0 is running with the Docker driver; the node is Ready.
- Metrics Server is Running and `kubectl top nodes` returned live node metrics. The default `standard` StorageClass dynamically provisioned the new 2 GiB `bookstore/postgres-data` PVC, now Bound.
- Both images built locally and pushed to Docker Hub as `atomvice/bookstore-backend:latest` (digest `sha256:30ffd042e6defb1dacb025b03de97721f302de925f9bc9fd9e165dbb9d2e2da7`) and `atomvice/bookstore-frontend:latest` (digest `sha256:86bc4765a5b23745e8d5bcab83d18292d7f5a6bdd904a57215b54675d3eb654b`). Docker Desktop was already authenticated as `atomvice`; no credentials were read or printed.
- Minikube deployment is running. The backend, frontend, PostgreSQL, Prometheus, kube-state-metrics, and Grafana Pods are Ready; the PostgreSQL PVC remains Bound. Runtime diagnosis and results are recorded in `../evidence/local-setup-verification.md`.
- Backend health/catalogue/order, database persistence, Prometheus scrape/query checks, and Grafana health/provisioning were verified after applying the runtime fixes. Dashboard rendering and alert firing have not been verified in a browser.

The current NodePort, when the frontend rollout succeeds, is `http://192.168.49.2:30080`; use `kubectl port-forward service/frontend 8080:80 -n bookstore` and `http://localhost:8080` as the reliable host access path. The monitoring UIs use local port-forwards at `http://localhost:9090` and `http://localhost:3000` after their Pods start.
## Prerequisites

- Docker Desktop (Linux containers) or Docker Engine.
- A Kubernetes cluster such as Minikube or Kind, with `kubectl` configured.
- A Docker Hub account. Choose your own lowercase Docker Hub namespace; the same value is used for image build/push and Kubernetes deployment.
- PowerShell for the interactive Secret creation script.

Do not commit `.env`, Kubernetes Secret data, Docker credentials, or access tokens. `k8s/02-secret.yaml` is intentionally absent: `scripts/create-secret.ps1` generates both required Secrets through `kubectl` stdin and does not put credentials in repository files or command arguments.

## Build and publish container images

The backend runs on a small Node 22 Alpine image as the non-root `node` user. The frontend uses a Node/Vite build stage and an Nginx runtime stage; Nginx proxies `/api` to the backend Service.

```powershell
$DockerHubUser = 'your-dockerhub-username'
docker build -t "${DockerHubUser}/bookstore-backend:latest" ./backend
docker build -t "${DockerHubUser}/bookstore-frontend:latest" ./frontend
docker login -u $DockerHubUser
docker push "${DockerHubUser}/bookstore-backend:latest"
docker push "${DockerHubUser}/bookstore-frontend:latest"
```

`docker login` will prompt through Docker's secure login flow; never paste a token into this README or chat. `k8s/kustomization.yaml` and `scripts/apply-manifests.ps1` apply the same `$DockerHubUser` value to both image references, so no manifest edits are needed. The build and push must be run on a machine with the Docker daemon available.

## Run locally with Docker Compose

Create an untracked `.env` from the example, set a private local password, and start the stack. If the password contains reserved URL characters, percent-encode it in `DATABASE_URL` (for example, `@` becomes `%40`) while keeping the raw password in `POSTGRES_PASSWORD`:

```powershell
Copy-Item .env.example .env
# Edit .env locally; never commit it.
docker compose up --build
```

Open [http://localhost:8080](http://localhost:8080). The frontend loads `/api/books`, and selecting **Place demo order** writes an order to PostgreSQL. To stop the stack, run `docker compose down`; the named database volume persists.

## Deploy to Kubernetes

Use the same username used for image tagging. The script applies the Namespace, ConfigMap and PVC first, then renders the Kustomize resources with your image namespace and applies them. On first setup it prompts for PostgreSQL and Grafana credentials. If the database Secret already exists, it preserves those PostgreSQL credentials so rerunning deployment cannot desynchronize them from the initialized database; it prompts only for the Grafana admin password:

```powershell
$DockerHubUser = 'your-dockerhub-username'
.\scripts\apply-manifests.ps1 -DockerHubUser $DockerHubUser
```

The script requires passwords with at least 12 characters and places each Secret directly in the cluster; secret values are not written to files, echoed, or committed. Keep the Grafana password available for sign-in. The database URL is built from the ConfigMap host, port, and database name, with the username and password URL-encoded. To rotate a database password, update the PostgreSQL role and Kubernetes Secret together using a coordinated procedure; changing only the Secret will break connections to an already initialized database. For clusters without a default StorageClass, configure one or create a matching PV before applying the PVC. HPA requires Metrics Server; omit `08-hpa.yaml` from `k8s/kustomization.yaml` if the cluster does not provide resource metrics. `07-ingress.yaml` is optional and requires an Nginx Ingress controller; the default access method is NodePort.

Check resources and application responses:

```powershell
kubectl get pods,svc,pvc -n bookstore
kubectl rollout status deployment/postgres -n bookstore
kubectl rollout status deployment/backend -n bookstore
kubectl rollout status deployment/frontend -n bookstore
kubectl get pvc -n bookstore
kubectl port-forward service/frontend 8080:80 -n bookstore
```

Browse [http://localhost:8080](http://localhost:8080). In a second terminal, verify the backend catalogue and demo order through the frontend service proxy:

```powershell
Invoke-RestMethod http://localhost:8080/api/books
Invoke-RestMethod -Method Post -Uri http://localhost:8080/api/orders -ContentType 'application/json' -Body '{"bookIds":[1]}'
```

On Minikube, `minikube service frontend -n bookstore --url` can provide a direct NodePort URL. The cluster-assigned port is `30080` on the node. The backend Service is ClusterIP only; it is not exposed to the host.

## Prometheus and Grafana

Prometheus discovers endpoints in `bookstore`, keeps only the backend Service's named `http` port, and scrapes `/metrics` every 15 seconds. It also scrapes kube-state-metrics and the cluster's kubelet cAdvisor endpoint for Pod readiness and CPU metrics. The monitoring manifests include the required ServiceAccount/RBAC. The kubelet/cAdvisor target depends on cluster API proxy permissions and network policy; inspect its target state on your cluster.

Forward the UIs in separate terminals:

```powershell
kubectl port-forward service/prometheus 9090:9090 -n bookstore
kubectl port-forward service/grafana 3000:3000 -n bookstore
```

- Prometheus: [http://localhost:9090](http://localhost:9090), then **Status → Targets**. `bookstore-backend` should be UP.
- Grafana: [http://localhost:3000](http://localhost:3000), sign in as `admin` using the password entered into the Secret script. The Prometheus data source and **Online Bookstore Monitoring** dashboard are provisioned automatically.
- Dashboard export: [grafana/dashboards/online-bookstore.json](grafana/dashboards/online-bookstore.json).

To inspect the backend metrics endpoint directly, in another terminal run `kubectl port-forward service/backend 3000:3000 -n bookstore`, then open [http://localhost:3000/metrics](http://localhost:3000/metrics). It includes `http_requests_total` labeled by method, route, and status code, along with `prom-client` process/runtime metrics.

Required PromQL (namespace filters are added so the queries select this deployment):

1. HTTP request rate (requests per second over a rolling five-minute window):
   `sum(rate(http_requests_total{namespace="bookstore"}[5m]))`
2. Total HTTP requests grouped by response code:
   `sum by (status_code) (http_requests_total{namespace="bookstore"})`
3. CPU cores used by non-infrastructure containers in the bookstore namespace:
   `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))`

Run each expression in Prometheus **Graph** or Grafana **Explore**. Dashboard panels show request rate, status code totals, backend CPU usage, and ready backend Pod count. CPU depends on cAdvisor availability. Readiness depends on kube-state-metrics, deployed by `09-monitoring.yaml` and scraped from its Service.

## HTTP 5xx alert

Grafana file provisioning creates the Grafana-managed rule **Bookstore HTTP 5xx rate above 5%** from [grafana/provisioning/alerting/bookstore-alerts.yml](../grafana/provisioning/alerting/bookstore-alerts.yml). The same rule is mounted as `/etc/grafana/provisioning/alerting/alerting.yml` by `k8s/09-monitoring.yaml` and loaded at Grafana startup. It evaluates every 15 seconds; the Prometheus instant query returns a series only when the 5xx percentage exceeds 5% and total traffic exceeds `0.1` requests/second. Grafana's `for: 2m` requires the condition to remain true for two minutes. The separate Prometheus rule in `prometheus/alert-rules.yml` provides independent Prometheus alert evaluation. View Grafana **Alerting → Alert rules** for the Grafana-managed rule state. No external notification contact is configured.

To demonstrate the firing state on a disposable lab cluster, after baseline monitoring is healthy, temporarily stop PostgreSQL and generate sustained catalogue traffic. PostgreSQL interruption causes `/api/books` to return HTTP 500; maintain more than 0.1 requests/second until the five-minute rate window has filled, then wait two further minutes. Restore PostgreSQL immediately afterward. This deliberately interrupts the demo service; do not run it against a shared or production database.

```powershell
kubectl scale deployment/postgres --replicas=0 -n bookstore
1..1800 | ForEach-Object { try { Invoke-WebRequest http://localhost:8080/api/books -UseBasicParsing | Out-Null } catch {}; Start-Sleep -Milliseconds 250 }
# Inspect Prometheus Alerts and Grafana Alert rules, then restore the database:
kubectl scale deployment/postgres --replicas=1 -n bookstore
kubectl rollout status deployment/postgres -n bookstore
```

The loop is a controlled traffic generator; extend it until the alert has been pending/firing, then restore the database. The alert is expected to clear after the 5-minute rate window observes healthy responses.

## Verification and evidence checklist

Capture screenshots or terminal output for final submission. The environment, image build/push, static validation, and key runtime checks are recorded in `../evidence/local-setup-verification.md`. Capture screenshots of the live cluster and monitoring UIs for submission:

- [ ] `docker images` with both tagged images; Docker Hub pages showing both pushed tags.
- [ ] `kubectl get pods,svc,pvc -n bookstore`, with workloads Ready and PVC Bound.
- [ ] Browser showing the catalogue, plus a successful demo order response.
- [ ] `/metrics` output including `http_requests_total` and process metrics.
- [ ] Prometheus Targets showing backend UP and the three PromQL query results.
- [ ] Grafana dashboard with all four populated panels.
- [ ] Grafana/Prometheus alert rule showing pending/firing during the controlled test, then normal after recovery.
- [ ] GitHub fork URL and Pull Request URL for Moodle.

## Troubleshooting

- **ImagePullBackOff:** confirm the image references use your registry username and both images were pushed; for a private registry, create an image pull Secret and attach it to the app Pod specs.
- **Pods waiting for Secret:** run `scripts/create-secret.ps1` after the namespace exists. Never commit secret values.
- **PVC Pending:** install/enable a default StorageClass or provision a PV satisfying the 2 GiB ReadWriteOnce claim.
- **Backend not Ready / DB connection errors:** check `kubectl logs deployment/backend -n bookstore` and `kubectl logs deployment/postgres -n bookstore`; confirm both Secret keys exist and PostgreSQL is Ready.
- **PostgreSQL password authentication failure after rerunning setup:** the initialized database keeps its original role password on the PVC. The setup script now preserves an existing `bookstore-db` Secret. For an existing cluster, restore the Secret to the live DB credentials or perform a coordinated password rotation; do not recreate the PVC.
- **Frontend displays unavailable:** confirm backend rollout and `kubectl get endpoints backend -n bookstore`; Nginx proxies same-origin `/api` to the `backend` Service.
- **HPA unknown metrics:** install/enable Metrics Server or omit the optional HPA resource.
- **CPU panel empty:** confirm the `kubernetes-cadvisor` Prometheus target is UP and that kubelet cAdvisor metrics are available to Prometheus.
- **Grafana sign-in:** use the admin password supplied to the secret script. Kubernetes Secret values are not recoverable from this repository; rotate by rerunning the script and restarting Grafana if necessary.

## Assessment mapping (100 marks)

| Rubric area | Implementation |
|---|---|
| Q1 Dockerfiles/builds (6) | `backend/Dockerfile`, multi-stage `frontend/Dockerfile`, ignore files |
| Q1 tagging/registry (4) | Explicit build/tag/push commands above; registry publishing requires Docker Hub authentication |
| Q1 Kubernetes resources (10) | Namespace, PostgreSQL/backend/frontend Deployments and Services |
| Q1 ConfigMap/Secret (4) | ConfigMap plus interactive in-cluster Secret generation |
| Q1 PVC/persistence (4) | 2 GiB PostgreSQL PVC mounted to database data directory |
| Q1 exposure/connectivity (4) | NodePort frontend, Nginx API proxy, in-namespace Service DNS |
| Q1 limits/probes (4) | CPU/memory requests and limits; backend health probes |
| Q1 demo/evidence (4) | Catalogue/order commands and evidence checklist |
| Q1 documentation (4) | This setup, URL, verification, and troubleshooting guide |
| Q2 metrics (6) | `prom-client` HTTP counter, default process metrics, `/metrics` |
| Q2 scrape/target (6) | Kubernetes endpoint discovery and Prometheus target verification steps |
| Q2 PromQL (8) | Three documented queries with interpretation |
| Q2 dashboard (15) | Provisioned data source and four-panel export |
| Q2 alert (10) | 5xx percentage, >5%, 2m `for`, minimum traffic guard |
| Q2 docs/evidence (5) | Reproduction steps and explicit evidence checklist |

## GitHub submission

The assignment requires a fork of the instructor repository, meaningful commits pushed to that fork, and a Pull Request back to the instructor repository. Verify that `origin` is your personal fork before pushing; never push directly to the instructor repository. Include your name, university roll number, deployment details, application URL, and task summary in the PR description. Add your actual cluster URLs and evidence screenshots before Moodle submission.

# Online Bookstore on Kubernetes

**SSED AI316B, Set A**

Mohd Saif, university roll number 2400291520154

KIET Group of Institutions

[Student fork](https://github.com/MohdSaif2884/SSED-ESE-Set-A) / [Pull request #2](https://github.com/atindeRR/SSED-ESE-Set-A/pull/2) / [Assignment](docs/assignment.md) / [Evidence](evidence/)

The React catalogue and Express API use the same PostgreSQL database for both questions. The live test returned two books, accepted a browser order with HTTP 201 and retained that order when the database Pod was replaced. Prometheus scraped three targets. Grafana monitored the application and evaluated a controlled 5xx test.

## Q1. Deploy the bookstore

### Published container images

| Component | Docker Hub tag | Image design |
| --- | --- | --- |
| Frontend | [mohdsaif2884/ssed-bookstore-frontend:1.0.0](https://hub.docker.com/r/mohdsaif2884/ssed-bookstore-frontend/tags) | Node 22 builds Vite assets. Unprivileged Nginx serves them on 8080 and proxies the API. |
| Backend | [mohdsaif2884/ssed-bookstore-backend:1.0.0](https://hub.docker.com/r/mohdsaif2884/ssed-bookstore-backend/tags) | Node 22 Alpine runs as the node user with locked production dependencies. |

The manifests use the published Linux/amd64 images. [Build and push output](evidence/02-image-builds-and-pushes.txt) records both SHA-256 digests. To publish your own build, sign in with `docker login` and use your Docker Hub account in the following PowerShell commands. Then update the two image references in `k8s/05-backend.yaml` and `k8s/06-frontend.yaml`.

```powershell
$account = Read-Host "Docker Hub username"
foreach ($service in 'frontend','backend') {
    $image = "$account/ssed-bookstore-${service}:1.0.0"
    docker build --provenance=false -t $image $service
    docker push $image
}
```

### Start a local cluster

Use Docker Desktop in Linux container mode, Kind 0.30.0, kubectl with Kustomize, Git and PowerShell. The tested single-node cluster runs Kubernetes 1.34.0 with the default Kind storage class. Allow access to Docker Hub and registry.k8s.io. Run the following from the directory where you want the checkout.

```powershell
git clone https://github.com/MohdSaif2884/SSED-ESE-Set-A.git
Set-Location SSED-ESE-Set-A
$env:KUBECONFIG = Join-Path $PWD 'books.kubeconfig'
kind create cluster --name set-a-books --config kind.yaml --kubeconfig $env:KUBECONFIG --wait 180s
./scripts/deploy.ps1
```

For an existing local cluster of the same name, set the kubeconfig path and use `kind get kubeconfig --name set-a-books | Set-Content -Encoding ascii $env:KUBECONFIG` instead of creating another cluster. Confirm the current context before deploying. The script creates the namespace, generates unique database and Grafana passwords on first use, reuses the Secret on subsequent runs and applies the Kustomization. The Secret template requires this initialization step. Never commit a kubeconfig or a populated Secret.

| Local service | URL on the Docker host | Kubernetes routing |
| --- | --- | --- |
| Campus Bookstore | [http://127.0.0.1:18080](http://127.0.0.1:18080) | NodePort 30080 to Nginx |
| Books | [GET /api/books](http://127.0.0.1:18080/api/books) | Nginx to backend:3000 |
| Orders | [POST /api/orders](http://127.0.0.1:18080/api/orders) | JSON with a bookIds array |
| Readiness | [/health?ready=1](http://127.0.0.1:18080/health?ready=1) | API and database check |
| Metrics | [/metrics](http://127.0.0.1:18080/metrics) | Express prom-client |
| Prometheus | [Targets](http://127.0.0.1:19090/targets) and [queries](http://127.0.0.1:19090/query) | NodePort 30090 |
| Grafana | [Online Bookstore Monitoring](http://127.0.0.1:13010/d/bookstore-monitor/online-bookstore-monitoring) and [alert rule](http://127.0.0.1:13010/alerting/grafana/bookstore-5xx/view) | NodePort 30310 |

These addresses work on the machine running the Kind cluster. Kind binds the three ports to loopback. This lab enables anonymous Grafana viewing and uses a self-signed kubelet certificate. Restrict access and configure trusted certificates before using it on shared infrastructure. Prometheus and Grafana use temporary storage. Grafana reprovisions its dashboard and rule on startup.

### Verify Q1

```powershell
kubectl get pods,svc,pvc -n bookstore
kubectl get configmap bookstore-config -n bookstore
kubectl get secret bookstore-credentials -n bookstore
kubectl describe deployment backend -n bookstore
$base = 'http://127.0.0.1:18080'
Invoke-RestMethod "$base/health?ready=1"
Invoke-RestMethod "$base/api/books"
Invoke-WebRequest "$base/api/orders" -Method Post -ContentType 'application/json' -Body '{"bookIds":[1]}' | Select-Object StatusCode,Content
```

The catalogue shows two titles. Select **Place demo order** to receive an order number. The first browser order was [ORD-0001](evidence/10-order-accepted.png). An empty array returns HTTP 400. Nginx uses the backend ClusterIP and Express receives `DATABASE_URL` assembled from the ConfigMap and Secret. The database address is `postgres.bookstore.svc.cluster.local:5432`. The backend liveness probe uses `/health`, while readiness checks the database with `/health?ready=1`. [Resource settings and probes](evidence/07-resources-and-probes.txt) show both app containers.

PostgreSQL uses a 1 GiB ReadWriteOnce claim and the Recreate strategy. To repeat the [persistence test](evidence/08-postgres-persistence.txt), run the SELECT before and after restarting the database Deployment. Expect brief API unavailability while the single database Pod restarts.

```powershell
kubectl exec -n bookstore deploy/postgres -- psql -U bookstore -d bookstore -c 'SELECT * FROM orders ORDER BY id LIMIT 3'
kubectl rollout restart -n bookstore deployment/postgres
kubectl rollout status -n bookstore deployment/postgres
kubectl exec -n bookstore deploy/postgres -- psql -U bookstore -d bookstore -c 'SELECT * FROM orders ORDER BY id LIMIT 3'
```

## Q2. Monitor the same deployment

The [scrape configuration](prometheus/prometheus.yml) polls the backend Service, kube-state-metrics and kubelet cAdvisor every 10 seconds. The counter excludes probes and scrapes. The backend also emits Node.js process metrics. kube-state-metrics watches Pods in this namespace only. Prometheus retains namespace CPU samples from cAdvisor. See the [three UP targets](evidence/13-prometheus-targets.png).

Run the following for two minutes to populate the time series. Wait for at least two scrapes. Then paste the queries from [queries.promql](prometheus/queries.promql) into Prometheus.

```powershell
Get-Content -Raw scripts/traffic.js | kubectl exec -i -n bookstore deploy/backend -- node - 120 normal
```

| PromQL | Interpretation and screenshot |
| --- | --- |
| `sum(rate(http_requests_total[5m]))` | [Mean application requests per second](evidence/14-request-rate.png) over five minutes. |
| `sum by (status_code) (http_requests_total)` | [Cumulative response counts](evidence/15-status-codes.png) grouped by status since the backend started. |
| `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))` | [CPU cores across the namespace](evidence/16-namespace-cpu.png), excluding empty and infrastructure container labels. |

Grafana uses the [provisioned Prometheus data source](grafana/datasource.yaml). The [dashboard](evidence/18-grafana-dashboard.png) shows request rate, status totals, backend-only CPU and ready backend Pods. [dashboard.json](grafana/dashboard.json) is the provisioning source. [dashboard-export.json](grafana/dashboard-export.json) is the saved export from the running Grafana API with the database ID cleared for import. The exported panels reference data source UID `bookstore-prom`.

### Exercise the Grafana alert

[Bookstore HTTP 5xx above 5 percent](grafana/alert.yaml) evaluates every 10 seconds. It divides the five-minute 5xx rate by the total rate and multiplies by 100. The denominator is clamped, missing series default to zero and the result is zero below 0.1 requests per second. The percentage must stay strictly above 5 for two consecutive minutes. No external notifications are configured.

```powershell
Get-Content -Raw scripts/traffic.js | kubectl exec -i -n bookstore deploy/backend -- node - 230 errors
Get-Content -Raw scripts/traffic.js | kubectl exec -i -n bookstore deploy/backend -- node - 330 normal
```

The first run sends one HTTP 503 for every two successful catalogue requests via Pod loopback. The test route rejects non-loopback calls and Nginx blocks it. Observe [Pending](evidence/20-alert-pending.png), [Firing](evidence/21-alert-firing.png), then [Normal](evidence/23-alert-recovered.png) as the errors leave the five-minute window. If administrative access is needed, sign in as `admin` with the generated GRAFANA_PASSWORD in the bookstore-credentials Secret. Keep the password out of screenshots.

### Submission evidence

The [alert history](evidence/23c-alert-history.png) shows Pending at 09:54:20 IST (5.84%), Alerting at 09:56:20 (15.30%) and Normal at 10:01:50 (4.73%). The test produced 161 controlled 503 responses and 322 successful requests before switching to successful requests only.

The [evidence directory](evidence/) contains direct captures of Docker Desktop, Docker Hub, GitHub, the bookstore, Prometheus, Grafana, JupyterLab and Playwright Trace Viewer. The [image checksums](evidence/SHA256SUMS) cover the numbered screenshots. The text files contain earlier command output or extracts for reference.

- [Local image IDs](evidence/02-docker-desktop.jpg) match the published Docker Hub tags and [running Pod image digests](evidence/02d-image-digests.png).
- The [executed notebooks](evidence/notebooks/) record the actual kubectl, PostgreSQL and HTTP checks while the cluster was running. To reproduce them, point KUBECONFIG at the running Kind cluster, open them with a Python kernel in JupyterLab on Windows and run the cells. The HTTP test creates a demo order.
- [Browser network activity](evidence/10b-api-tests.png) shows GET books returning 200 and POST orders returning 201. The [response](evidence/10e-orders-response.png) contains ORD-0003. The [separate API check](evidence/10h-api-checks.png) created ORD-0004 and received 400 for an empty list.
- The GitHub PR screenshots show the submission at the time it was opened. Later commits add verification evidence to the same PR.

Measurements change between scrapes. One HTTP 500 occurred during the PostgreSQL replacement test. HTTP 503 responses came from the controlled test. The original [Set A requirements](docs/assignment.md) are preserved separately.


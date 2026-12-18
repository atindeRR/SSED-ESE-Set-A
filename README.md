# Online Bookstore — Set A

Full stack bookstore for the ESE deployment and monitoring assignment. It contains a React/Vite frontend, Express/PostgreSQL API, Docker build files, Kubernetes manifests, Prometheus scrape and alert configuration, and a provisioned Grafana dashboard.

## What is included

- Catalogue endpoint `GET /api/books` and demo order endpoint `POST /api/orders`.
- Prometheus metrics at `/metrics`, including `http_requests_total` labelled by method, normalized route, and status code, plus default process/runtime metrics from `prom-client`.
- Health endpoint `/health` that checks PostgreSQL connectivity.
- Kubernetes namespace, deployments, services, ConfigMap, Secret, PostgreSQL PVC, probes, resource requests/limits, NodePort, optional Ingress, HPA, Prometheus and Grafana.
- Grafana dashboard export: `grafana/dashboards/bookstore-monitoring.json`.

## Submission metadata

- Student: Akash Kumar Gupta
- University roll number: 202401100300025
- Docker Hub account: [akashkr03](https://hub.docker.com/u/akashkr03)
- Backend image: [akashkr03/bookstore-api](https://hub.docker.com/r/akashkr03/bookstore-api)
- Frontend image: [akashkr03/bookstore-frontend](https://hub.docker.com/r/akashkr03/bookstore-frontend)
- GitHub fork: [Akash030807/SSED-ESE-Set-A](https://github.com/Akash030807/SSED-ESE-Set-A)
- Pull request: [#61 to the instructor repository](https://github.com/atindeRR/SSED-ESE-Set-A/pull/61)

## Local run with Docker Compose

From the repository root:

```sh
docker compose up --build
```

Open the app at http://localhost:8080, Prometheus at http://localhost:9090, and Grafana at http://localhost:3001 (user `admin`, password `change-me-local-only` unless `GRAFANA_PASSWORD` is set). The Compose password defaults are for local evaluation only; set `POSTGRES_PASSWORD` and `GRAFANA_PASSWORD` before any shared deployment. Grafana provisions the Prometheus datasource, dashboard, and alert rule from `grafana/`.

Test an order with:

```sh
curl -s http://localhost:8080/api/books
curl -s -X POST http://localhost:8080/api/orders -H 'Content-Type: application/json' -d '{"bookIds":[1]}'
curl -s http://localhost:8080/metrics | grep http_requests_total
```

## Build and publish images

Replace `YOUR_DOCKERHUB_USERNAME` with the account that will host the images. Registry login and a push require that account's credentials, so these steps must be run by the account owner:

```sh
docker login
docker build -t akashkr03/bookstore-api:1.0.0 ./backend
docker build -t akashkr03/bookstore-frontend:1.0.0 ./frontend
docker push akashkr03/bookstore-api:1.0.0
docker push akashkr03/bookstore-frontend:1.0.0
```

The image references in the Kubernetes manifests already use these names. The frontend uses same-origin `/api` calls; its Nginx container forwards them to the Kubernetes `backend` Service.

## Kubernetes deployment

Requirements: a working Kubernetes context, `kubectl`, a default StorageClass for dynamic PVC provisioning, and (for Ingress only) an NGINX Ingress Controller. NodePort works without Ingress. Replace the password placeholders in `k8s/02-secret.yaml` with strong values; use alphanumeric passwords to avoid URL-escaping issues in `DATABASE_URL`. Do not commit real credentials.

Apply the namespace first, then provision Grafana files as ConfigMaps and apply the workloads:

```sh
docker build -t akashkr03/bookstore-api:1.0.0 ./backend
docker build -t akashkr03/bookstore-frontend:1.0.0 ./frontend
minikube image load akashkr03/bookstore-api:1.0.0
minikube image load akashkr03/bookstore-frontend:1.0.0
kubectl apply -f k8s/00-namespace.yaml
kubectl create configmap grafana-datasources -n bookstore --from-file=prometheus.yml=grafana/provisioning/datasources/prometheus.yml
kubectl create configmap grafana-dashboard-provider -n bookstore --from-file=default.yml=grafana/provisioning/dashboards/default.yml
kubectl create configmap grafana-dashboard -n bookstore --from-file=bookstore-monitoring.json=grafana/dashboards/bookstore-monitoring.json
kubectl create configmap grafana-alerting -n bookstore --from-file=bookstore-alerts.yml=grafana/provisioning/alerting/bookstore-alerts.yml
kubectl apply -f k8s/01-configmap.yaml
kubectl apply -f k8s/02-secret.yaml
kubectl apply -f k8s/03-database-pvc.yaml
kubectl apply -f k8s/04-database.yaml
kubectl apply -f k8s/05-backend.yaml
kubectl apply -f k8s/06-frontend.yaml
kubectl apply -f k8s/07-ingress.yaml  # optional; needs ingress-nginx
kubectl apply -f k8s/08-hpa.yaml      # optional; requires a working metrics-server
kubectl apply -f k8s/09-monitoring.yaml
kubectl get pods,svc,pvc -n bookstore
kubectl rollout status deployment/postgres -n bookstore
kubectl rollout status deployment/backend -n bookstore
kubectl rollout status deployment/frontend -n bookstore
```

The Grafana ConfigMap commands are intentionally separate because Kubernetes ConfigMaps do not preserve arbitrary nested local directories. For a repeatable re-apply, add `--dry-run=client -o yaml | kubectl apply -f -` to each `kubectl create configmap` command, or delete the old ConfigMap before recreating it.

For local access without Ingress, use `minikube service -n bookstore frontend --url` (NodePort 30081), or run `kubectl port-forward -n bookstore svc/frontend 8080:80` and open http://localhost:8080. Grafana is at `http://<node-ip>:30300` (default username `admin`; password is `GRAFANA_PASSWORD` from the Secret). Prometheus can be opened with `kubectl port-forward -n bookstore svc/prometheus 9090:9090` at http://localhost:9090.

During the current local demo, port-forwards are open at http://127.0.0.1:18081 (app), http://127.0.0.1:19090 (Prometheus), and http://127.0.0.1:13004 (Grafana). These are session ports; rerun the port-forward commands above if they are no longer active. To retrieve the generated local Grafana password, run `kubectl get secret bookstore-db-secret -n bookstore -o jsonpath='{.data.GRAFANA_PASSWORD}' | base64 -d`.

The PostgreSQL claim requests 2 GiB. If the cluster has no default StorageClass, configure one or provision a matching PersistentVolume before applying the claim. Ingress uses the `nginx` class. HPA needs metrics-server. The Prometheus backend scrape uses Kubernetes pod discovery scoped to `bookstore`; the provided Role grants only pod read access in that namespace.

The HPA manifest is optional for this assignment. In the local Minikube run captured here, metrics-server could not scrape the Docker-driver kubelet, so the HPA was left unapplied. Apply it on a cluster where `kubectl top pods` returns resource metrics.

## Monitoring and query notes

Prometheus scrapes each backend Pod at `/metrics` every 15 seconds. Check **Status → Targets** and confirm the `bookstore-backend` targets are `UP`. Default runtime and process metrics are emitted by `prom-client`. Run the assignment queries in Prometheus:

```promql
sum(rate(http_requests_total[5m]))
```

Request rate in requests per second.

```promql
sum by (status_code) (http_requests_total)
```

Cumulative requests grouped by HTTP response status.

```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```

CPU cores consumed by containers. The Kubernetes Prometheus config scrapes cAdvisor through the API server's node proxy and grants Prometheus read access to node metadata and `nodes/proxy`; clusters that disable cAdvisor or node proxying need a kube-prometheus-stack installation instead. Compose mode does not include Kubernetes CPU metrics, so that dashboard panel is populated only in Kubernetes. Backend scrape availability appears in the dashboard as an `up`-based proxy; true Pod readiness can be shown by adding kube-state-metrics and querying `kube_pod_status_ready`.

Grafana provisions the **Online Bookstore Monitoring** dashboard and a 30-second evaluation group with the **Bookstore HTTP 5xx rate above 5 percent** alert. It uses a five-minute rate window, requires traffic above 0.05 requests/second, and must remain over 5% for two minutes. No-data is not treated as an alert. Email delivery is not configured.

To exercise metrics, generate successful requests using the curl examples above, then check `http_requests_total` and the dashboard. For a controlled 5xx test, temporarily direct traffic to a test route that returns 500 and send enough requests for the minimum-traffic and two-minute conditions, then remove the route. Do not change production endpoints solely for a demo.

## Submission checklist

- Add your Docker Hub image URLs and deployed application URL here after publishing/deploying.
- Local deployment, Prometheus targets, Grafana panels, and firing alert screenshots plus a verification record are included under `evidence/`.
- The assignment requires a fork, commits pushed to that fork, and a pull request to the instructor repository. This source tree is prepared locally; fork creation, image publishing, live cluster evidence, and PR submission still require your GitHub/registry identity and an available Kubernetes cluster.
- Include your name and university roll number in the PR description. Do not put credentials in the repository.

# Online Bookstore — SSED Set A

**Student:** Vivek Kumar · **University registration:** 202401100300282

The supplied React/Vite catalogue uses Nginx to proxy same-origin API calls to the Express backend. PostgreSQL stores the catalogue on a persistent volume. Prometheus scrapes the same backend and Kubernetes cAdvisor, and Grafana provisions the dashboard and alert.

## Deployment links

| Component | Local URL |
|---|---|
| Application | http://localhost:8088 |
| Books API | http://localhost:8088/api/books |
| Backend metrics | http://localhost:8088/metrics |
| Prometheus | http://localhost:9090 |
| Grafana | http://localhost:3001 |
| Dashboard | http://localhost:3001/d/online-bookstore/online-bookstore-monitoring |
| Alert rules | http://localhost:3001/alerting/list |

Fork: https://github.com/vivvvekk/SSED-ESE-Set-A

## Q1 — Build, publish and deploy

The images are available in the local Docker Registry v2 on port 5001. The Docker Hub push was rejected due to insufficient token scope, so the accessible local registry was used for successful pushes.

- Backend: http://localhost:5001/v2/ssed-bookstore-backend/tags/list
- Frontend: http://localhost:5001/v2/ssed-bookstore-frontend/tags/list

Build and publish (start a registry on port 5001 if one does not already exist):

~~~powershell
docker run -d --name bookstore-registry -p 5001:5000 registry:2
docker build -t localhost:5001/ssed-bookstore-backend:1.0.0 backend
docker build -t localhost:5001/ssed-bookstore-frontend:1.0.0 frontend
docker push localhost:5001/ssed-bookstore-backend:1.0.0
docker push localhost:5001/ssed-bookstore-frontend:1.0.0
~~~

Minikube with Docker driver can import the published images under their existing tags. On Windows, using a tar archive avoids a Minikube dependency on WMIC.

~~~powershell
minikube start --driver=docker
docker pull localhost:5001/ssed-bookstore-backend:1.0.0
docker pull localhost:5001/ssed-bookstore-frontend:1.0.0
docker save -o bookstore-images.tar localhost:5001/ssed-bookstore-backend:1.0.0 localhost:5001/ssed-bookstore-frontend:1.0.0
docker cp bookstore-images.tar minikube:/tmp/bookstore-images.tar
docker exec minikube docker load -i /tmp/bookstore-images.tar
pwsh -File deploy.ps1
kubectl -n bookstore get pods,svc,pvc
~~~

The manifests use the bookstore namespace, a ClusterIP for PostgreSQL and backend, NodePort 30080 for frontend, ConfigMap for ports and host, Secret for demo credentials, PVC, CPU/memory constraints and HTTP health probes. The backend forms its database URL using Kubernetes Service DNS. Replace the demo Secret credentials for a real deployment.

Forward ports in three separate terminals:

~~~powershell
kubectl -n bookstore port-forward svc/frontend 8088:80
kubectl -n bookstore port-forward svc/prometheus 9090:9090
kubectl -n bookstore port-forward svc/grafana 3001:3000
~~~

Browse the catalogue and click Place demo order, or verify with:

~~~powershell
Invoke-RestMethod http://localhost:8088/api/books
Invoke-RestMethod http://localhost:8088/api/orders -Method Post -ContentType application/json -Body '{"bookIds":[1]}'
Invoke-WebRequest http://localhost:8088/metrics
~~~

## Q2 — Monitoring

Prometheus uses the backend Service DNS and the kubelet cAdvisor endpoint through API server proxy RBAC. On other clusters, adjust the node name in prometheus/prometheus.yml or configure discovery for all nodes. Grafana uses the provisioned Prometheus datasource and dashboard JSON. The fourth panel displays backend scrape availability because kube-state-metrics is optional.

### PromQL

| Query | Interpretation |
|---|---|
| sum(rate(http_requests_total[5m])) | Aggregate requests per second over the last five minutes. |
| sum by (status_code) (http_requests_total) | Cumulative completed HTTP requests for each status code. |
| sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m])) | Total namespace container CPU consumption in cores averaged over five minutes. |

The backend CPU panel filters the same cAdvisor metric to container="backend". The availability panel uses up{job="bookstore-backend"}.

### Alert

The provisioned Grafana rule evaluates every 15 seconds, and fires after the percentage of 5xx API requests exceeds 5% for two minutes. The denominator is clamped and at least ten requests in five minutes are required. Health probes and monitoring scrapes are excluded from API error-rate calculation. A demo-only endpoint returns HTTP 503 when ENABLE_DEMO_ERRORS=true. Disable this variable after demonstrations.

~~~powershell
$end = (Get-Date).AddMinutes(3)
while ((Get-Date) -lt $end) {
  try { Invoke-WebRequest http://localhost:8088/api/demo-error -ErrorAction Stop | Out-Null } catch {}
  Start-Sleep -Milliseconds 500
}
~~~

Use the Prometheus targets page, query page, Grafana dashboard and alert rules page to verify live data. See the evidence directory for captured runtime output and screenshots.

## Question paper

The original assignment requirements are preserved in QUESTION-PAPER.md.

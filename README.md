# Online Bookstore - SSED ESE Set A

**Name:** Saloni Singh  
**University roll number:** 2400291520210  
**GitHub:** `jiyasinghpramod2448`  
**Submission date:** 18 December 2026

## Architecture

```mermaid
flowchart LR
  U[Browser] --> F[Frontend / Nginx]
  F -->|/api| B[Backend / Express]
  B --> P[(PostgreSQL)]
  PR[Prometheus] -->|/metrics| B
  PR -->|cAdvisor| K[Kubernetes Kubelet]
  PR --> KSM[Kube State Metrics]
  G[Grafana] --> PR
```

## Deployment details

- Cluster: **Kind** (`kind-ssed-kind`)
- Application namespace: `bookstore`
- Monitoring namespace: `monitoring`
- PostgreSQL storage: `postgres-pvc`, 1Gi

## Container images

- Backend: `docker.io/salonisingh2448/bookstore-backend:v1`, `:v2`, `:latest`
- Frontend: `docker.io/salonisingh2448/bookstore-frontend:v1`, `:v2`, `:latest`
- Docker Hub: <https://hub.docker.com/r/salonisingh2448/bookstore-backend> and <https://hub.docker.com/r/salonisingh2448/bookstore-frontend>

## Prerequisites

- Docker Desktop
- `kubectl`, `kind`, `helm`, `node`, `npm`, `gh`
- GitHub and Docker Hub authentication

## Reproducible setup

```powershell
cd C:\Users\jiyas\OneDrive\Documents\Desktop\esessed\SSED-ESE-Set-A
kind create cluster --name ssed-kind
kubectl config use-context kind-ssed-kind
kubectl apply -f https://raw.githubusercontent.com/kubernetes/ingress-nginx/controller-v1.12.0/deploy/static/provider/kind/deploy.yaml
kubectl apply -f https://github.com/kubernetes-sigs/metrics-server/releases/latest/download/components.yaml
kubectl label node ssed-kind-control-plane ingress-ready=true --overwrite

docker build -t salonisingh2448/bookstore-backend:v1 -t salonisingh2448/bookstore-backend:v2 -t salonisingh2448/bookstore-backend:latest ./backend
docker build -t salonisingh2448/bookstore-frontend:v1 -t salonisingh2448/bookstore-frontend:v2 -t salonisingh2448/bookstore-frontend:latest ./frontend
docker push salonisingh2448/bookstore-backend:v1
docker push salonisingh2448/bookstore-backend:v2
docker push salonisingh2448/bookstore-backend:latest
docker push salonisingh2448/bookstore-frontend:v1
docker push salonisingh2448/bookstore-frontend:v2
docker push salonisingh2448/bookstore-frontend:latest

docker compose up -d
kind load docker-image --name ssed-kind salonisingh2448/bookstore-backend:v2 salonisingh2448/bookstore-frontend:v2
kubectl apply -f k8s/
```

`kubectl apply -f k8s/` includes the dashboard and alert ConfigMaps. The `kind load` step avoids unnecessary registry pulls on Kind. Or use `bash scripts/deploy-all.sh`.

## URLs

- Docker Compose frontend: <http://localhost:8081>
- Kubernetes frontend: <http://localhost:30080> after `kubectl port-forward -n bookstore service/frontend 30080:80`
- Backend health: <http://localhost:30001/health>
- Backend metrics: <http://localhost:30001/metrics>
- Prometheus: <http://localhost:30090> after `kubectl port-forward -n monitoring service/prometheus 30090:9090`
- Grafana: <http://localhost:30030> after `kubectl port-forward -n monitoring service/grafana 30030:3000`
- Grafana login: `admin` / `admin`

Run each port-forward command in its own PowerShell window and leave those windows open:

```powershell
kubectl port-forward -n bookstore service/frontend 30080:80
kubectl port-forward -n bookstore service/backend 30001:3000
kubectl port-forward -n monitoring service/prometheus 30090:9090
kubectl port-forward -n monitoring service/grafana 30030:3000
```

The frontend Service is also NodePort. Ingress resource: `bookstore` with `ingressClassName: nginx`. For Kind, use the port-forwards above when NodePort/Ingress is not reachable directly from Windows.

## Q1 verification

```powershell
kubectl get pods,svc,pvc,ingress,configmap,secret -n bookstore
kubectl describe deployment backend -n bookstore
Invoke-RestMethod http://localhost:30080/api/books
Invoke-RestMethod -Method Post -Uri http://localhost:30080/api/orders -ContentType 'application/json' -Body '{\"bookIds\":[1]}'
Invoke-RestMethod http://localhost:30001/health
```

Expected: PostgreSQL, backend, and frontend Pods are `Running/Ready`; PVC is `Bound`; catalogue returns two demo books; order returns HTTP 201 and an `ORD-` ID.

Persistence test:

```powershell
$pod=kubectl get pod -n bookstore -l app=postgres -o jsonpath='{.items[0].metadata.name}'
kubectl delete pod $pod -n bookstore
kubectl rollout status deployment/postgres -n bookstore
$pod=kubectl get pod -n bookstore -l app=postgres -o jsonpath='{.items[0].metadata.name}'
kubectl exec $pod -n bookstore -- psql -U bookstore -d bookstore -c 'SELECT count(*) FROM orders'
```

## Q2 verification

1. `/metrics` includes `http_requests_total`, `http_request_duration_seconds`, and process metrics.
2. Prometheus targets for `bookstore-backend`, `cadvisor`, and `kube-state-metrics` should become `UP`.
3. Run the queries in `docs/PROMQL.md`.
4. Grafana dashboard: `Online Bookstore Monitoring`, with four panels.
5. Generate traffic:

```sh
sh scripts/generate-traffic.sh http://localhost:30080 240
```

The second argument is the test duration in seconds (240 = 4 minutes). The controlled demo endpoint is `GET /api/test-error?code=500`.
Run the four-minute traffic command for the firing demonstration. After it completes, keep sending normal traffic or stop requests and allow the five-minute Prometheus rate window to clear before capturing the rule back in Normal.

## Alert rule

`Bookstore High HTTP 5xx Error Rate` alerts when the 5xx share is above 5% for 2 minutes. Evaluation is every minute. The expression uses `clamp_min` and requires total traffic above 0.1 requests/second; `No data` is `OK`, preventing false alerts during idle periods.

## Screenshots and submission evidence

Application screenshots in `docs/screenshots/`:

- Q1: `q1-pods.png`, `q1-svc-pvc.png`, `q1-order-success.png`, `q1-catalogue-ui.png`, `q1-backend-health.png`
- Q2: `q2-prom-targets-up.png`, `q2-promql-1.png`, `q2-promql-2.png`, `q2-promql-3.png`, `q2-dashboard-all-panels.png`, `q2-backend-metrics.png`, `q2-grafana-login.png`, `q2-alert-firing.png`
- Repository and registry context: `fork-repository.png`, `pull-request.png`, `dockerhub-backend.png`, `dockerhub-frontend.png`, `docker-desktop-kind.png`
- Supplementary alerting evidence: `q2-alerting-overview.png`, `q2-traffic-test.png`

Still required for the final evidence set: `q2-alert-rule.png` and `q2-alert-normal.png`. The firing screenshot shows the Grafana alert list with one rule firing; expand the rule group if recapturing to show the rule title and state together.

`q2-targets-pre-fix.png` records cAdvisor before its scrape configuration was corrected. Do not use it as final target evidence; use `q2-prom-targets-up.png`.

## Troubleshooting

- If metrics-server reports TLS certificate errors, add `--kubelet-insecure-tls`.
- If ingress-nginx remains `Pending` in Kind, label the node `ingress-ready=true`.
- If a Pod is not ready, inspect `kubectl describe` and `kubectl logs`.
- If PVC remains `Pending`, confirm the cluster storage provisioner and rerun `kubectl get sc,pvc -A`.
- Real production secrets must not be committed; the committed Secret is demonstration-only.

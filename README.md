# SET A — Online Bookstore on Kubernetes (AI316B)

Name: Sanjay Saraswat
Registration number: 202401100300215

Deployment of the Online Bookstore (React + Node.js/Express + PostgreSQL) on Kubernetes
(Minikube) with Prometheus monitoring, Grafana dashboards and an HTTP 5xx alert rule.

## Repository layout

```
backend/               Node.js/Express API (books, orders, /health, /metrics)
  Dockerfile           Optimized single-stage Node image (alpine, non-root)
frontend/              React + Vite UI served by Nginx
  Dockerfile           Multi-stage build (Vite build -> nginx:1.27-alpine)
  nginx.conf           Serves the built UI, proxies /api and /metrics to the backend
k8s/                   Kubernetes manifests (namespace, configmap, secret, PVC,
                       postgres, backend, frontend, ingress)
prometheus/prometheus.yml   Prometheus scrape configuration
monitoring/            Prometheus, Grafana and cAdvisor deployment manifests,
                       Grafana datasource/dashboard/alert provisioning,
                       grafana-dashboard.json (dashboard export)
```

## Images (Docker Hub)

- https://hub.docker.com/r/sanjaysaraswat12/bookstore-frontend: `sanjaysaraswat12/bookstore-frontend:1.0.0`
- https://hub.docker.com/r/sanjaysaraswat12/bookstore-backend: `sanjaysaraswat12/bookstore-backend:1.0.0`

Build locally:

```
docker build -t sanjaysaraswat12/bookstore-backend:1.0.0 ./backend
docker build -t sanjaysaraswat12/bookstore-frontend:1.0.0 ./frontend
docker push sanjaysaraswat12/bookstore-backend:1.0.0
docker push sanjaysaraswat12/bookstore-frontend:1.0.0
```

## Deploy the application (Q1)

```
minikube start --driver=docker
minikube addons enable ingress
kubectl apply -f k8s/
kubectl -n bookstore get pods,svc,pvc
kubectl -n bookstore rollout status deployment/bookstore-backend
kubectl -n bookstore rollout status deployment/bookstore-frontend
```

What gets created in the `bookstore` namespace:

- Deployments: `bookstore-frontend` (2 replicas), `bookstore-backend` (2 replicas), `postgres`
- Services: `frontend` (ClusterIP 80), `backend` (ClusterIP 3000), `postgres` (ClusterIP 5432)
- ConfigMap `bookstore-config` (app port, DB host, DB name) and Secret `bookstore-secrets`
  (PostgreSQL user/password, `DATABASE_URL` passed to the backend)
- PVC `postgres-pvc` (1Gi, standard StorageClass) mounted at `/var/lib/postgresql/data`
- Ingress `bookstore-ingress` (nginx class, host `bookstore.local`) routing `/` to the
  frontend and `/api` to the backend
- Liveness/readiness probes on `/health`, CPU/memory requests and limits on frontend and backend
- Backend talks to PostgreSQL through the Service DNS name (`postgres.bookstore.svc`)

## Access the application

The frontend Service is ClusterIP behind the Ingress. Two supported ways:

```
# 1) port-forward (works everywhere)
kubectl -n bookstore port-forward svc/frontend 18080:80
# open http://localhost:18080

# 2) Ingress (with the ingress controller running)
# add "MINIKUBE_IP bookstore.local" to your hosts file, where MINIKUBE_IP = `minikube ip`
```

Verify: `http://localhost:18080/api/books` lists the catalogue,
`POST /api/orders` with `{"bookIds":[1,2]}` places a demo order, and the UI
("Place demo order" button) shows the order confirmation.

## Deploy monitoring (Q2)

```
kubectl apply -f monitoring/01-prometheus.yaml
kubectl create configmap prometheus-config --from-file=prometheus.yml=prometheus/prometheus.yml -n monitoring
kubectl apply -f monitoring/03-cadvisor.yaml
kubectl apply -f monitoring/02-grafana.yaml
kubectl create configmap grafana-dashboard --from-file=bookstore-dashboard.json=monitoring/grafana-dashboard.json -n monitoring
# kube-state-metrics (upstream manifests, for the pod-readiness panel)
for f in service-account.yaml cluster-role.yaml cluster-role-binding.yaml deployment.yaml service.yaml; do
  kubectl apply -f "https://raw.githubusercontent.com/kubernetes/kube-state-metrics/main/examples/standard/$f" -n kube-system
done
```

Prometheus scrapes (see `prometheus/prometheus.yml`):

- `bookstore-backend`: the backend Service DNS (`backend.bookstore.svc.cluster.local:3000`, target UP)
- `kubernetes-cadvisor`: kubelet cAdvisor for container/pod CPU metrics
- `cadvisor`, `kube-state-metrics`: container and object metrics

Access:

```
kubectl -n monitoring port-forward svc/prometheus 19090:9090   # http://localhost:19090
kubectl -n monitoring port-forward svc/grafana 3002:3000       # http://localhost:3002 (admin/admin)
```

Grafana dashboard **"Online Bookstore Monitoring"** (folder `Bookstore`) contains:

1. HTTP Request Rate over time: `sum(rate(http_requests_total[5m]))`
2. HTTP Requests grouped by status code: `sum by (status_code) (http_requests_total)`
3. Backend CPU usage: `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore"}[5m]))`
4. Backend Pod availability/readiness: `kube_pod_status_ready{namespace="bookstore", condition="true"}`

Alert rule **HighHttp5xxErrorRate** (Grafana managed alert, folder `Bookstore`):

- Condition: 5xx error percentage over 2 minutes exceeds 5% for 2 consecutive evaluations
- Expression: `(100 * sum(rate(http_requests_total{status_code=~"5.."}[2m])) / clamp_min(sum(rate(http_requests_total[2m])), 0.001)) and sum(rate(http_requests_total[2m])) > 0.05`
- False-alert avoidance: `clamp_min(..., 0.001)` keeps the ratio at 0% (instead of NaN) when there
  is no traffic, and the trailing `sum(rate(...)) > 0.05` condition requires actual traffic before
  the rule can trigger. Evaluation interval: 1m, `for: 2m`.

To demonstrate the alert, a controlled test endpoint is included in the backend
(`/api/test-500`, it responds 500) so the 5xx share rises above 5% while real traffic
continues; the alert goes Pending and then Firing, and recovers when the traffic normalizes.

## Notes

- The frontend build uses a relative API base (`VITE_API_URL` unset) so the same image works
  behind the Nginx proxy and the Ingress without rebuilds.
- On this cluster the kubelet cAdvisor endpoint exports pod-level aggregates (no per-container
  `container` label), so Query 3 is evaluated without the `container!=""` filter, and the value is
  the CPU of all bookstore-namespace containers.
- `k8s/08-hpa.yaml` is intentionally left as supplied (HPA is not part of the marking scheme).

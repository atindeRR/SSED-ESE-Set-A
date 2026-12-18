# Online Bookstore — SSED ESE Set A

**Name:** Jahnavi Nagar
**Roll number:** 202401100300130
**Section:** AI(B)

## Images
| Component | Image | Registry |
|---|---|---|
| Frontend | `janvi2006/bookstore-frontend:1.0.0` | Docker Hub |
| Backend | `janvi2006/bookstore-backend:1.0.0` | Docker Hub |

## Deploy
```bash
minikube start --driver=docker
minikube addons enable metrics-server
minikube addons enable ingress
kubectl apply -f k8s/
kubectl get pods,svc,pvc -n bookstore
```

## Application URL
- Frontend (port-forward, used for testing): `http://localhost:8081`
  - `kubectl port-forward -n bookstore svc/frontend 8081:80`
- Frontend (NodePort): `http://<minikube-ip>:30080` (run `minikube ip` to get the address)
- Ingress host (ingress addon enabled): `http://bookstore.local`

## Verification
- `kubectl get pods -n bookstore` — all Running/Ready
- `kubectl get pvc -n bookstore` — postgres-pvc Bound
- Book catalogue loads at the frontend URL
- Demo order returns `{"message":"Demo order accepted", ...}`

## Monitoring
- Prometheus: `http://localhost:9090` via `kubectl port-forward -n monitoring svc/prometheus 9090:9090` (NodePort 30090) — targets `bookstore-backend` and `kubernetes-cadvisor` are UP
- Grafana: `http://localhost:3001` via `kubectl port-forward -n monitoring svc/grafana 3001:3000` (NodePort 30300), login admin/admin — dashboard **Online Bookstore Monitoring**
- Dashboard JSON export: `grafana/`

### PromQL queries
1. `sum(rate(http_requests_total[5m]))` — request rate per second across the backend
2. `sum by (status_code) (http_requests_total)` — total requests split by HTTP status
3. `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))` — CPU cores used by bookstore containers

**Interpretation**
- Query 1 shows backend load as requests per second, averaged over 5 minutes.
- Query 2 shows cumulative requests by HTTP status. A rising `500` series indicates failures, which is what the alert test produced.
- Query 3 shows CPU cores used by all bookstore containers; `container!="POD"` excludes pause containers so only real workloads are counted.

### Alert
Rule **Bookstore High 5xx Error Rate**: 5xx share of requests > 5% for 2 minutes, evaluated every 1 minute.

```promql
(sum(rate(http_requests_total{status_code=~"5.."}[5m])) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) * 100
and on() sum(rate(http_requests_total[5m])) > 0.1
```

False alerts at low traffic are avoided by the minimum-traffic condition (`> 0.1` req/s), with "no data" mapped to Normal, and `clamp_min` prevents division by zero.

Tested by POSTing invalid book data to `/api/books`, producing real 500 responses; the rule went Pending, then Firing after 2 minutes.

## Evidence
Screenshots of every step are in `screenshots/`.

## Tasks completed
- [x] Q1 Part A — Dockerfiles, multi-stage frontend build, images pushed
- [x] Q1 Part B — namespace, ConfigMap, Secret, PVC, Deployments, Services, Ingress/NodePort, probes, resource limits
- [x] Q2 Part A — metrics endpoint, Prometheus scrape, targets UP, three PromQL queries
- [x] Q2 Part B — Grafana dashboard with four panels
- [x] Q2 Part C — 5xx error-rate alert rule, demonstrated

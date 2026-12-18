# Test & Verification Report — SSED ESE Set A

## 1. Execution Summary

| Question | Implementation | Execution | Testing | Status |
|---|---|---|---|---|
| Q1 Part A — Docker Containerization | Done | Done (Built & Pushed to Docker Hub `tanusingh13`) | Pass (`T1.1`–`T1.3`, `T1.9`) | Complete |
| Q1 Part B — Kubernetes Deployment | Done | Done | Pass (`T1.4`–`T1.8`) | Complete |
| Q2 Part A — Prometheus & PromQL | Done | Done | Pass (`T2.1`–`T2.6`) | Complete |
| Q2 Part B — Grafana Dashboard | Done | Done | Pass (`T2.7`) | Complete |
| Q2 Part C — Grafana Alerting | Done | Done | Pass (`T2.8`–`T2.9`, Normal -> Firing) | Complete |
| Q2 Part D — Verification & Docs | Done | Done | Pass | Complete |

---

## 2. Test Cases & Observed Results

### Q1 Tests
| ID | Test Case | Command / Method | Expected Result | Actual Result | Status |
|---|---|---|---|---|---|
| T1.1 | Backend Docker image build | `docker build -t tanusingh13/bookstore-backend:1.0.0 SSED-ESE-Set-A/backend` | Image builds cleanly as non-root `node` | Built (`206MB`, exit code `0`) | **Pass** |
| T1.2 | Frontend Docker multi-stage build | `docker build -t tanusingh13/bookstore-frontend:1.0.0 SSED-ESE-Set-A/frontend` | Vite builds and Nginx image packages `dist/` | Built (`73.8MB`, exit code `0`) | **Pass** |
| T1.3 | Docker Compose syntax validation | `docker compose -f SSED-ESE-Set-A/docker-compose.yml config -q` | Valid Compose v2 YAML | `Compose config valid: True` | **Pass** |
| T1.4 | Kubernetes manifests deployment | `kubectl apply -f SSED-ESE-Set-A/k8s/` | Namespace, ConfigMap, Secret, PVC, Deployments, Services, Ingress, HPA created | All resources created; `postgres`, `backend`, `frontend` rolled out `1/1 Running` | **Pass** |
| T1.5 | PostgreSQL PVC persistence | `kubectl get pvc -n bookstore` & pod restart log check | `postgres-pvc` `Bound`; DB data survives pod restart | `Bound` (`1Gi`, `RWO`, `standard`); restart log confirmed existing DB directory reused | **Pass** |
| T1.6 | Backend health endpoint via Frontend Nginx | `GET http://127.0.0.1:18080/health` | `200 OK` `{"status":"ok"}` | `{"status":"ok"}` | **Pass** |
| T1.7 | Book catalogue retrieval | `GET http://127.0.0.1:18080/api/books` | Returns seeded books from PostgreSQL | Returned 2 books (`The Kubernetes Book`, `Designing Data-Intensive Applications`); verified in UI screenshot `01-bookstore-frontend.png` | **Pass** |
| T1.8 | Demo order submission | `POST http://127.0.0.1:18080/api/orders` (`{"bookIds":[1]}`) | `201 Created` with order ID | `{"message":"Demo order accepted","bookIds":[1],"orderId":"ORD-1797569754413"}` | **Pass** |
| T1.9 | Docker Hub registry push | `docker push tanusingh13/bookstore-*:1.0.0` & `:latest` | Images published publicly to `tanusingh13` on Docker Hub | Pushed `bookstore-backend` (`sha256:49c0a735...`) and `bookstore-frontend` (`sha256:6ba09a20...`); verified `is_private: False` via Docker Hub API | **Pass** |

### Q2 Tests
| ID | Test Case | Command / Method | Expected Result | Actual Result | Status |
|---|---|---|---|---|---|
| T2.1 | Backend `/metrics` endpoint | `GET http://127.0.0.1:18080/metrics` | Prometheus metrics including `http_requests_total` & `process_cpu_*` | Returned valid Prometheus exposition metrics | **Pass** |
| T2.2 | Monitoring stack deployment | `scripts/deploy.ps1` | `prometheus`, `kube-state-metrics`, `grafana` pods `1/1 Running` | All 3 pods `1/1 Running` with `0` restarts after rollout | **Pass** |
| T2.3 | Prometheus scrape targets | `GET /api/v1/targets` & `02-prometheus-targets.png` | `bookstore-backend` and cluster targets `UP` | `bookstore-backend`, `kube-state-metrics`, `kubernetes-cadvisor`, `prometheus` all `up` | **Pass** |
| T2.4 | PromQL Query 1 (Request rate) | `sum(rate(http_requests_total[5m]))` | Non-zero request rate | `0.17299413143347103` req/s (screenshot `03`) | **Pass** |
| T2.5 | PromQL Query 2 (By status code) | `sum by (status_code) (http_requests_total)` | Counts grouped by `status_code` | `200: 111`, `201: 5`, `500: 1` (pre-test) -> `200: 262`, `201: 5`, `500: 79` (post-test) | **Pass** |
| T2.6 | PromQL Query 3 (Namespace CPU) | `sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))` | Container CPU cores in `bookstore` | `0.04248296069417326` cores (screenshot `05`) | **Pass** |
| T2.7 | Grafana Dashboard panels | `GET /api/search?query=Online` & `06-grafana-dashboard.png` | `Online Bookstore Monitoring` with 4+ live panels | All 5 panels rendered live Prometheus data | **Pass** |
| T2.8 | Grafana Alert baseline state | `GET /api/prometheus/grafana/api/v1/rules` | Rule healthy and `Normal` (`inactive`) under healthy traffic | `state: inactive`, `health: ok` | **Pass** |
| T2.9 | Grafana Alert Firing demonstration | `scripts/simulate-5xx.ps1` (47 HTTP 200 + 49 HTTP 500 over 170s) | 5xx rate > 5% for 2m -> `firing` | `state=firing`, `alert=Alerting`, `current: 33.09%, traffic: 0.483 req/s` (`07-grafana-alert-firing.png`, `08-grafana-dashboard-with-5xx.png`) | **Pass** |

---

## 3. Notes & Remaining Items

1. **HPA Metrics (`backend-hpa`):** `kubectl get hpa -n bookstore` shows `cpu: <unknown>/70%` when `metrics-server` is disabled/unavailable on the 2 GiB Minikube VM alongside the full Prometheus + Grafana + `kube-state-metrics` + `ingress-nginx` stack.
2. **Ingress Controller:** `k8s/07-ingress.yaml` is applied (`bookstore-ingress`, `ingressClassName: nginx`), and `ingress-nginx-controller` was deployed (`1/1 Running`); application HTTP endpoints were verified via `svc/frontend` (`kubectl port-forward -n bookstore svc/frontend 18080:80` / `NodePort 30830`).
3. **GitHub Fork & PR Requirement:** `https://github.com/TanuS2428/Online-Bookstore.git` is a standalone non-fork repository (`fork: false`), so GitHub requires an actual fork of `atindeRR/SSED-ESE-Set-A` to open an upstream Pull Request.

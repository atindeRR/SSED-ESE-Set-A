# Online Bookstore — Deployment & Monitoring Guide (SSED ESE Set-A)

| Student & Submission Details | Value |
|---|---|
| **Student Name** | Mayank Chaudhary |
| **University Roll Number** | `202401100300152` |
| **Program & Branch** | B.Tech — CSE AI - C |
| **Forked GitHub Repository** | https://github.com/Mayankchaudhary2004/SSED-ESE-Set-A |
| **Pull Request** | https://github.com/atindeRR/SSED-ESE-Set-A/pull/84 |

> For the complete 15-section setup guide see [README.md](./README.md). The original examination question paper is preserved in [SET_A_EXAM_SPEC.md](./SET_A_EXAM_SPEC.md).

## 1. Published Container Images (Docker Hub)
- **Backend:** `chaudharymayank2544/bookstore-backend:1.0.0` — https://hub.docker.com/r/chaudharymayank2544/bookstore-backend
- **Frontend:** `chaudharymayank2544/bookstore-frontend:1.0.0` — https://hub.docker.com/r/chaudharymayank2544/bookstore-frontend

## 2. Live Service URLs (Local `kind` Cluster)
| Component | Namespace | Access Path | Status | URL |
|---|---|---|---|---|
| **Online Bookstore UI** | `bookstore` | NodePort `30080` | **Verified Active** | http://localhost:30080 |
| **Book Catalogue / Orders API** | `bookstore` | ClusterIP `3000` (proxied) | **Verified Active** | http://localhost:30080/api/books & `/api/orders` |
| **Backend Health & Metrics** | `bookstore` | ClusterIP `3000` (proxied) | **Verified Active** | http://localhost:30080/health & `/metrics` |
| **Prometheus UI** | `monitoring` | NodePort `30090` | **Verified Active** | http://localhost:30090 |
| **Grafana UI** | `monitoring` | NodePort `30030` | **Verified Active** | http://localhost:30030 (`admin` / `admin`) |
| **NGINX Ingress** | `bookstore` | `k8s/07-ingress.yaml` | **Optional (Not active in local `kind`)** | `http://bookstore.local` (requires Ingress controller) |

## 3. Quick Reproduction Commands
```powershell
# 1. Create kind cluster (maps NodePorts 30080, 30090, 30030 to localhost)
kind create cluster --config ./kind-config.yaml

# 2. Deploy Online Bookstore (Q1) + metrics-server for HPA
kubectl apply -f ./k8s/
kubectl apply -f https://github.com/kubernetes-sigs/metrics-server/releases/download/v0.7.2/components.yaml
kubectl patch deployment metrics-server -n kube-system --type=json -p='[{"op":"add","path":"/spec/template/spec/containers/0/args/-","value":"--kubelet-insecure-tls"}]'

# 3. Deploy Monitoring Stack (Q2: kube-state-metrics, Prometheus, Grafana)
kubectl apply -f ./k8s/monitoring/

# 4. Run full 18-check automated technical verification
powershell -ExecutionPolicy Bypass -File ./verify-set-a.ps1
```

## 4. Verification Summary
- **Technical Automated Checks (`verify-set-a.ps1`):** **18 / 18 PASSED** (Dockerfiles, Docker Hub remote manifests, Namespace, ConfigMap/Secret Service DNS, Bound PVC, 0-restart Pod stability, live HPA CPU `11%–18%/70%`, live UI/API/DB order persistence, `/metrics`, 5/5 UP Prometheus targets, 3/3 PromQL queries, Grafana datasource OK, 5-panel dashboard, live Grafana alert rule).
- **Additional Live Tests Verified:** PostgreSQL PVC persistence across Pod deletion & recreation (`ORD-1797572825749-316`), live Grafana alert firing (`Normal -> Pending -> Firing` at 33.51% 5xx rate).
- **GitHub Submission:** **1 / 1** — Forked to `Mayankchaudhary2004/SSED-ESE-Set-A` and PR #84 open at `https://github.com/atindeRR/SSED-ESE-Set-A/pull/84`.

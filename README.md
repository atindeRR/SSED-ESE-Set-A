# Online Bookstore — Kubernetes Deployment

Fullstack Online Bookstore application (React + Vite frontend, Node.js/Express backend, PostgreSQL) containerized with Docker and deployed on Minikube.

## Docker Images

- **Backend:** `ashdoexists/bookstore-backend:v1` — [Docker Hub](https://hub.docker.com/r/ashdoexists/bookstore-backend)
- **Frontend:** `ashdoexists/bookstore-frontend:v1` — [Docker Hub](https://hub.docker.com/r/ashdoexists/bookstore-frontend)

## Setup Steps

### 1. Build & Push Images (Optional if pulling from Docker Hub)

```powershell
docker build -t ashdoexists/bookstore-backend:v1 ./backend
docker build -t ashdoexists/bookstore-frontend:v1 ./frontend
docker push ashdoexists/bookstore-backend:v1
docker push ashdoexists/bookstore-frontend:v1
```

### 2. Deploy to Kubernetes (Minikube)

Ensure Minikube is running with the `ingress` addon enabled:

```powershell
minikube addons enable ingress
kubectl apply -f k8s/
```

Wait for all deployments to become ready:

```powershell
kubectl rollout status deployment/postgres -n bookstore
kubectl rollout status deployment/backend -n bookstore
kubectl rollout status deployment/frontend -n bookstore
```

## Accessing the Application

### Option 1: Port Forward (Recommended on Windows/Docker driver)

```powershell
kubectl port-forward -n bookstore svc/frontend 8080:80
```

Open `http://localhost:8080` in your browser.

### Option 2: Ingress / Minikube Service

- **Ingress:** `http://192.168.49.2` (from `kubectl get ingress -n bookstore`; on Docker Desktop for Windows, run `minikube tunnel` in an elevated terminal or use `minikube service frontend -n bookstore --url`).

## Verification Steps

```powershell
kubectl get pods -n bookstore -o wide
kubectl get svc -n bookstore
kubectl get pvc -n bookstore
kubectl get ingress -n bookstore
```

Test the API endpoints through the frontend nginx proxy (with port-forward running on `8080`):

```powershell
Invoke-WebRequest -UseBasicParsing http://localhost:8080/api/books
Invoke-WebRequest -UseBasicParsing -Method Post -ContentType "application/json" -Body '{"bookIds":[1]}' http://localhost:8080/api/orders
```

Recorded verification outputs are saved in [docs/evidence-q1.md](docs/evidence-q1.md).

---

## Monitoring (Prometheus & Grafana)

### 1. Install `kube-prometheus-stack`

```powershell
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm repo update
helm upgrade --install monitoring prometheus-community/kube-prometheus-stack `
  --namespace monitoring --create-namespace `
  --set prometheus.prometheusSpec.serviceMonitorSelectorNilUsesHelmValues=false `
  --wait
```

Apply the `ServiceMonitor` and provision the Grafana dashboard:

```powershell
kubectl apply -f monitoring/servicemonitor.yaml
kubectl create configmap bookstore-grafana-dashboard -n monitoring `
  --from-file=bookstore-dashboard.json=monitoring/grafana-dashboard.json `
  --dry-run=client -o yaml | kubectl apply -f -
kubectl label configmap bookstore-grafana-dashboard -n monitoring grafana_dashboard=1 --overwrite
```

### 2. Access Prometheus & Grafana

- **Prometheus (`9090`):**
  ```powershell
  kubectl port-forward -n monitoring svc/monitoring-kube-prometheus-prometheus 9090:9090
  ```
  Open `http://localhost:9090` (check **Status → Targets** for `serviceMonitor/monitoring/bookstore-backend/0` = `UP`).

- **Grafana (`3000`):**
  ```powershell
  kubectl port-forward -n monitoring svc/monitoring-grafana 3000:80
  ```
  Open `http://localhost:3000`.
  - **Username:** `admin`
  - **Password:**
    ```powershell
    $b64 = kubectl get secret -n monitoring monitoring-grafana -o jsonpath="{.data.admin-password}"
    [System.Text.Encoding]::UTF8.GetString([System.Convert]::FromBase64String($b64))
    ```

### 3. Import Dashboard JSON (Manual Alternative)

If not using the ConfigMap above, in Grafana go to **Dashboards → New → Import**, upload [monitoring/grafana-dashboard.json](monitoring/grafana-dashboard.json), select the `prometheus` data source, and click **Import** to open **Online Bookstore Monitoring**.

### 4. Reproduce the Alert Test (`Bookstore High 5xx Error Rate`)

The backend (`ashdoexists/bookstore-backend:v2`) exposes `/test-error` (and `/api/test-error`), which returns HTTP `500`. With frontend port-forwarded on `8080` (`kubectl port-forward -n bookstore svc/frontend 8080:80`), send repeated `500` requests for ~2–3 minutes so the 5xx rate exceeds 5% and total traffic exceeds `0.05 req/s`:

```powershell
1..120 | ForEach-Object {
  try { Invoke-WebRequest -UseBasicParsing http://localhost:8080/api/test-error } catch {}
  Start-Sleep -Seconds 1
}
```

Check **Alerting → Alert rules → Bookstore High 5xx Error Rate** in Grafana to observe it transition from `Normal` → `Pending` → `Firing`. Alert rule definition is exported in [monitoring/alert-rule.yaml](monitoring/alert-rule.yaml).

### 5. Screenshots to Capture

1. **Prometheus Targets:** `serviceMonitor/monitoring/bookstore-backend/0` showing state `UP`.
2. **PromQL Queries (3 screenshots):** Graph/Table outputs in Prometheus for the three queries in [docs/promql.md](docs/promql.md).
3. **Grafana Dashboard:** **Online Bookstore Monitoring** showing all 4 panels populated with data.
4. **Grafana Alert Rule:** **Bookstore High 5xx Error Rate** rule configuration and `Firing` evaluation status.


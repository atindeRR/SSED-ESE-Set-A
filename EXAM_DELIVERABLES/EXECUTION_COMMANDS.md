# Complete Exam-Day Execution Commands (SSED ESE Set-A)

Run all commands from the repository root (`SSED-ENDSEM`).

## 1. Prerequisites Check
```powershell
docker info --format "{{.ServerVersion}}"
kubectl version --client
kind version
```

## 2. Q1 Part A — Build, Tag, and Push Docker Images
```powershell
# Build backend and frontend images (pinned base images, multi-stage frontend)
docker build -t chaudharymayank2544/bookstore-backend:1.0.0 -t chaudharymayank2544/bookstore-backend:latest ./backend
docker build --build-arg VITE_API_URL="" -t chaudharymayank2544/bookstore-frontend:1.0.0 -t chaudharymayank2544/bookstore-frontend:latest ./frontend

# Push to Docker Hub (run 'docker login' first if not logged in)
docker push chaudharymayank2544/bookstore-backend:1.0.0
docker push chaudharymayank2544/bookstore-frontend:1.0.0

# Verify remote OCI manifests
docker manifest inspect chaudharymayank2544/bookstore-backend:1.0.0
docker manifest inspect chaudharymayank2544/bookstore-frontend:1.0.0
```

### Optional Local Docker Compose Run
```powershell
copy .env.example .env
docker compose up -d --build
# Frontend: http://localhost:8080 | Prometheus: http://localhost:9090 | Grafana: http://localhost:3000
docker compose down -v
```

## 3. Q1 Part B — Create Kubernetes Cluster & Deploy Online Bookstore
```powershell
# Create kind cluster with NodePort mappings (30080, 30090, 30030)
kind create cluster --config ./kind-config.yaml

# (Optional for instant startup) Load local images into kind node
kind load docker-image chaudharymayank2544/bookstore-backend:1.0.0 --name bookstore-cluster
kind load docker-image chaudharymayank2544/bookstore-frontend:1.0.0 --name bookstore-cluster

# Apply all Q1 manifests (Namespace, ConfigMap, Secret, PVC, Postgres, Backend, Frontend, Ingress, HPA)
kubectl apply -f ./k8s/

# Wait for rollouts
kubectl rollout status deployment/postgres -n bookstore --timeout=120s
kubectl rollout status deployment/backend -n bookstore --timeout=120s
kubectl rollout status deployment/frontend -n bookstore --timeout=120s

# Verify Q1 resources
kubectl get pods -n bookstore -o wide
kubectl get svc -n bookstore
kubectl get pvc -n bookstore
kubectl get configmap,secret,ingress,hpa -n bookstore
```

### Verify Live Application Endpoints
```powershell
Invoke-WebRequest http://localhost:30080/ -UseBasicParsing
Invoke-RestMethod http://localhost:30080/health
Invoke-RestMethod http://localhost:30080/api/books
Invoke-RestMethod -Uri http://localhost:30080/api/orders -Method Post -ContentType "application/json" -Body '{"bookIds":[1]}'
```

*(Alternative port-forward if NodePort is unavailable on another cluster:)*
```powershell
kubectl port-forward -n bookstore svc/frontend 8080:80
```

## 4. Q2 — Deploy Monitoring Stack (kube-state-metrics, Prometheus, Grafana)
```powershell
kubectl apply -f ./k8s/monitoring/

kubectl rollout status deployment/kube-state-metrics -n monitoring --timeout=180s
kubectl rollout status deployment/prometheus -n monitoring --timeout=180s
kubectl rollout status deployment/grafana -n monitoring --timeout=180s

kubectl get pods,svc -n monitoring -o wide
```

### Verify Prometheus Targets & 3 Required PromQL Queries
```powershell
# Active targets
(Invoke-RestMethod http://localhost:30090/api/v1/targets).data.activeTargets | Select-Object @{n='job';e={$_.labels.job}}, scrapeUrl, health

# Query 1: HTTP request rate
Invoke-RestMethod "http://localhost:30090/api/v1/query?query=$([uri]::EscapeDataString('sum(rate(http_requests_total[5m]))'))"

# Query 2: HTTP requests grouped by status_code
Invoke-RestMethod "http://localhost:30090/api/v1/query?query=$([uri]::EscapeDataString('sum by (status_code) (http_requests_total)'))"

# Query 3: Container CPU usage in bookstore namespace
$q3 = 'sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))'
Invoke-RestMethod "http://localhost:30090/api/v1/query?query=$([uri]::EscapeDataString($q3))"
```

### Trigger Controlled HTTP 5xx Alert Test (Q2 Part C)
```powershell
# Send HTTP 500 traffic for ~2.5 minutes so 5xx rate > 5% for 2 consecutive minutes
for ($i=1; $i -le 75; $i++) {
  try { Invoke-WebRequest http://localhost:30080/api/simulate-error -UseBasicParsing | Out-Null } catch {}
  Start-Sleep -Seconds 2
}
```

## 5. Run Full Automated Verification Suite
```powershell
powershell -ExecutionPolicy Bypass -File ./verify-set-a.ps1
```

## 6. Teardown (After Exam / Cleanup)
```powershell
kubectl delete -f ./k8s/monitoring/
kubectl delete -f ./k8s/
kind delete cluster --name bookstore-cluster
```

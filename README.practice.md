## 1 Environment

Open PowerShell 7.4+ in ENDSEM. Use the isolated seta cluster. The existing Docker registry is shared. Nginx runs in the frontend container.

```
$tools = (Resolve-Path ../ENDSEM-MOCK/SSED-ESE-Mock/.tools).Path
$env:KUBECONFIG = "$HOME/.kube/seta.config"
$kind = "$tools/kind.exe"
docker version
if (!(Test-Path $env:KUBECONFIG)) {
$node='kindest/node@sha256:050072256b9a903bd914c0b2866828150cb229cea0efe5892e2b644d5dd3b34f'
& $kind create cluster --name seta --image $node --kubeconfig $env:KUBECONFIG --wait 120s
}
kubectl config current-context
kubectl get nodes,sc
docker ps
& $kind get clusters
```

Capture Docker and the Ready node. [Evidence](evidence/environment.png)

## 2 Fork and clone

Your fork matches the starter at c270a2f. The local branch practice/seta contains the completed work. On this PC enter SSED-ESE-Set-A and verify origin. Only run clone for a fresh attempt.

```
# Fresh attempt only
git clone https://github.com/SUMEDHA-UX/SSED-ESE-Set-A.git
# Existing checkout
cd SSED-ESE-Set-A
git remote -v
git status -sb
```

Save your fork URL. Never publish credentials.

## 3 Review the starter

Use relative /api URLs in React. Nginx forwards /api/ to backend:3000. Express reads DATABASE_URL and seeds two books. The orders endpoint only acknowledges requests.

```
Get-Content frontend/src/main.jsx,frontend/nginx.conf
Get-Content backend/src/server.js
```

Explain why localhost in a browser cannot resolve Kubernetes Service names. [Evidence](evidence/source.png)

## 4 Build both images

Compile Vite with Node and copy dist to Nginx. Install production dependencies only in the API image and run as node. Copy package metadata first to cache dependencies.

```
docker build -t localhost:5000/seta-api:v1 backend
docker build -t localhost:5000/seta-web:v1 frontend
docker run --rm localhost:5000/seta-web:v1 nginx -v
```

Capture both tags and successful build output. [Evidence](evidence/build.png)

## 5 Push and load

Push to the loopback registry. Preload the five cached images into seta because localhost inside Kind points to the node. Run the binary pipe in PowerShell 7.4+.

```
docker push localhost:5000/seta-api:v1
docker push localhost:5000/seta-web:v1
foreach($img in 'postgres:16-alpine','localhost:5000/seta-api:v1','localhost:5000/seta-web:v1','prom/prometheus:v2.55.1','grafana/grafana:11.6.0'){
docker image save --platform linux/amd64 $img | docker exec -i seta-control-plane ctr -n k8s.io images import --platform linux/amd64 -
if($LASTEXITCODE){throw $img}
}
```

Capture both digests. Commit the Dockerfiles and app changes. [Evidence](evidence/images.png)

## 6 PostgreSQL storage

Read database.ps1 and k8s/00 through 04. The script creates the namespace, settings and a random Secret, then mounts a 1 GiB PVC. A replacement Pod can reattach the claim. Never apply the placeholder Secret directly.

```
.\database.ps1
kubectl get pvc,svc -n bookstore
```

Capture Bound and the PostgreSQL Service. Hide all passwords. [Evidence](evidence/storage.png)

## 7 Deploy the API

The backend expands Secret and ConfigMap variables into DATABASE_URL. postgres resolves via namespace DNS. Readiness gates traffic and liveness restarts a stuck container. /health checks Express only.

```
kubectl apply -f k8s/05-backend.yaml
kubectl rollout status -n bookstore deploy/backend
```

Show the resource limits and both probes in the manifest. [Evidence](evidence/api.png)

## 8 Expose the frontend

Apply NodePort after the backend Service exists. Use a loopback forward on Windows. Both app containers request 50m CPU and 64 MiB and are limited to 500m and 512 MiB.

```
kubectl apply -f k8s/06-frontend.yaml
kubectl get pods,svc,pvc -n bookstore
Start-Process kubectl -ArgumentList "port-forward -n bookstore svc/frontend 28080:80" -WindowStyle Hidden
```

Capture Ready pods, ClusterIP services, NodePort and Bound. Commit k8s and database.ps1. [Evidence](evidence/deployment.png)

## 9 Check the catalogue

Open http://127.0.0.1:28080 and verify both titles. This tests React, Nginx, the API and the database together.

```
Invoke-RestMethod http://127.0.0.1:28080/api/books
```

Capture the loaded catalogue. [Evidence](evidence/catalogue.png)

## 10 Place a demo order

Click Place demo order on the first book. The rehearsal returned HTTP 201 with ID ORD-1797568787937. Each run produces a new ID. No order is persisted.

```
Invoke-RestMethod http://127.0.0.1:28080/api/orders -Method Post -ContentType application/json -Body '{"bookIds":[1]}'
```

Capture the confirmation and ID. [Evidence](evidence/order.png)

## 11 Inspect metrics

prom-client collects default process metrics. Middleware increments http_requests_total on response finish with method, route and status_code. Probes and scrapes count too.

```
curl.exe http://127.0.0.1:28080/metrics
```

Capture HTTP counters and process metrics. [Evidence](evidence/metrics.png)

## 12 Start monitoring

Use monitor.ps1 to load the scrape configuration and Grafana provisioning. The local node uses a self-signed kubelet certificate. Skip verification only in this isolated lab. The scraper has read access to node metrics.

```
.\monitor.ps1
kubectl rollout status -n bookstore deploy/prometheus
kubectl rollout status -n bookstore deploy/grafana
.\ports.ps1
```

Allow two scrapes, then run .\check.ps1. The three ports are separate from the original lab. [Evidence](evidence/monitor.png)

## 13 Verify targets

Open http://127.0.0.1:29090/targets. Prometheus scrapes backend.bookstore.svc.cluster.local:3000 and kubelet cAdvisor every 10 seconds. Wait at least two scrapes before using rate.

```
kubectl get pods -n bookstore
```

Capture both targets UP. [Evidence](evidence/targets.png)

## 14 Request rate

In Prometheus Graph select Table and Execute. Sum of five-minute counter rates gives requests per second. The early sample was 0.0597 requests/s.

```
sum(rate(http_requests_total[5m]))
```

Capture the full expression and result together. [Evidence](evidence/q1.png)

## 15 Status codes

Totals group by HTTP response code since the process started. The captured sample includes 4 OK, 1 Created and 7 simulated 503s. Counters reset on restart.

```
sum by (status_code) (http_requests_total)
```

Capture the full expression and result together. [Evidence](evidence/q2.png)

## 16 Namespace CPU

CPU seconds per second measures cores. Exclude empty and POD infrastructure series. The whole namespace used 0.0300 cores, about 30 millicores, including monitoring.

```
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```

Capture the full expression and result together. [Evidence](evidence/q3.png)

## 17 Build the dashboard

Open http://127.0.0.1:23000 as admin. Use the command privately for the generated password. Provisioning selects http://prometheus:9090. Use time series for rate, status and backend CPU. The stat shows scrape availability, not Pod readiness. kube-state-metrics is absent.

```
[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String((kubectl get secret grafana -n bookstore -o jsonpath='{.data.password}')))
```

Capture all four populated panels and export JSON before submission. [Evidence](evidence/dashboard.png)

## 18 Configure the alert

In Grafana open Alerting and inspect Bookstore HTTP 5xx above 5 percent. Query A computes a five-minute failure percentage with at least 20 requests. B tests A > 5 every 10 seconds for two continuous minutes. The denominator floor and zero fallback handle idle traffic.

```
(100 * (sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) and (sum(increase(http_requests_total[5m])) >= 20) or vector(0)
```

Capture the threshold, evaluation interval and pending duration. [Evidence](evidence/rule.png)

## 19 Run the fault drill

Run the script in a dedicated terminal. It temporarily enables /drill, makes 200 local HTTP 503 requests at one per second and removes DRILL in finally. Watch Pending become Firing. Return to Normal after the test. The query screenshots were taken during this drill. Expect a brief interruption while the backend Pod is replaced at the start and end.

```
.\drill.ps1
```

Capture Firing before the script finishes. Commit provisioning, evidence and README. [Evidence](evidence/rules.png)

## 20 Submit your fork

Exam only. Review staged files for secrets. Push practice/seta to SUMEDHA-UX/SSED-ESE-Set-A, then open a PR to the instructor with your name, university roll number, deployment details, URL and summary. Submit fork and PR links, source, README, JSON and evidence on Moodle. Local URLs require the running cluster.

```
git remote -v
git status
git add .
git diff --cached --stat
git commit -m "Document bookstore deployment and monitoring"
git push origin HEAD
```

Save the PR URL. This rehearsal does not submit anything.

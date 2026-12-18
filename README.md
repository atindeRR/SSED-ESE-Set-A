# Online Bookstore | Set A

Ankit Singh Yadav | 202401100300050 | Morning shift

[Submission branch](https://github.com/ankitsinghyadav0/SSED-ESE-Set-A/tree/ankitsinghyadav/bookstore) · [Set A paper](EXAM.md) · [Verification evidence](evidence/) · [Pull request #33](https://github.com/atindeRR/SSED-ESE-Set-A/pull/33)

The application uses the supplied React, Express and PostgreSQL starter. The morning-shift notice lists AI310B and the linked paper lists AI316B.

## Verified deployment

The [Kind verification run](https://github.com/ankitsinghyadav0/SSED-ESE-Set-A/actions/runs/50226731764) passed. [All five pods](evidence/cluster.txt) were ready, PostgreSQL had a Bound 1 GiB claim, and the frontend received NodePort 31681. The [browser](evidence/catalogue.png) loaded two books and the [demo order](evidence/order.png) returned HTTP 201.

[Both scrape targets](evidence/targets.json) were UP. The Prometheus API returned 0.952 requests/s and 0.0094 CPU cores across the namespace. Status counts included 105 controlled HTTP 503 responses. The 5xx rule moved from [Pending](evidence/pending.png) to [Firing](evidence/alert.png) with a healthy [rule evaluation](evidence/alert.json). The test removed the simulated error route after capture.

| Service | Local URL during port forwarding | Evidence |
| --- | --- | --- |
| Campus Bookstore | http://localhost:8080 | [Catalogue](evidence/catalogue.png) and [order](evidence/order.png) |
| Backend API via Nginx | http://localhost:8080/api/books | [Responses](evidence/api.txt) and [metrics](evidence/metrics.txt) |
| Prometheus | http://localhost:9090/targets | [Targets](evidence/targets.png) and [results](evidence/queries.json) |
| Grafana | http://localhost:3001/d/bookstore/online-bookstore-monitoring | [Dashboard](evidence/dashboard.png) and [alert](evidence/alert.png) |

The hosted runner removes its Kind cluster when the job ends. The local URLs work after deployment and port forwarding.

### Published images

- [rax909/bookstore-frontend:v1](https://hub.docker.com/r/rax909/bookstore-frontend/tags)
- [rax909/bookstore-backend:v1](https://hub.docker.com/r/rax909/bookstore-backend/tags)

[Registry digests](evidence/registry.txt) appear in backend, frontend order.

## Q1 | Build and deploy

Use a cluster with a default StorageClass and permission to create cluster RBAC. Install Python 3.9+, kubectl, Docker and Kind. For a fresh single-node Kind lab, run the following in PowerShell. The certificate is the public kubelet serving certificate for this specific node.

~~~powershell
git clone --branch ankitsinghyadav/bookstore https://github.com/ankitsinghyadav0/SSED-ESE-Set-A.git
cd SSED-ESE-Set-A
kind create cluster --name ese-bookstore --image kindest/node:v1.32.2
docker cp ese-bookstore-control-plane:/var/lib/kubelet/pki/kubelet.crt node.crt
python deploy.py rax909 v1 --kind-cert node.crt
kubectl -n bookstore get pods,svc,pvc
~~~

For other clusters with CA-signed kubelet certificates, use 'python deploy.py rax909 v1'. To publish new images to your own Docker Hub account, use a new tag and your username.

~~~powershell
docker login
$owner = Read-Host 'Docker Hub username'
python deploy.py $owner v2 --publish
~~~

With --publish the script pushes both images and prints their registry links. Use a fresh tag for changes. Omit --publish to reuse existing images. Run the script instead of applying the template directory directly. It generates two random passwords on first use, preserves the existing Secret, substitutes image names and loads the Prometheus and Grafana files into ConfigMaps. After editing monitoring files, rerun the script and restart the monitoring deployments.

Check five ready pods, frontend NodePort, internal ClusterIP services and a Bound books claim. Nginx forwards /api and /metrics to backend:3000. The API connects to postgres:5432 using DATABASE_URL. The PVC persists books. Orders are demo acknowledgments.

Run each forward in a separate terminal.

~~~powershell
kubectl -n bookstore port-forward svc/frontend 8080:80
kubectl -n bookstore port-forward svc/prometheus 9090:9090
kubectl -n bookstore port-forward svc/grafana 3001:3000
~~~

Open http://localhost:8080 and place a demo order. Capture the catalogue and confirmation. Check HTTP responses in another terminal.

~~~powershell
$base = 'http://localhost:8080'
$books = Invoke-RestMethod "$base/api/books"
$books
$body = @{bookIds=@($books[0].id)} | ConvertTo-Json
Invoke-WebRequest "$base/api/orders" -Method Post -ContentType application/json -Body $body -UseBasicParsing
(Invoke-WebRequest "$base/metrics" -UseBasicParsing).Content
~~~

Expect HTTP 201 with an order ID and counters for 200 and 201.

## Q2 | Monitoring

Check http://localhost:9090/targets for backend and cadvisor UP. The kubelet must authorize nodes/metrics and present a certificate trusted by the cluster CA for the discovered address. If the node target fails, check its TLS error and configure the correct kubelet CA and address before collecting CPU evidence. Wait five minutes with traffic, then run each expression at http://localhost:9090/query and capture the result.

~~~promql
sum(rate(http_requests_total[5m]))
~~~

Average requests per second over five minutes, including probes and scrapes.

~~~promql
sum by (status_code) (http_requests_total)
~~~

Cumulative requests by HTTP response code since process start.

~~~promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
~~~

CPU seconds per second across named workload containers, measured in cores. An empty result needs investigation.

Sign in as admin at http://localhost:3001 using the following locally decoded password. Keep it out of evidence.

~~~powershell
[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String((kubectl -n bookstore get secret credentials -o jsonpath='{.data.GRAFANA_PASSWORD}')))
~~~

Open [Online Bookstore Monitoring](http://localhost:3001/d/bookstore/online-bookstore-monitoring). The [dashboard JSON](grafana/dashboard.json) uses backend process CPU and scrape availability. The latter measures endpoint reachability. This setup does not install kube-state-metrics. Capture all four panels.

### Controlled alert demonstration

Use only in an isolated lab. The [rule](grafana/alert.yaml) evaluates every 30 seconds and requires more than 5% API errors for two minutes with at least 20 API calls in the rolling five-minute window. Probes and scrapes are excluded. Run with the frontend forward active.

~~~powershell
kubectl -n bookstore set env deployment/backend ALERT_TEST=true
try {
  kubectl -n bookstore rollout status deployment/backend
  1..240 | ForEach-Object {
    curl.exe -s -o NUL -w "%{http_code} " http://localhost:8080/api/test-error
    Start-Sleep 1
  }
} finally {
  kubectl -n bookstore set env deployment/backend ALERT_TEST-
  kubectl -n bookstore rollout status deployment/backend
}
~~~

Expect 503 responses. Watch http://localhost:3001/alerting/list and capture Pending and Firing. Confirm recovery after the window clears. If a forward drops, restart it.

## Automated verification

[Verification workflow](.github/workflows/check.yml) creates a disposable cluster and loads the published AMD64 images. The [browser test](verify.py) runs only against the named Kind context, submits a demo order, generates controlled errors and captures evidence. The test disables the error route during cleanup.

[Request rate](evidence/query1.png) · [Status counts](evidence/query2.png) · [Container CPU](evidence/query3.png) · [Alert evaluation](evidence/alert.json)

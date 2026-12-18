# Online Bookstore | Set A demo

Sachin Kumar · CSEAI-C · AI316B

[Instructor PR #6](https://github.com/atindeRR/SSED-ESE-Set-A/pull/6) · [Demo branch](https://github.com/Sachin18s/SSED-ESE-Set-A/tree/demo/bookstore) · [Task sheet](SET-A.md) · [Live-run evidence](evidence/)

## Architecture

A browser uses the React build served by Nginx on NodePort 30080. Nginx proxies /api/ and /metrics to backend:3000. Express reads DATABASE_URL assembled from the settings ConfigMap and credentials Secret. PostgreSQL uses postgres:5432 and a 1 GiB ReadWriteOnce claim. The catalogue is persistent. The starter's demo orders return an ID without storing a transaction.

## Reproduce in PowerShell

Use Docker Desktop in Linux mode, kubectl, Kind and PowerShell 7. Tested on a single Kind v1.32.2 node with dynamic storage. Use a dedicated cluster. The scripts target your current context.

```powershell
git clone -b demo/bookstore https://github.com/Sachin18s/SSED-ESE-Set-A.git
Set-Location SSED-ESE-Set-A
$env:KUBECONFIG = "$HOME/bookstore-demo.config"
kind create cluster --name bookstore --image kindest/node:v1.32.2 --kubeconfig $env:KUBECONFIG
kubectl config current-context
./deploy.ps1
kubectl -n bookstore wait --for=condition=Available deployment --all --timeout=600s
kubectl -n bookstore get pods,svc,pvc
./access.ps1
```

The deploy script creates random passwords on first use. Do not apply the Secret template literally or replace the credentials while reusing an initialized volume. After provisioning file changes, rerun deploy.ps1 and restart the affected monitoring deployments. Rerun access.ps1 after pod changes. Stop a forward with Stop-Process -Id followed by the PID printed by access.ps1.

| Local endpoint | Verification |
|---|---|
| [Store](http://127.0.0.1:18080/) | Select Place demo order and check the ID |
| [Catalogue](http://127.0.0.1:18080/api/books) | Two seeded books |
| [Metrics](http://127.0.0.1:18080/metrics) | HTTP counters and default Node process metrics |
| [Targets](http://127.0.0.1:19090/targets) | backend and cadvisor are UP |
| [Dashboard](http://127.0.0.1:13000/d/books/online-bookstore-monitoring) | Four panels, 10 s refresh |
| [Alert](http://127.0.0.1:13000/alerting/grafana/book-errors/view) | Threshold, instances and evaluation |

These URLs require the local forwards. To sign in to Grafana as admin, copy the generated password locally, then clear the clipboard after pasting.

```powershell
$encoded = kubectl -n bookstore get secret credentials -o jsonpath='{.data.GF_SECURITY_ADMIN_PASSWORD}'
[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($encoded)) | Set-Clipboard
# After login
Set-Clipboard -Value ' '
Invoke-RestMethod http://127.0.0.1:18080/api/books
Invoke-WebRequest http://127.0.0.1:18080/api/orders -Method Post -ContentType application/json -Body '{"bookIds":[1]}'
```

## Images

[Frontend](https://hub.docker.com/r/sachin8809/ssed-bookstore-frontend/tags) and [backend](https://hub.docker.com/r/sachin8809/ssed-bookstore-backend/tags) are tagged demo307-v1. See [push digests](evidence/digests.txt) in frontend then backend order and [cluster pulls](evidence/pulls.txt). For a rebuild use your own Docker Hub account and update the two deployment image references.

```powershell
$env:DOCKERHUB_USER = Read-Host "Your Docker Hub username"
docker login
foreach ($component in 'frontend','backend') {
    $tag = "$env:DOCKERHUB_USER/ssed-bookstore-${component}:demo307-v1"
    docker build -t $tag $component
    docker push $tag
}
```

## Monitoring and test

[Prometheus](prometheus/prometheus.yml) scrapes the Service and discovers kubelet cAdvisor every 10 seconds. The lab skips verification of the self-signed kubelet certificate. Use trusted serving certificates outside this isolated cluster. Monitoring data is ephemeral. Grafana loads its [dashboard](grafana/dashboard.json), datasource and [rule](grafana/alert.yaml) from ConfigMaps.

Run the [queries](prometheus/queries.txt) in order at [Prometheus](http://127.0.0.1:19090/query).

1. [Traffic](evidence/query1.png) is requests per second across all routes over five minutes, including probes.
2. [Status](evidence/query2.png) sums cumulative counters by HTTP code since process start.
3. [CPU](evidence/query3.png) is the average number of cores consumed across bookstore containers over five minutes, excluding pod infrastructure. The dashboard filters to the backend container.
4. The availability tile uses scrape success as a proxy. Check kubectl for actual readiness. kube-state-metrics is absent.

Run ./test-alert.ps1 on the isolated demo only. It enables a temporary 503 route, sends a catalogue request each second and a failed request every third iteration, then removes the switch. The alert considers only API traffic. The five-minute error fraction must exceed 5% continuously for two minutes, evaluated every 10 seconds. Below 0.1 requests/s or with no error series the expression returns zero. Allow five minutes for the window to clear. If interrupted, run kubectl -n bookstore set env deployment/backend DEMO_ERRORS-.

See [order](evidence/order.png), [targets](evidence/targets.png), [dashboard](evidence/dashboard.png), [pending](evidence/pending.png), [rule](evidence/alert.png) and [evaluation](evidence/evaluation.json). Screenshots and API samples were taken seconds apart, so continuously changing values can differ.

After the controlled test, [post-test checks](evidence/after-test.txt) show all five pods ready, the test route disabled and both targets up.

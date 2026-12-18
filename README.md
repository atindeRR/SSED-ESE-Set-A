# Online Bookstore · Set A

**YUVRAJ SINGH** · University roll number **2400291520290** · UID **202401100300291**

[Submission report (PDF)](SSED-Set-A-Report-202401100300291.pdf) · [Question paper](EXAM.md) · [Fork](https://github.com/ItsmeYuvi/SSED-ESE-Set-A/tree/codex/bookstore) · [Deployment evidence](evidence/)

The React client calls the same origin. Nginx sends /api/ to backend:3000, and Express connects to postgres:5432 through DATABASE_URL. PostgreSQL stores data on the books PVC. Demo orders return a confirmation without writing an order record.

## Run locally

Use Docker, PowerShell 7.4+, kubectl and Kind with a default storage class. The tested cluster uses Kubernetes 1.32.2. Skip cluster creation if a suitable local cluster is already selected.

```powershell
kind create cluster --name bookstore --image kindest/node:v1.32.2
kubectl config current-context
./deploy.ps1
kubectl -n bookstore wait --for=condition=Available deployment --all --timeout=600s
kubectl -n bookstore get pods,svc,pvc
./forward.ps1
```

Keep the cluster and forward processes running. The script prints process IDs to stop when finished. After editing monitoring ConfigMaps, rerun deploy.ps1, restart the affected deployments with kubectl rollout restart, then renew their forwards.

| Local endpoint | Verification |
| --- | --- |
| [Bookstore](http://127.0.0.1:18080) | Open the [catalogue](evidence/catalogue.png), select Place demo order and expect [HTTP 201](evidence/order.txt). The frontend also exposes NodePort 30080 on the node. |
| [API health](http://127.0.0.1:13001/health) and [metrics](http://127.0.0.1:13001/metrics) | Check status and [request counters](evidence/metrics.txt). |
| [Prometheus targets](http://127.0.0.1:19090/targets) | Check [both targets](evidence/targets.png) for UP. |
| [Grafana](http://127.0.0.1:13000/d/bookstore/online-bookstore-monitoring) | Sign in with the local Grafana administrator account. Inspect [four panels](evidence/dashboard.png) and the [alert rule](http://127.0.0.1:13000/alerting/grafana/bookstore-errors/view). |

These URLs require local forwards. The database Secret contains disposable lab credentials. Replace them before first deployment outside the lab. The local kubelet scrape skips certificate verification for Kind. Use trusted serving certificates in shared environments. Only PostgreSQL data persists across pod replacement. Monitoring configuration is reprovisioned from files.

## Images

Docker Hub hosts [yuviiii2309/bookstore-frontend:ese](https://hub.docker.com/r/yuviiii2309/bookstore-frontend) and [yuviiii2309/bookstore-backend:ese](https://hub.docker.com/r/yuviiii2309/bookstore-backend). To publish a rebuild, use your own registry account and update both Deployment image names.

```powershell
docker login
foreach ($app in 'frontend','backend') {
    $tag = "$env:DOCKER_USER/bookstore-${app}:ese"
    docker build -t $tag $app
    docker push $tag
}
```

## Monitoring checks

[Prometheus](prometheus/prometheus.yml) scrapes every 10 seconds. The backend uses prom-client default process metrics and an HTTP counter. Health probes and scrapes contribute to request counts. Run these expressions in [Prometheus](http://127.0.0.1:19090/query) after at least two scrapes. Allow five minutes for a full window.

[Query 1 result](evidence/query-1.png) shows average requests per second over five minutes. The sample shows 0.146 requests/s during startup.

```promql
sum(rate(http_requests_total[5m]))
```

[Query 2 result](evidence/query-2.png) shows cumulative requests per status since process start. The sample includes 40 HTTP 200 responses, one 201 and 36 controlled failures.

```promql
sum by (status_code) (http_requests_total)
```

[Query 3 result](evidence/query-3.png) shows CPU time per second across bookstore containers, excluding empty names and POD sandbox entries. The sample used about 0.053 CPU cores.

```promql
sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))
```

The [dashboard exported from Grafana](evidence/dashboard-export.json) matches the [provisioned dashboard](grafana/dashboard.json) and narrows CPU to the backend container. With no kube-state-metrics installed, the availability panel uses up{job="backend"} to show successful Service scrapes. The [Kubernetes snapshot](evidence/kubernetes.txt) shows individual readiness and the bound PVC.

## Reproduce the alert

The [rule](grafana/alert.yaml) evaluates every 10 seconds. A one-minute 5xx percentage above 5 must persist for two minutes. It requires at least 30 estimated requests in the window and returns zero at low traffic. This threshold exceeds normal idle probe and scrape traffic in this deployment.

Run `./test-alert.ps1` only on this disposable cluster. It submits an invalid numeric price for 190 seconds. PostgreSQL rejects each insert and the supplied error handler returns 500. Watch [Pending](evidence/pending.png), [Firing](evidence/alert.png) and the [condition](evidence/rule.png). After traffic stops the window clears and the rule returns to [Normal](evidence/inactive.json). No external notification is configured.

## Supplemental verification

The report includes two independent checks made after the main deployment. Both use the same application images.

- [Compose smoke test](compose.verify.yaml) uses a separate database and loopback port 18382. See the [browser response](evidence/compose-check.json) and [screenshot](evidence/compose.png).
- [Storage verification](verify-persistence.ps1) creates a temporary namespace in kind-bookstore, adds a distinct third book, replaces only that test database pod and checks the row and volume identities after recovery. The script removes its temporary namespace and writes a uniquely named JSON record under evidence. The [recorded run](evidence/bookstore-check-92d7b5a8.json) includes the API restart count.

Run these commands in PowerShell 7.4+ from the repository root. Use a fresh Compose project name. The cleanup command removes only the temporary Compose test stack and its volumes.

```powershell
$env:LAB_PASSWORD = [guid]::NewGuid().ToString('N')
$project = 'check-' + [guid]::NewGuid().ToString('N').Substring(0,8)
docker compose -p $project -f compose.verify.yaml up -d --wait
Invoke-RestMethod http://127.0.0.1:18382/api/books
docker compose -p $project -f compose.verify.yaml down -v
./verify-persistence.ps1
```

## Final screenshot record

The [final captures](evidence/final/) show the live Docker and Kind inventory, resource configuration, HTTP checks, registry tags, Grafana connection and recovered alert, fork, commits and PR. The term-* images are xterm.js captures of PowerShell commands and their output. Timestamps, ages and counters vary between verification runs. The pull request capture predates publication of the final document.

For a single-file submission, download the PDF and use its attachments panel for the project archive, README and dashboard export. The report also links to the corresponding source snapshot on GitHub. The archive excludes the report itself.

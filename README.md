# Online Bookstore • AI316B Set A

[Student fork](https://github.com/SUMEDHA-UX/SSED-ESE-Set-A) · [Original paper](https://github.com/atindeRR/SSED-ESE-Set-A/blob/c270a2f1b1b0d471bc2bf68154706941e8b4eb55/README.md) · [Final evidence](evidence/audit/)

Use branch `practice/seta`. This README supersedes the earlier practice guide. Evidence directly under evidence/ is historical. The final run is in evidence/audit/.

[Final report (PDF)](docs/SSED-ESE-Set-A-Final-Submission.pdf) · [Word report](docs/SSED-ESE-Set-A-Final-Submission.docx) · [Verification checklist](docs/Verification.md)

## Public Docker Hub images

- [sumedha1245/seta-api:v1](https://hub.docker.com/r/sumedha1245/seta-api)
- [sumedha1245/seta-web:v1](https://hub.docker.com/r/sumedha1245/seta-web)

Both public tags match the deployed v1 image digests. [Push, pull and public API verification](evidence/audit/docker-hub.txt).

```powershell
docker pull sumedha1245/seta-api:v1
docker pull sumedha1245/seta-web:v1
```

## Architecture

React is compiled with Vite and served on port 80 by Nginx. Same-origin /api/ requests go to backend:3000. Express resolves postgres:5432 through Service DNS and reads DATABASE_URL from Kubernetes environment expansion. Secrets are generated on first use. The mounted books claim holds PostgreSQL data. Demo orders return HTTP 201 with an ID and are not stored.

| Component | Address on the host |
|---|---|
| Frontend via NodePort Service and port forward | http://127.0.0.1:28080 |
| Catalogue and metrics | http://127.0.0.1:28080/api/books and http://127.0.0.1:28080/metrics |
| Prometheus | http://127.0.0.1:29090/targets |
| Grafana | http://127.0.0.1:23000/d/books/online-bookstore-monitoring |
| localhost:5000/seta-api:v1 | http://127.0.0.1:5000/v2/seta-api/tags/list |
| localhost:5000/seta-web:v1 | http://127.0.0.1:5000/v2/seta-web/tags/list |

The table above lists machine-local URLs. The registry is accessible from the host. A Kind node has separate loopback, so load.ps1 pulls from the host registry and imports into containerd. For a fresh local build, use build.ps1. To use the exact published images instead, pull the public v1 tags above and run these commands in place of build.ps1 before load.ps1.

```powershell
docker tag sumedha1245/seta-api:v1 localhost:5000/seta-api:v1
docker tag sumedha1245/seta-web:v1 localhost:5000/seta-web:v1
docker push localhost:5000/seta-api:v1
docker push localhost:5000/seta-web:v1
```
 The audit tag is a separate rebuild, not a replacement for v1.

## Existing cluster

Use PowerShell 7.4+ in the checkout. Docker Desktop must be running with Linux containers. The scripts check the context and single node before changing resources.

```powershell
$env:KUBECONFIG="$HOME/.kube/seta.config"
kubectl get nodes
.\ports.ps1
.\check.ps1
.\verify.ps1
```

If a port is occupied, verify it belongs to the intended service. Do not stop another project. Reopen forwards after a service Pod replacement. For Grafana sign in as admin. Retrieve its generated password privately and never include the output in screenshots.

```powershell
[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String((kubectl get secret grafana -n bookstore -o jsonpath='{.data.password}')))
```

## Fresh deployment on Windows x64

Install Git, Docker Desktop with Docker API 1.48 or newer, PowerShell 7.4+, kubectl, and Kind. The tested setup uses Kind 0.29.0 and Kubernetes 1.33.1. Run from a clean checkout with kind on PATH. Use an unused cluster name seta and an unused kubeconfig path. Skip creation if the isolated environment exists. Reuse a running local registry on 5000 only if appropriate.

```powershell
$env:KUBECONFIG="$HOME/.kube/seta.config"
kind create cluster --name seta --image kindest/node:v1.33.1 --kubeconfig $env:KUBECONFIG --wait 120s
# Only when no registry is listening
docker run -d --name seta-registry -p 127.0.0.1:5000:5000 registry:2
.\build.ps1 -Tag v1
.\load.ps1
.\database.ps1
kubectl apply -f k8s/05-backend.yaml
kubectl rollout status deploy/backend -n bookstore
kubectl apply -f k8s/06-frontend.yaml
kubectl rollout status deploy/frontend -n bookstore
.\monitor.ps1
.\ports.ps1
Start-Sleep 35
.\check.ps1
.\verify.ps1
```

Use database.ps1 instead of applying the entire k8s folder. The Secret file is a template. Reusing the existing Secret protects the database. The PostgreSQL claim uses ReadWriteOnce and the default Kind storage class. Keep the cluster and PVC intact. There is no Compose, HPA or Ingress dependency. Deployment probes check Express /health. A successful /api/books call also tests the database. Click Place demo order and verify the confirmation.

## Monitoring and verification

monitor.ps1 substitutes the node InternalIP into prometheus/prometheus.yml. The live file is [here](evidence/audit/live-prometheus.yml). Every 10 seconds Prometheus scrapes backend.bookstore.svc.cluster.local:3000/metrics and the local kubelet /metrics/cadvisor. A ServiceAccount has get on nodes/metrics. TLS verification is disabled only for the lab kubelet's self-signed certificate. Use trusted certificates outside this local environment. Grafana provisions http://prometheus:9090 and the dashboard and rule from the boards ConfigMap. Monitoring history is ephemeral. If provisioning files change, schedule a restart of the affected monitoring Deployment and re-establish forwards.

| PromQL | Interpretation |
|---|---|
| [`sum(rate(http_requests_total[5m]))`](evidence/audit/q1.png) | Five-minute requests per second including probes and scrapes. |
| [`sum by (status_code) (http_requests_total)`](evidence/audit/q2.png) | Counts by response status since process start. |
| [`sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))`](evidence/audit/q3.png) | CPU cores across real bookstore containers including monitoring. |

The [live dashboard export](evidence/audit/export.json) narrows CPU to container="backend". The stat uses up{job="backend"} for scrape availability. kube-state-metrics was absent. Confirm actual readiness with kubectl get pods -n bookstore.

## Alert test and evidence

[Rule source](prometheus/alert.yaml) evaluates this percentage every 10 seconds. B requires A strictly above 5 for two continuous minutes. At least 20 requests over five minutes are required. The query returns zero at low traffic or when there are no 5xx series.

```promql
(100 * (sum(rate(http_requests_total{status_code=~"5.."}[5m])) or vector(0)) / clamp_min(sum(rate(http_requests_total[5m])), 0.001)) and (sum(increase(http_requests_total[5m])) >= 20) or vector(0)
```

Run only on the isolated cluster. drill.ps1 replaces the backend Pod twice, so expect brief interruptions. The test enables an internal endpoint and generates 200 HTTP 503 responses. Cleanup removes DRILL in finally. If the terminal is killed, use `kubectl set env -n bookstore deploy/backend DRILL-` and wait for rollout. Check Grafana Alerting until Normal after the five-minute window. No external delivery is needed.

For optional recapture use Node.js, Chrome and Playwright installed outside the checkout or via `npm install --no-save --package-lock=false playwright`. Use a separate checkout to retain original evidence. Start watch.ps1 in a separate PowerShell terminal before running drill.ps1. Run the app and prom captures while the test backend is Ready. The watcher captures the Firing and Normal views. audit.ps1 reads the saved build and push logs, checks the restored services and displays text outputs in Chrome for screenshots. Run it only after the backend is Ready and both targets are UP.

```powershell
.\watch.ps1
# Second terminal
.\drill.ps1
# Third terminal during drill
node capture.cjs app
node capture.cjs prom
# After cleanup
.\audit.ps1
```



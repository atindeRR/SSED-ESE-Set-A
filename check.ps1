. "$PSScriptRoot/context.ps1"
$ErrorActionPreference='Stop'
if ((kubectl config current-context) -ne 'kind-seta') { throw 'Set KUBECONFIG using step 1.' }
kubectl get pods,svc,pvc -n bookstore
foreach ($app in 'postgres','backend','frontend','prometheus','grafana') {
 if ((kubectl get deploy $app -n bookstore -o jsonpath='{.status.readyReplicas}') -ne '1') { throw "$app is not ready" }
}
$books=Invoke-RestMethod http://127.0.0.1:28080/api/books
if (!$books.Count) {throw 'Empty catalogue'}
$books | Format-Table title,author,price
$targets=(Invoke-RestMethod http://127.0.0.1:29090/api/v1/targets).data.activeTargets
$targets | Format-Table health,scrapeUrl
if ($targets.Count -lt 2 -or ($targets | Where-Object health -ne up)) {throw 'Check Prometheus targets'}
foreach ($query in @('sum(rate(http_requests_total[5m]))','sum by (status_code) (http_requests_total)','sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))')) {
 $results=(Invoke-RestMethod ('http://127.0.0.1:29090/api/v1/query?query='+[uri]::EscapeDataString($query))).data.result
 if (!$results.Count) {throw "No samples yet for $query"}
 Write-Host $query
 foreach ($series in $results) {Write-Host $series.metric.status_code $series.value[1]}
}
Invoke-RestMethod http://127.0.0.1:23000/api/health | Format-Table database,version

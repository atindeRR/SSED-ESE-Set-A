$ErrorActionPreference = "Stop"

function Wait-Http($url, $maxAttempts = 30) {
  for ($i = 1; $i -le $maxAttempts; $i++) {
    try {
      $r = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 3
      if ($r.StatusCode -ge 200 -and $r.StatusCode -lt 500) { return }
    } catch {}
    Start-Sleep -Seconds 1
  }
  throw "Timed out waiting for $url"
}

Write-Host "=== 1. Kubernetes Bookstore Namespace ==="
kubectl get pods,svc,pvc,ingress,hpa -n bookstore

Write-Host "`n=== 2. Kubernetes Monitoring Namespace ==="
kubectl get pods,svc -n monitoring

Write-Host "`n=== 3. Checking Endpoints, Targets & Health ==="
$pfFront = Start-Process -FilePath "kubectl" -ArgumentList "port-forward -n bookstore svc/frontend 18080:80" -PassThru -NoNewWindow
Wait-Http "http://127.0.0.1:18080/health"

$pfProm = Start-Process -FilePath "kubectl" -ArgumentList "port-forward -n monitoring svc/prometheus 19090:9090" -PassThru -NoNewWindow
Wait-Http "http://127.0.0.1:19090/-/ready"

$pfGraf = Start-Process -FilePath "kubectl" -ArgumentList "port-forward -n monitoring svc/grafana 13030:3000" -PassThru -NoNewWindow
Wait-Http "http://127.0.0.1:13030/api/health"

try {
  Write-Host "`nGET /health ->"
  Invoke-RestMethod -Uri "http://127.0.0.1:18080/health" | ConvertTo-Json -Compress

  Write-Host "`nGET /api/books ->"
  Invoke-RestMethod -Uri "http://127.0.0.1:18080/api/books" | ConvertTo-Json -Compress

  Write-Host "`nPOST /api/orders ->"
  $orderBody = @{ bookIds = @(1) } | ConvertTo-Json
  Invoke-RestMethod -Uri "http://127.0.0.1:18080/api/orders" -Method Post -ContentType "application/json" -Body $orderBody | ConvertTo-Json -Compress

  Write-Host "`nGET /metrics (first 12 lines) ->"
  ((Invoke-WebRequest -Uri "http://127.0.0.1:18080/metrics" -UseBasicParsing).Content -split "`n" | Select-Object -First 12) -join "`n"

  Write-Host "`nPrometheus Targets ->"
  $targets = Invoke-RestMethod -Uri "http://127.0.0.1:19090/api/v1/targets"
  $targets.data.activeTargets | Select-Object @{N='Job';E={$_.labels.job}}, scrapeUrl, health | Format-Table -AutoSize

  Write-Host "Grafana Health ->"
  Invoke-RestMethod -Uri "http://127.0.0.1:13030/api/health" | ConvertTo-Json -Compress
} finally {
  foreach ($proc in @($pfFront, $pfProm, $pfGraf)) {
    if ($proc -and -not $proc.HasExited) { Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue }
  }
}

$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent $PSScriptRoot
$Shots = Join-Path $RepoRoot "SCREENSHOTS"
New-Item -ItemType Directory -Force -Path $Shots | Out-Null

$chrome = "C:\Program Files\Google\Chrome\Application\chrome.exe"
$prof = Join-Path $env:TEMP "chrome_ss_prof"
New-Item -ItemType Directory -Force -Path $prof | Out-Null

function Wait-Http($url, $maxAttempts = 30) {
  for ($i = 1; $i -le $maxAttempts; $i++) {
    try {
      $r = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 3
      if ($r.StatusCode -ge 200 -and $r.StatusCode -lt 500) { return $true }
    } catch {}
    Start-Sleep -Seconds 1
  }
  throw "Timed out waiting for $url"
}

$pfFront = $null
$pfProm = $null
$pfGraf = $null

try {
  $pfFront = Start-Process -FilePath "kubectl" -ArgumentList "port-forward -n bookstore svc/frontend 18080:80" -PassThru -NoNewWindow
  Wait-Http "http://127.0.0.1:18080/health" | Out-Null

  $pfProm = Start-Process -FilePath "kubectl" -ArgumentList "port-forward -n monitoring svc/prometheus 19090:9090" -PassThru -NoNewWindow
  Wait-Http "http://127.0.0.1:19090/-/ready" | Out-Null

  $pfGraf = Start-Process -FilePath "kubectl" -ArgumentList "port-forward -n monitoring svc/grafana 13030:3000" -PassThru -NoNewWindow
  Wait-Http "http://127.0.0.1:13030/api/health" | Out-Null

  Write-Host "=== Generating Baseline Traffic ==="
  $orderBody = @{ bookIds = @(1) } | ConvertTo-Json
  1..15 | ForEach-Object { $null = Invoke-RestMethod -Uri "http://127.0.0.1:18080/api/books" }
  1..5 | ForEach-Object { $null = Invoke-RestMethod -Uri "http://127.0.0.1:18080/api/orders" -Method Post -ContentType "application/json" -Body $orderBody }
  Start-Sleep -Seconds 20

  $q1 = [uri]::EscapeDataString('sum(rate(http_requests_total[5m]))')
  $q2 = [uri]::EscapeDataString('sum by (status_code) (http_requests_total)')
  $q3 = [uri]::EscapeDataString('sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))')
  Write-Host "Query 1:" ((Invoke-RestMethod "http://127.0.0.1:19090/api/v1/query?query=$q1").data.result | ConvertTo-Json -Compress)
  Write-Host "Query 2:" ((Invoke-RestMethod "http://127.0.0.1:19090/api/v1/query?query=$q2").data.result | ConvertTo-Json -Compress)
  Write-Host "Query 3:" ((Invoke-RestMethod "http://127.0.0.1:19090/api/v1/query?query=$q3").data.result | ConvertTo-Json -Compress)

  Write-Host "Alert Rule Pre-5xx:" ((Invoke-RestMethod "http://127.0.0.1:13030/api/prometheus/grafana/api/v1/rules").data.groups[0].rules[0] | Select-Object name, state, health | ConvertTo-Json -Compress)

  $pages = @(
    @{ file = "01-bookstore-frontend.png"; url = "http://127.0.0.1:18080/" },
    @{ file = "02-prometheus-targets.png"; url = "http://127.0.0.1:19090/targets" },
    @{ file = "03-prometheus-query1-rate.png"; url = "http://127.0.0.1:19090/graph?g0.expr=sum(rate(http_requests_total%5B5m%5D))&g0.tab=1" },
    @{ file = "04-prometheus-query2-status.png"; url = "http://127.0.0.1:19090/graph?g0.expr=sum%20by%20(status_code)%20(http_requests_total)&g0.tab=1" },
    @{ file = "05-prometheus-query3-cpu.png"; url = "http://127.0.0.1:19090/graph?g0.expr=sum(rate(container_cpu_usage_seconds_total%7Bnamespace%3D%22bookstore%22%2Ccontainer!%3D%22%22%2Ccontainer!%3D%22POD%22%7D%5B5m%5D))&g0.tab=1" },
    @{ file = "06-grafana-dashboard.png"; url = "http://127.0.0.1:13030/d/online-bookstore-monitoring/online-bookstore-monitoring?orgId=1&from=now-15m&to=now" }
  )

  Write-Host "=== Capturing Screenshots ==="
  foreach ($p in $pages) {
    $out = Join-Path $Shots $p.file
    $argStr = "--headless=new --user-data-dir=`"$prof`" --disable-gpu --no-sandbox --window-size=1440,1080 --virtual-time-budget=12000 --screenshot=`"$out`" `"$($p.url)`""
    $proc = Start-Process -FilePath $chrome -ArgumentList $argStr -PassThru -Wait
    Write-Host "$($p.file): exists=$(Test-Path $out) exit=$($proc.ExitCode)"
    Start-Sleep -Seconds 1
  }

  Write-Host "=== Triggering Controlled 5xx Errors ==="
  powershell -ExecutionPolicy Bypass -File "$RepoRoot/scripts/simulate-5xx.ps1" -BaseUrl "http://127.0.0.1:18080" -SuccessCount 10 -ErrorCount 30
} finally {
  foreach ($proc in @($pfFront, $pfProm, $pfGraf)) {
    if ($proc -and -not $proc.HasExited) { Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue }
  }
}

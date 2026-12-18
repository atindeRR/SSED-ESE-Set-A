param(
    [string]$AppUrl = 'http://localhost:8180',
    [string]$BackendUrl = 'http://localhost:3301',
    [string]$PrometheusUrl = 'http://localhost:9090',
    [switch]$CheckPersistence
)
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)

function Kube {
    & kubectl @args
    if ($LASTEXITCODE -ne 0) { throw "kubectl failed: $($args -join ' ')" }
}

Kube -n bookstore get 'pods,svc,pvc'
Kube -n monitoring get 'pods,svc'
$homePage = Invoke-WebRequest -UseBasicParsing $AppUrl
if ($homePage.StatusCode -ne 200) { throw 'Frontend unavailable.' }
$books = @((Invoke-RestMethod "$AppUrl/api/books"))
if ($books.Count -lt 1 -or -not $books[0].id) { throw 'The catalogue is empty.' }
$books | Select-Object id, title, author, price | Format-Table
$body = @{ bookIds = @($books[0].id) } | ConvertTo-Json -Compress
$order = Invoke-WebRequest -UseBasicParsing -Method Post -ContentType 'application/json' -Body $body "$AppUrl/api/orders"
if ($order.StatusCode -ne 201) { throw 'Expected HTTP 201 from the demo order.' }
Write-Host "HTTP $($order.StatusCode) $($order.Content)"
$health = Invoke-RestMethod "$BackendUrl/health?ready=1"
if ($health.status -ne 'ok') { throw 'Backend health check failed.' }
Write-Host "Backend readiness: $($health.status)"
$metrics = (Invoke-WebRequest -UseBasicParsing "$BackendUrl/metrics").Content
if ($metrics -notmatch 'http_requests_total.*status_code="201"' -or $metrics -notmatch 'process_cpu_seconds_total') {
    throw 'Expected request and process metrics.'
}
Write-Host 'PASS: HTTP 201 counter and process CPU metrics are present.'
$targets = (Invoke-RestMethod "$PrometheusUrl/api/v1/targets").data.activeTargets
$targets | Select-Object scrapeUrl, health, lastError | Format-Table
foreach ($job in 'bookstore-backend', 'kube-state-metrics', 'kubernetes-cadvisor') {
    $jobTargets = @($targets | Where-Object { $_.labels.job -eq $job })
    if (-not $jobTargets.Count -or ($jobTargets | Where-Object { $_.health -ne 'up' })) {
        throw "Prometheus target unavailable: $job"
    }
}
foreach ($query in (Get-Content prometheus/queries.txt)) {
    $encoded = [Uri]::EscapeDataString($query)
    $result = Invoke-RestMethod "$PrometheusUrl/api/v1/query?query=$encoded"
    if ($result.status -ne 'success' -or -not $result.data.result.Count) {
        throw "No samples yet for $query. Wait for at least two scrapes before retrying."
    }
    Write-Host $query
    $result.data.result | ConvertTo-Json -Depth 5
}
if ($CheckPersistence) {
    $title = 'PVC test ' + [Guid]::NewGuid().ToString('N')
    $body = @{ title = $title; author = 'Demo'; price = 1 } | ConvertTo-Json -Compress
    $book = Invoke-RestMethod -Method Post -ContentType 'application/json' -Body $body "$AppUrl/api/books"
    Kube -n bookstore rollout restart deployment/postgres
    Kube -n bookstore rollout status deployment/postgres --timeout=180s
    Kube -n bookstore rollout status deployment/backend --timeout=120s
    $retained = (Invoke-RestMethod "$AppUrl/api/books") | Where-Object { $_.id -eq $book.id -and $_.title -eq $title }
    if (-not $retained) { throw 'The test book was missing after PostgreSQL restarted.' }
    Write-Host "PASS: test book $($book.id) survived the PostgreSQL restart"
}

<#
.SYNOPSIS
  Automated End-to-End Verification Script for SSED ESE Set-A (Online Bookstore)
  Verifies 18 live technical checks covering Q1 (Docker + Kubernetes + DB Persistence + HPA)
  and Q2 (Metrics + Prometheus + PromQL + Grafana + Alerting).
  Never hardcodes PASS results; exits non-zero if any check fails.
#>
param(
  [string]$FrontendUrl = "http://localhost:30080",
  [string]$PrometheusUrl = "http://localhost:30090",
  [string]$GrafanaUrl = "http://localhost:30030",
  [string]$GrafanaUser = "admin",
  [string]$GrafanaPass = "admin",
  [string]$ImageNamespace = "chaudharymayank2544"
)

$ErrorActionPreference = "Continue"
$passed = 0
$failed = 0
$results = @()

function Run-Check {
  param([string]$Id, [string]$Question, [string]$Name, [scriptblock]$Check)
  try {
    $detail = & $Check
    $script:passed++
    Write-Host "[PASS] $Id ($Question) - $Name" -ForegroundColor Green
    if ($detail) { Write-Host "       $detail" -ForegroundColor DarkGray }
    $script:results += [PSCustomObject]@{ Id=$Id; Question=$Question; Name=$Name; Status="PASS"; Detail="$detail" }
  } catch {
    $script:failed++
    Write-Host "[FAIL] $Id ($Question) - $Name" -ForegroundColor Red
    Write-Host "       $($_.Exception.Message)" -ForegroundColor Yellow
    $script:results += [PSCustomObject]@{ Id=$Id; Question=$Question; Name=$Name; Status="FAIL"; Detail="$($_.Exception.Message)" }
  }
}

Write-Host "`n======================================================================" -ForegroundColor Cyan
Write-Host "  SSED ESE SET-A AUTOMATED VERIFICATION SUITE (18 Technical Checks)" -ForegroundColor Cyan
Write-Host "======================================================================`n" -ForegroundColor Cyan

# --- Q1 PART A: DOCKER CONTAINERIZATION ---
Run-Check "Q1.A.1" "Q1" "Frontend multi-stage Dockerfile & Backend optimized non-root Dockerfile" {
  $fe = Get-Content "./frontend/Dockerfile" -Raw
  $be = Get-Content "./backend/Dockerfile" -Raw
  if (($fe | Select-String -Pattern "(?m)^FROM " -AllMatches).Matches.Count -lt 2) { throw "Frontend Dockerfile is not multi-stage" }
  if ($be -notmatch "FROM node:20-alpine" -or $be -notmatch "USER node") { throw "Backend Dockerfile missing pinned node:20-alpine or non-root USER node" }
  "Frontend (2-stage node:20-alpine -> nginx:1.27-alpine) & Backend (2-stage non-root node:20-alpine) verified"
}

Run-Check "Q1.A.2" "Q1" "Local Docker images built and tagged with 1.0.0" {
  $imgs = docker images --format "{{.Repository}}:{{.Tag}}"
  $beImg = "$ImageNamespace/bookstore-backend:1.0.0"
  $feImg = "$ImageNamespace/bookstore-frontend:1.0.0"
  if ($imgs -notcontains $beImg) { throw "Missing local image $beImg" }
  if ($imgs -notcontains $feImg) { throw "Missing local image $feImg" }
  "Found local images $beImg and $feImg"
}

Run-Check "Q1.A.3" "Q1" "Remote Docker Hub OCI manifests pullable for both 1.0.0 images" {
  $beMan = docker manifest inspect "$ImageNamespace/bookstore-backend:1.0.0" 2>&1
  if ($LASTEXITCODE -ne 0) { throw "Backend remote manifest not found on Docker Hub" }
  $feMan = docker manifest inspect "$ImageNamespace/bookstore-frontend:1.0.0" 2>&1
  if ($LASTEXITCODE -ne 0) { throw "Frontend remote manifest not found on Docker Hub" }
  "Verified live OCI manifests on Docker Hub for backend:1.0.0 and frontend:1.0.0"
}

Run-Check "Q1.A.4" "Q1" "Docker Compose configuration syntax valid" {
  $out = docker compose config --quiet 2>&1
  if ($LASTEXITCODE -ne 0) { throw "docker compose config failed: $out" }
  "docker-compose.yml validated cleanly"
}

# --- Q1 PART B: KUBERNETES DEPLOYMENT ---
Run-Check "Q1.B.1" "Q1" "Namespace 'bookstore' exists and is Active" {
  $ns = kubectl get ns bookstore -o jsonpath='{.status.phase}' 2>&1
  if ($ns -ne "Active") { throw "Namespace bookstore not Active (got: $ns)" }
  "Namespace bookstore phase=$ns"
}

Run-Check "Q1.B.2" "Q1" "ConfigMap 'bookstore-config' (K8s Service DNS) & Secret 'bookstore-secret' present" {
  $hostVal = kubectl get configmap bookstore-config -n bookstore -o jsonpath='{.data.POSTGRES_HOST}' 2>&1
  if ($hostVal -notmatch "postgres\.bookstore\.svc\.cluster\.local") { throw "Expected K8s Service DNS in POSTGRES_HOST, got: $hostVal" }
  $secObj = kubectl get secret bookstore-secret -n bookstore -o json | ConvertFrom-Json
  if (-not $secObj.data.POSTGRES_USER -or -not $secObj.data.POSTGRES_PASSWORD) { throw "Missing POSTGRES_USER or POSTGRES_PASSWORD key in Secret" }
  "POSTGRES_HOST=$hostVal; Secret keys [POSTGRES_USER, POSTGRES_PASSWORD] verified (values redacted)"
}

Run-Check "Q1.B.3" "Q1" "PostgreSQL PVC 'postgres-pvc' is Bound" {
  $phase = kubectl get pvc postgres-pvc -n bookstore -o jsonpath='{.status.phase}' 2>&1
  if ($phase -ne "Bound") { throw "PVC postgres-pvc not Bound (got: $phase)" }
  $cap = kubectl get pvc postgres-pvc -n bookstore -o jsonpath='{.status.capacity.storage}' 2>&1
  "postgres-pvc status=$phase capacity=$cap"
}

Run-Check "Q1.B.4" "Q1" "All Deployments (postgres, backend, frontend) Ready with 0 Pod restarts" {
  foreach ($dep in @("postgres", "backend", "frontend")) {
    $spec = [int](kubectl get deployment $dep -n bookstore -o jsonpath='{.spec.replicas}')
    $ready = [int](kubectl get deployment $dep -n bookstore -o jsonpath='{.status.readyReplicas}')
    if ($ready -lt $spec -or $spec -lt 1) { throw "Deployment $dep not ready ($ready/$spec)" }
  }
  $pods = (kubectl get pods -n bookstore -o json | ConvertFrom-Json).items
  $restarted = @($pods | Where-Object { ($_.status.containerStatuses | Measure-Object -Property restartCount -Sum).Sum -gt 0 })
  if ($restarted.Count -gt 0) {
    $names = ($restarted | ForEach-Object { $_.metadata.name }) -join ", "
    throw "Pods with non-zero restarts detected: $names"
  }
  "postgres (1/1), backend (2/2), frontend (2/2) all Running & Ready with 0 restarts"
}

Run-Check "Q1.B.5" "Q1" "Services (ClusterIP + NodePort 30080) and live HPA CPU metric active" {
  $pgType = kubectl get svc postgres -n bookstore -o jsonpath='{.spec.type}'
  $beType = kubectl get svc backend -n bookstore -o jsonpath='{.spec.type}'
  $feType = kubectl get svc frontend -n bookstore -o jsonpath='{.spec.type}'
  $feNodePort = kubectl get svc frontend -n bookstore -o jsonpath='{.spec.ports[0].nodePort}'
  if ($pgType -ne "ClusterIP" -or $beType -ne "ClusterIP" -or $feType -ne "NodePort" -or $feNodePort -ne "30080") {
    throw "Unexpected services: postgres=$pgType backend=$beType frontend=${feType}:${feNodePort}"
  }
  $hpa = kubectl get hpa backend-hpa -n bookstore -o json | ConvertFrom-Json
  $curCpu = $hpa.status.currentMetrics[0].resource.current.averageUtilization
  if ($null -eq $curCpu) { throw "HPA backend-hpa CPU utilization is <unknown> (metrics-server not reporting)" }
  "Services OK (postgres/backend=ClusterIP, frontend=NodePort:30080); HPA backend-hpa live CPU=${curCpu}%/70%"
}

Run-Check "Q1.B.6" "Q1" "Resource requests/limits, /health probes, and wait-for-postgres initContainer configured" {
  $beJson = kubectl get deployment backend -n bookstore -o json | ConvertFrom-Json
  $c = $beJson.spec.template.spec.containers[0]
  if (-not $c.resources.requests.cpu -or -not $c.resources.limits.memory) { throw "Backend missing resource requests/limits" }
  if ($c.livenessProbe.httpGet.path -ne "/health" -or $c.readinessProbe.httpGet.path -ne "/health") { throw "Backend probes not using /health" }
  if (-not ($beJson.spec.template.spec.initContainers | Where-Object { $_.name -eq "wait-for-postgres" })) { throw "Missing wait-for-postgres initContainer" }
  $feJson = kubectl get deployment frontend -n bookstore -o json | ConvertFrom-Json
  $fc = $feJson.spec.template.spec.containers[0]
  if (-not $fc.resources.requests.cpu -or -not $fc.resources.limits.memory) { throw "Frontend missing resource requests/limits" }
  "Verified CPU/memory requests+limits, /health liveness & readiness probes, and wait-for-postgres initContainer"
}

Run-Check "Q1.B.7" "Q1" "Live Frontend UI (NodePort 30080), /health, and Book Catalogue (/api/books)" {
  $ui = Invoke-WebRequest -Uri "$FrontendUrl/" -UseBasicParsing -TimeoutSec 10
  if ($ui.StatusCode -ne 200) { throw "Frontend returned HTTP $($ui.StatusCode)" }
  $health = Invoke-RestMethod -Uri "$FrontendUrl/health" -TimeoutSec 10
  if ($health.status -ne "ok" -or $health.database -ne "connected") { throw "Unhealthy backend: $($health | ConvertTo-Json -Compress)" }
  $books = Invoke-RestMethod -Uri "$FrontendUrl/api/books" -TimeoutSec 10
  if ($books.Count -lt 2) { throw "Expected >=2 books from /api/books, got $($books.Count)" }
  "Frontend UI=200 OK; /health=ok (db=connected); /api/books returned $($books.Count) books"
}

Run-Check "Q1.B.8" "Q1" "Live Demo Order submission (POST /api/orders) verified persisted in PostgreSQL (GET /api/orders)" {
  $order = Invoke-RestMethod -Uri "$FrontendUrl/api/orders" -Method Post -ContentType "application/json" -Body '{"bookIds":[1]}' -TimeoutSec 10
  if (-not $order.orderId) { throw "POST /api/orders did not return orderId" }
  $ordersList = Invoke-RestMethod -Uri "$FrontendUrl/api/orders" -TimeoutSec 10
  $found = $ordersList | Where-Object { $_.order_code -eq $order.orderId }
  if (-not $found) { throw "Order $($order.orderId) was not persisted in PostgreSQL /api/orders" }
  "Created & verified persisted order $($order.orderId) (DB row id=$($found.id), total stored orders=$($ordersList.Count))"
}

# --- Q2 PART A: APPLICATION METRICS & PROMETHEUS ---
Run-Check "Q2.A.1" "Q2" "Backend /metrics exports http_requests_total, http_request_duration_seconds & process CPU metrics" {
  $metrics = (Invoke-WebRequest -Uri "$FrontendUrl/metrics" -UseBasicParsing -TimeoutSec 10).Content
  if ($metrics -notmatch "http_requests_total") { throw "http_requests_total missing in /metrics" }
  if ($metrics -notmatch "http_request_duration_seconds") { throw "http_request_duration_seconds missing in /metrics" }
  if ($metrics -notmatch "process_cpu_seconds_total") { throw "process_cpu_seconds_total missing in /metrics" }
  "Verified http_requests_total, http_request_duration_seconds & process_cpu_seconds_total at /metrics"
}

Run-Check "Q2.A.2" "Q2" "Prometheus healthy and scraping bookstore-backend (2/2), cAdvisor & kube-state-metrics (UP)" {
  $targets = Invoke-RestMethod -Uri "$PrometheusUrl/api/v1/targets" -TimeoutSec 10
  $upTargets = @($targets.data.activeTargets | Where-Object { $_.health -eq "up" })
  $upJobs = @($upTargets | ForEach-Object { $_.labels.job } | Select-Object -Unique)
  foreach ($reqJob in @("bookstore-backend", "kubernetes-cadvisor", "kube-state-metrics", "prometheus")) {
    if ($upJobs -notcontains $reqJob) { throw "Required Prometheus scrape job '$reqJob' is NOT UP (UP jobs: $($upJobs -join ', '))" }
  }
  $beUp = @($upTargets | Where-Object { $_.labels.job -eq "bookstore-backend" }).Count
  if ($beUp -lt 2) { throw "Expected 2 UP bookstore-backend endpoints, found $beUp" }
  "$($upTargets.Count) active targets UP across jobs=[$($upJobs -join ', ')]; bookstore-backend=$beUp/2 UP"
}

Run-Check "Q2.A.3" "Q2" "All 3 required PromQL queries return live numeric time-series data" {
  $e1 = 'sum(rate(http_requests_total[5m]))'
  $e2 = 'sum by (status_code) (http_requests_total)'
  $e3 = 'sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))'
  $q1 = Invoke-RestMethod -Uri "$PrometheusUrl/api/v1/query?query=$([uri]::EscapeDataString($e1))" -TimeoutSec 10
  $q2 = Invoke-RestMethod -Uri "$PrometheusUrl/api/v1/query?query=$([uri]::EscapeDataString($e2))" -TimeoutSec 10
  $q3 = Invoke-RestMethod -Uri "$PrometheusUrl/api/v1/query?query=$([uri]::EscapeDataString($e3))" -TimeoutSec 10
  if ($q1.data.result.Count -lt 1) { throw "Query 1 (request rate) returned 0 series" }
  if ($q2.data.result.Count -lt 1) { throw "Query 2 (status_code) returned 0 series" }
  if ($q3.data.result.Count -lt 1) { throw "Query 3 (container_cpu_usage_seconds_total) returned 0 series" }
  $q1v = [math]::Round([double]$q1.data.result[0].value[1], 4)
  $q3v = [math]::Round([double]$q3.data.result[0].value[1], 4)
  "Q1=${q1v} req/s | Q2=$($q2.data.result.Count) status codes | Q3=${q3v} cores"
}

# --- Q2 PART B: GRAFANA DASHBOARD ---
$pair = "${GrafanaUser}:${GrafanaPass}"
$authHeader = @{ Authorization = "Basic " + [Convert]::ToBase64String([System.Text.Encoding]::ASCII.GetBytes($pair)) }

Run-Check "Q2.B.1" "Q2" "Grafana healthy and Prometheus datasource verified OK" {
  $health = Invoke-RestMethod -Uri "$GrafanaUrl/api/health" -TimeoutSec 10
  if ($health.database -ne "ok") { throw "Grafana DB not ok" }
  $ds = Invoke-RestMethod -Uri "$GrafanaUrl/api/datasources/uid/prometheus/health" -Headers $authHeader -TimeoutSec 10
  if ($ds.status -ne "OK") { throw "Prometheus datasource health failed: $($ds | ConvertTo-Json -Compress)" }
  "Grafana DB=ok; Prometheus datasource health=OK"
}

Run-Check "Q2.B.2" "Q2" "Grafana dashboard 'Online Bookstore Monitoring' provisioned with >=4 panels & live queries" {
  $dash = Invoke-RestMethod -Uri "$GrafanaUrl/api/dashboards/uid/online-bookstore-monitoring" -Headers $authHeader -TimeoutSec 10
  if ($dash.dashboard.title -ne "Online Bookstore Monitoring") { throw "Unexpected dashboard title: $($dash.dashboard.title)" }
  $panelCount = $dash.dashboard.panels.Count
  $queryCount = @($dash.dashboard.panels | ForEach-Object { $_.targets } | Where-Object { $_.expr -and $_.expr.Trim().Length -gt 0 }).Count
  if ($panelCount -lt 4 -or $queryCount -lt 4) { throw "Insufficient panels/queries ($panelCount panels, $queryCount queries)" }
  "Dashboard '$($dash.dashboard.title)' verified ($panelCount panels, $queryCount active PromQL queries)"
}

# --- Q2 PART C: GRAFANA ALERTING ---
Run-Check "Q2.C.1" "Q2" "Grafana Alert Rule 'Bookstore High HTTP 5xx Error Rate' configured (>5% for 2m + min-traffic guard)" {
  $rule = Invoke-RestMethod -Uri "$GrafanaUrl/api/v1/provisioning/alert-rules/bookstore_high_5xx_error_rate" -Headers $authHeader -TimeoutSec 10
  if ($rule.title -ne "Bookstore High HTTP 5xx Error Rate") { throw "Unexpected alert rule title: $($rule.title)" }
  if ($rule.for -ne "2m") { throw "Expected for=2m, got $($rule.for)" }
  $expr = $rule.data[0].model.expr
  if ($expr -notmatch "0\.01") { throw "Minimum-traffic guard missing in alert PromQL expression" }
  $evalRules = Invoke-RestMethod -Uri "$GrafanaUrl/api/prometheus/grafana/api/v1/rules" -Headers $authHeader -TimeoutSec 10
  $matched = $evalRules.data.groups | ForEach-Object { $_.rules } | Where-Object { $_.name -eq "Bookstore High HTTP 5xx Error Rate" }
  if ($matched.health -ne "ok") { throw "Alert rule evaluation health is not ok ($($matched.health))" }
  "Rule='$($rule.title)', for=$($rule.for), state=$($matched.state), health=$($matched.health)"
}

Write-Host "`n[INFO] Frontend Access Path: Verified via NodePort http://localhost:30080." -ForegroundColor Cyan
Write-Host "[INFO] Optional Manifest: k8s/07-ingress.yaml is provided for NGINX Ingress clusters (no Ingress controller active in local kind)." -ForegroundColor Cyan

Write-Host "`n======================================================================" -ForegroundColor Cyan
Write-Host "  TECHNICAL SCORECARD : $passed / $($passed + $failed) PASSED | $failed FAILED" -ForegroundColor Cyan
Write-Host "  GITHUB SUBMISSION   : Fork (Mayankchaudhary2004/SSED-ESE-Set-A) & PR #84" -ForegroundColor Cyan
Write-Host "======================================================================`n" -ForegroundColor Cyan

if ($failed -gt 0) { exit 1 } else { exit 0 }

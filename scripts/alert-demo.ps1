param([string]$AppUrl = 'http://localhost:8180')
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)

function Kube {
    & kubectl @args
    if ($LASTEXITCODE -ne 0) { throw "kubectl failed: $($args -join ' ')" }
}

try {
    Kube -n bookstore set env deployment/backend ENABLE_ALERT_DEMO=true
    Kube -n bookstore rollout status deployment/backend --timeout=120s
    $deadline = (Get-Date).AddMinutes(4)
    $errors = 0
    do {
        $status = curl.exe --silent --max-time 5 --output NUL --write-out '%{http_code}' "$AppUrl/api/alert-demo"
        if ($status -eq '503') {
            $errors++
            if ($errors % 30 -eq 0) { Write-Host "$errors demo responses with HTTP 503" }
        }
        Start-Sleep -Seconds 1
    } while ((Get-Date) -lt $deadline)
    if ($errors -lt 30) { throw "Only $errors HTTP 503 responses. Check the frontend port-forward." }
} finally {
    Kube -n bookstore set env deployment/backend ENABLE_ALERT_DEMO-
    Kube -n bookstore rollout status deployment/backend --timeout=120s
}

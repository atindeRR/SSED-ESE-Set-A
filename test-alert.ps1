param([int]$Seconds=240)
$ErrorActionPreference='Stop'
$base='http://127.0.0.1:18080/api'
kubectl -n bookstore set env deployment/backend DEMO_ERRORS=true
try {
    kubectl -n bookstore rollout status deployment/backend --timeout=180s
    if ($LASTEXITCODE) { throw 'Backend not ready' }
    for ($i=0; $i -lt $Seconds; $i++) {
        $null=Invoke-RestMethod "$base/books"
        if ($i % 3 -eq 0) {
            try { Invoke-WebRequest "$base/demo-error" | Out-Null }
            catch { if ([int]$_.Exception.Response.StatusCode -ne 503) { throw } }
        }
        Start-Sleep -Seconds 1
    }
} finally {
    kubectl -n bookstore set env deployment/backend DEMO_ERRORS-
    kubectl -n bookstore rollout status deployment/backend --timeout=180s
}

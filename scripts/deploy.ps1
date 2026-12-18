$ErrorActionPreference = 'Stop'
Push-Location "$PSScriptRoot/.."
try {
    & ./scripts/credentials.ps1
    kubectl apply -k .
    if ($LASTEXITCODE) { throw 'Apply failed' }
    foreach ($component in 'postgres','backend','frontend','kube-state-metrics','prometheus','grafana') {
        kubectl rollout status -n bookstore deployment/$component --timeout=240s
        if ($LASTEXITCODE) { throw "$component did not become ready" }
    }
    kubectl get pods,svc,pvc -n bookstore
} finally { Pop-Location }

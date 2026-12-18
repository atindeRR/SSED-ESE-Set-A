# Run from the repository root in PowerShell 7.4+ against the local Kind lab.
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
$context = 'kind-bookstore'
$ns = 'bookstore-check-' + [guid]::NewGuid().ToString('N').Substring(0,8)
function Invoke-LabKubectl { kubectl --context $context -n $ns @args }
function Get-DatabaseSnapshot {
    $pod = Invoke-LabKubectl get pod -l app=postgres -o json | ConvertFrom-Json
    $claim = Invoke-LabKubectl get pvc books -o json | ConvertFrom-Json
    $books = kubectl --context $context -n $ns exec deployment/backend -c backend -- node -e "fetch('http://localhost:3000/api/books').then(r=>r.text()).then(console.log)" | ConvertFrom-Json
    [ordered]@{time=(Get-Date).ToString('o');pod=$pod.items[0].metadata.name;podUID=$pod.items[0].metadata.uid;claimUID=$claim.metadata.uid;volume=$claim.spec.volumeName;books=$books}
}
kubectl --context $context create namespace $ns
try {
    foreach ($path in (Get-ChildItem k8s/0[1-5]-*.yaml | Sort-Object Name)) {
        (Get-Content $path -Raw).Replace('namespace: bookstore',"namespace: $ns") | kubectl --context $context -n $ns apply -f -
    }
    Invoke-LabKubectl rollout status deployment/backend --timeout=150s
    $title = "Persistence check $ns"
    kubectl --context $context -n $ns exec deployment/backend -c backend -- node -e "fetch('http://localhost:3000/api/books',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({title:'$title',author:'Lab',price:12.50})}).then(r=>{if(r.status!==201)throw Error(r.status);return r.text()}).then(console.log)"
    $before = Get-DatabaseSnapshot
    Invoke-LabKubectl rollout restart deployment/postgres
    Invoke-LabKubectl rollout status deployment/postgres --timeout=150s
    # The API may restart as its old pool connections close.
    for ($attempt = 1; $attempt -le 24; $attempt++) {
        Start-Sleep -Seconds 5
        try {
            $after = Get-DatabaseSnapshot
            if ($after.books | Where-Object title -eq $title) { break }
        } catch { if ($attempt -eq 24) { throw } }
    }
    $restarts = kubectl --context $context -n $ns get pods -l app=backend -o jsonpath='{.items[0].status.containerStatuses[0].restartCount}'
    $a = $before.books | Where-Object title -eq $title
    $b = $after.books | Where-Object title -eq $title
    if (!$a -or !$b -or $before.podUID -eq $after.podUID -or !$before.volume -or $before.volume -ne $after.volume -or $before.claimUID -ne $after.claimUID -or ($a | ConvertTo-Json) -ne ($b | ConvertTo-Json)) { throw 'Persistence verification failed' }
    [ordered]@{namespace=$ns;backendRestarts=$restarts;before=$before;after=$after;result='PASS'} | ConvertTo-Json -Depth 8 | Set-Content "evidence/$ns.json"
    Write-Output "Verified $ns"
} finally {
    kubectl --context $context delete namespace $ns --wait=false
}

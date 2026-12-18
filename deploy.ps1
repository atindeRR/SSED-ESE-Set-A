$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
function Invoke-Kube {
    & kubectl @args
    if ($LASTEXITCODE) { throw "kubectl failed: $args" }
}
Invoke-Kube apply -f k8s/00-namespace.yaml
if (!(Invoke-Kube -n bookstore get secret credentials --ignore-not-found -o name)) {
    $template = Get-Content k8s/02-secret.yaml -Raw
    $template.Replace('GENERATE_DB',[guid]::NewGuid().ToString('N')).Replace('GENERATE_ADMIN',[guid]::NewGuid().ToString('N')) | kubectl create -f -
    if ($LASTEXITCODE) { throw 'Secret creation failed' }
}
Get-ChildItem k8s/*.yaml -Exclude '00-*','02-*' | ForEach-Object { Invoke-Kube apply -f $_.FullName }
if (Test-Path monitoring) {
    foreach ($item in 'prom-config=prometheus/prometheus.yml','dashboards=grafana/dashboard.json','datasources=grafana/datasource.yaml','providers=grafana/provider.yaml','alerts=grafana/alert.yaml') {
        $name,$file = $item.Split('=')
        Invoke-Kube -n bookstore create configmap $name --from-file=$file --dry-run=client -o yaml | kubectl apply -f -
        if ($LASTEXITCODE) { throw "ConfigMap failed: $name" }
    }
    Invoke-Kube apply -f monitoring
}
Invoke-Kube -n bookstore get 'svc,pvc,pods'

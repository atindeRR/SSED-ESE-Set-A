param([string]$Registry = 'fahim05', [string]$Tag = '1.0')
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)

function Kube {
    & kubectl @args
    if ($LASTEXITCODE -ne 0) { throw "kubectl failed: $($args -join ' ')" }
}

if ($Registry -and $Registry -notmatch '^[a-z0-9][a-z0-9_-]*$') { throw 'Use a Docker Hub username, or an empty string for local images.' }
if ($Tag -notmatch '^[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}$') { throw 'Invalid Docker image tag.' }

function New-LocalSecret($Namespace, $Name, $Key, [switch]$Postgres) {
    $existing = Kube -n $Namespace get secret $Name --ignore-not-found -o name
    if ($existing) { return }
    $data = @{ $Key = ([Guid]::NewGuid().ToString('N') + [Guid]::NewGuid().ToString('N')) }
    if ($Postgres) { $data.POSTGRES_USER = 'bookstore' }
    @{
        apiVersion = 'v1'
        kind = 'Secret'
        metadata = @{ name = $Name; namespace = $Namespace }
        type = 'Opaque'
        stringData = $data
    } | ConvertTo-Json -Depth 4 -Compress | kubectl create -f -
    if ($LASTEXITCODE -ne 0) { throw "Could not create Secret $Name" }
}

function Set-Config($Name, $Path) {
    Kube -n monitoring create configmap $Name --from-file=$Path --dry-run=client -o yaml | kubectl apply -f -
    if ($LASTEXITCODE -ne 0) { throw "Could not apply ConfigMap $Name" }
}

Kube apply -f k8s/00-namespace.yaml -f monitoring/00-namespace.yaml
New-LocalSecret bookstore postgres-credentials POSTGRES_PASSWORD -Postgres
New-LocalSecret monitoring grafana-credentials password
Kube apply -f k8s/01-configmap.yaml -f k8s/03-database-pvc.yaml -f k8s/04-database.yaml
Kube -n bookstore rollout status deployment/postgres --timeout=180s

$prefix = if ($Registry) { "$Registry/" } else { '' }
foreach ($app in @(@{ name='backend'; file='05' }, @{ name='frontend'; file='06' })) {
    $name = $app.name
    $path = "k8s/$($app.file)-$name.yaml"
    (Get-Content -Raw $path).Replace("bookstore-${name}:1.0", "${prefix}bookstore-${name}:$Tag") | kubectl apply -f -
    if ($LASTEXITCODE -ne 0) { throw "Could not deploy $name" }
    Kube -n bookstore rollout status "deployment/$name" --timeout=180s
}

Set-Config prometheus-config prometheus/prometheus.yml
Set-Config grafana-datasource grafana/datasource.yaml
Set-Config grafana-dashboards grafana/dashboards.yaml
Set-Config grafana-alerting grafana/alerting.yaml
Set-Config grafana-dashboard-json grafana/online-bookstore.json
Kube apply -f monitoring/kube-state-metrics.yaml -f monitoring/prometheus.yaml -f monitoring/grafana.yaml
foreach ($name in 'kube-state-metrics', 'prometheus', 'grafana') {
    Kube -n monitoring rollout status "deployment/$name" --timeout=180s
}
Kube -n bookstore get 'pods,svc,pvc'
Kube -n monitoring get 'pods,svc'

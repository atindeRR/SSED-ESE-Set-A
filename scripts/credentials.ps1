$ErrorActionPreference = 'Stop'
kubectl apply -f k8s/00-namespace.yaml
if ($LASTEXITCODE) { throw 'Cannot create namespace' }
$existing = kubectl get secret bookstore-credentials -n bookstore --ignore-not-found -o name
if ($LASTEXITCODE) { throw 'Cannot inspect Secret' }
if (!$existing) {
    $template = Get-Content -Raw k8s/02-secret.yaml
    $template.Replace('__DB_PASSWORD__',[guid]::NewGuid().ToString('N')).Replace('__GF_PASSWORD__',[guid]::NewGuid().ToString('N')) | kubectl create -f -
    if ($LASTEXITCODE) { throw 'Secret generation failed' }
}

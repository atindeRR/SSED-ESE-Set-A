param(
  [Parameter(Mandatory = $true)]
  [string]$DockerHubUser
)
$ErrorActionPreference = 'Stop'
if ($DockerHubUser -notmatch '^[a-z0-9]+(?:[._-][a-z0-9]+)*$') {
  throw 'DockerHubUser must be a lowercase Docker Hub namespace.'
}
$projectRoot = Resolve-Path (Join-Path $PSScriptRoot '..')
$k8sRoot = Join-Path $projectRoot 'k8s'
foreach ($manifestName in @('00-namespace.yaml', '01-configmap.yaml', '03-database-pvc.yaml')) {
  & kubectl apply -f (Join-Path $k8sRoot $manifestName)
  if ($LASTEXITCODE -ne 0) { throw "Failed to apply $manifestName." }
}
& (Join-Path $PSScriptRoot 'create-secret.ps1')
if ($LASTEXITCODE -ne 0) { throw 'Kubernetes Secret creation failed.' }
$rendered = & kubectl kustomize $k8sRoot
if ($LASTEXITCODE -ne 0) { throw 'Could not render Kubernetes Kustomize resources.' }
$renderedYaml = ($rendered -join "`n").Replace('__DOCKERHUB_USER__', $DockerHubUser)
$renderedYaml | & kubectl apply -f -
if ($LASTEXITCODE -ne 0) { throw 'Failed to apply the rendered bookstore resources.' }
Write-Host "Bookstore manifests applied using Docker Hub namespace '$DockerHubUser'."

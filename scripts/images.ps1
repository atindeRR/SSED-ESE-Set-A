param([string]$Registry = 'fahim05', [string]$Tag = '1.0', [switch]$Publish)
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)

if ($Publish -and -not $Registry) { throw 'Docker Hub username is required to publish.' }
$prefix = if ($Registry) { "$Registry/" } else { '' }
foreach ($app in 'backend', 'frontend') {
    $image = "${prefix}bookstore-${app}:$Tag"
    docker build -t $image $app
    if ($LASTEXITCODE -ne 0) { throw "Build failed for $image" }
    if ($Publish) {
        docker push $image
        if ($LASTEXITCODE -ne 0) { throw "Push failed for $image" }
        docker manifest inspect $image | Out-Null
        if ($LASTEXITCODE -ne 0) { throw "Registry lookup failed for $image" }
        Write-Host "Verified Docker Hub manifest for $image"
    }
}

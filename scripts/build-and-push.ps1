param(
  [string]$DockerHubUser = "prakharsiinghh",
  [string]$Tag = "v1"
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot

Write-Host "Building backend image: $DockerHubUser/bookstore-backend:$Tag"
docker build -t "$DockerHubUser/bookstore-backend:$Tag" "$Root/backend"

Write-Host "Building frontend image: $DockerHubUser/bookstore-frontend:$Tag"
docker build -t "$DockerHubUser/bookstore-frontend:$Tag" "$Root/frontend"

Write-Host "Pushing images to Docker Hub..."
docker push "$DockerHubUser/bookstore-backend:$Tag"
docker push "$DockerHubUser/bookstore-frontend:$Tag"

Write-Host "Done. Images pushed:"
Write-Host " - https://hub.docker.com/r/$DockerHubUser/bookstore-backend"
Write-Host " - https://hub.docker.com/r/$DockerHubUser/bookstore-frontend"

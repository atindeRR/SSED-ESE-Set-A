$ErrorActionPreference = 'Stop'
$namespace = 'bookstore'
kubectl get namespace $namespace *> $null
if ($LASTEXITCODE -ne 0) { throw 'Apply k8s/00-namespace.yaml first.' }
$existingDbSecret = kubectl get secret bookstore-db -n $namespace --ignore-not-found -o name
if ($LASTEXITCODE -ne 0) { throw 'Could not inspect the existing bookstore-db Secret.' }
$createDbSecret = [string]::IsNullOrWhiteSpace(($existingDbSecret -join ''))
if ($createDbSecret) {
  $username = Read-Host 'PostgreSQL username'
  $securePassword = Read-Host 'PostgreSQL password' -AsSecureString
  $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
  try { $password = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
  if ([string]::IsNullOrWhiteSpace($username)) { throw 'PostgreSQL username cannot be empty.' }
  if ($password.Length -lt 12) { throw 'Use a PostgreSQL password with at least 12 characters.' }
} else {
  Write-Host 'Existing bookstore-db Secret found; keeping its database credentials to protect the initialized database.'
}
$grafanaPasswordSecure = Read-Host 'Grafana admin password' -AsSecureString
$grafanaPtr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($grafanaPasswordSecure)
try { $grafanaPassword = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($grafanaPtr) }
finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($grafanaPtr) }
if ($grafanaPassword.Length -lt 12) { throw 'Use a Grafana password with at least 12 characters.' }
function ToBase64([string]$value) {
  [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($value))
}
$grafanaPassword64 = ToBase64 $grafanaPassword
if ($createDbSecret) {
  $user64 = ToBase64 $username
  $password64 = ToBase64 $password
  $escapedUsername = [Uri]::EscapeDataString($username)
  $escapedPassword = [Uri]::EscapeDataString($password)
  $databaseName = kubectl get configmap bookstore-config -n $namespace -o 'jsonpath={.data.POSTGRES_DB}'
  $databaseHost = kubectl get configmap bookstore-config -n $namespace -o 'jsonpath={.data.DB_HOST}'
  $databasePort = kubectl get configmap bookstore-config -n $namespace -o 'jsonpath={.data.DB_PORT}'
  if ($LASTEXITCODE -ne 0 -or !$databaseName -or !$databaseHost -or !$databasePort) {
    throw 'Could not read database connection settings from bookstore-config.'
  }
  $escapedDatabaseName = [Uri]::EscapeDataString($databaseName)
  $databaseUrl64 = ToBase64 "postgresql://${escapedUsername}:${escapedPassword}@${databaseHost}:${databasePort}/${escapedDatabaseName}"
  $manifest = @"
apiVersion: v1
kind: Secret
metadata:
  name: bookstore-db
  namespace: bookstore
type: Opaque
data:
  POSTGRES_USER: $user64
  POSTGRES_PASSWORD: $password64
  DATABASE_URL: $databaseUrl64
"@
  $manifest | kubectl apply -f -
  if ($LASTEXITCODE -ne 0) { throw 'Secret creation failed.' }
}
$grafanaManifest = @"
apiVersion: v1
kind: Secret
metadata:
  name: grafana-admin
  namespace: bookstore
type: Opaque
data:
  username: YWRtaW4=
  password: $grafanaPassword64
"@
$grafanaManifest | kubectl apply -f -
if ($LASTEXITCODE -ne 0) { throw 'Grafana Secret creation failed.' }
Remove-Variable password, grafanaPassword, securePassword, grafanaPasswordSecure, manifest, grafanaManifest, user64, password64, databaseUrl64, grafanaPassword64, escapedUsername, escapedPassword, escapedDatabaseName, databaseName, databaseHost, databasePort, username, existingDbSecret -ErrorAction SilentlyContinue
Write-Host 'PostgreSQL and Grafana Kubernetes Secrets created.'

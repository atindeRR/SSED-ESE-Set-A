param(
  [string]$BaseUrl = "http://localhost:30080",
  [int]$DurationSeconds = 300,
  [int]$ErrorEvery = 0,     # 0 = no simulated errors; e.g. 5 = every 5th request hits /api/test-error
  [double]$DelaySeconds = 0.5
)

# Generates steady bookstore traffic so Prometheus/Grafana have data.
#   .\monitoring\traffic.ps1                                  # normal traffic for 5 minutes
#   .\monitoring\traffic.ps1 -DurationSeconds 420 -ErrorEvery 4   # drives the 5xx alert

$deadline = (Get-Date).AddSeconds($DurationSeconds)
$iteration = 0
$errors = 0

while ((Get-Date) -lt $deadline) {
  $iteration++

  try {
    Invoke-WebRequest -Uri "$BaseUrl/api/books" -UseBasicParsing -TimeoutSec 5 | Out-Null
    Invoke-WebRequest -Uri "$BaseUrl/api/orders" -Method Post -ContentType "application/json" `
      -Body '{"bookIds":[1]}' -UseBasicParsing -TimeoutSec 5 | Out-Null
  } catch {
    Write-Host "request failed: $($_.Exception.Message)"
  }

  if ($ErrorEvery -gt 0 -and ($iteration % $ErrorEvery) -eq 0) {
    try {
      Invoke-WebRequest -Uri "$BaseUrl/api/test-error" -UseBasicParsing -TimeoutSec 5 | Out-Null
    } catch {
      $errors++
    }
  }

  if (($iteration % 10) -eq 0) {
    Write-Host "[$(Get-Date -Format HH:mm:ss)] iterations=$iteration simulated_5xx=$errors"
  }

  Start-Sleep -Milliseconds ([int]($DelaySeconds * 1000))
}

Write-Host "Done: iterations=$iteration simulated_5xx=$errors"

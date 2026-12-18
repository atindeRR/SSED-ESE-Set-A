# Sends demo traffic to the Online Bookstore so the dashboard has data and the 5xx alert can be tested.
#   Normal traffic:      .\scripts\generate-traffic.ps1
#   Trigger the alert:   .\scripts\generate-traffic.ps1 -ErrorPercent 30 -Seconds 300
param(
  [string]$BaseUrl = "http://localhost:30080",
  [int]$Seconds = 180,
  [int]$ErrorPercent = 0,
  [int]$DelayMs = 200
)

$end = (Get-Date).AddSeconds($Seconds)
$stats = @{ ok = 0; errors = 0 }
Write-Host "Sending traffic to $BaseUrl for $Seconds s ($ErrorPercent% simulated 5xx)..."

while ((Get-Date) -lt $end) {
  try {
    if ((Get-Random -Maximum 100) -lt $ErrorPercent) {
      Invoke-WebRequest -UseBasicParsing -Uri "$BaseUrl/api/simulate-error" | Out-Null
    } elseif ((Get-Random -Maximum 4) -eq 0) {
      Invoke-WebRequest -UseBasicParsing -Method Post -ContentType "application/json" `
        -Body '{"bookIds":[1]}' -Uri "$BaseUrl/api/orders" | Out-Null
    } else {
      Invoke-WebRequest -UseBasicParsing -Uri "$BaseUrl/api/books" | Out-Null
    }
    $stats.ok++
  } catch {
    $stats.errors++
  }
  Start-Sleep -Milliseconds $DelayMs
}

Write-Host "Done. Successful: $($stats.ok)  Failed (incl. simulated 5xx): $($stats.errors)"

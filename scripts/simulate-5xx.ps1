param(
  [string]$BaseUrl = "http://127.0.0.1:18080",
  [int]$DurationSeconds = 170,
  [int]$IntervalSeconds = 3
)

Write-Host "Sending sustained mixed traffic (200 + 500) to $BaseUrl for ${DurationSeconds}s (every ${IntervalSeconds}s)..."
$badBody = @{ title = "Alert Test"; author = "QA"; price = "invalid-price" } | ConvertTo-Json
$endTime = (Get-Date).AddSeconds($DurationSeconds)
$ok = 0
$err = 0

while ((Get-Date) -lt $endTime) {
  try {
    $null = Invoke-RestMethod -Uri "$BaseUrl/api/books" -Method Get -TimeoutSec 5
    $ok++
  } catch {}
  try {
    $null = Invoke-WebRequest -Uri "$BaseUrl/api/books" -Method Post -ContentType "application/json" -Body $badBody -UseBasicParsing -TimeoutSec 5
  } catch {
    $err++
  }
  Start-Sleep -Seconds $IntervalSeconds
}

Write-Host "Completed: $ok HTTP 200 requests, $err HTTP 500 requests."

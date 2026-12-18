# Local exam cluster only. Invalid numeric input fails before a book can be inserted.
$until = (Get-Date).AddSeconds(190)
$count = 0
while ((Get-Date) -lt $until) {
    $r = Invoke-WebRequest http://127.0.0.1:18080/api/books -Method Post -ContentType application/json -Body '{"title":"Alert test","author":"Demo","price":"invalid"}' -SkipHttpErrorCheck
    if ($r.StatusCode -ne 500) { throw "Unexpected status $($r.StatusCode)" }
    $count++
    Start-Sleep -Milliseconds 650
}
"Received $count controlled HTTP 500 responses"

. "$PSScriptRoot/context.ps1"
$env:GPASS=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String((kubectl get secret grafana -n bookstore -o jsonpath='{.data.password}')))
try {
 $h=@{Authorization="Basic "+[convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes("admin:$env:GPASS"))}
 $fired=$false
 for ($i=0;$i -lt 105;$i++){
  $rule=(Invoke-RestMethod http://127.0.0.1:23000/api/prometheus/grafana/api/v1/rules -Headers $h).data.groups.rules | Where-Object uid -eq books5xx
  "$($rule.lastEvaluation) $($rule.state) $($rule.health)" | Add-Content evidence/audit/states.txt
  if (!$fired -and $rule.state -eq 'firing'){
   $rule | ConvertTo-Json -Depth 10 > evidence/audit/firing.json
   $fired=$true
   node capture.cjs graf
  } elseif ($fired -and $rule.state -eq 'inactive' -and $rule.health -eq 'ok'){
   $rule | ConvertTo-Json -Depth 10 > evidence/audit/recovered.json
   node capture.cjs recovery
   return
  }
  Start-Sleep 7
 }
 throw "Expected Firing then Normal"
} finally {Remove-Item Env:GPASS}

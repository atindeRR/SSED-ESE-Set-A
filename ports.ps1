. "$PSScriptRoot/context.ps1"
foreach ($pair in 'frontend 28080:80','prometheus 29090:9090','grafana 23000:3000') {
 $service,$ports=$pair.Split(' ')
 if ([Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners().Port -contains [int]$ports.Split(":")[0]) { Write-Host "Port already in use for $service. Verify the existing forward."; continue }
 Start-Process kubectl -WindowStyle Hidden -ArgumentList 'port-forward','-n','bookstore',"svc/$service",$ports
}

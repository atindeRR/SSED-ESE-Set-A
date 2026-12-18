$ErrorActionPreference = 'Stop'
foreach ($spec in 'frontend 18080:80','prometheus 19090:9090','grafana 13000:3000') {
    $service,$ports = $spec.Split(' ')
    $local = $ports.Split(':')[0]
    if (!(Get-NetTCPConnection -LocalPort $local -State Listen -ErrorAction SilentlyContinue)) {
        $proc = Start-Process kubectl -ArgumentList "-n bookstore port-forward --address 127.0.0.1 svc/$service $ports" -WindowStyle Hidden -PassThru
        Write-Host "$service http://127.0.0.1:$local (PID $($proc.Id))"
    }
}

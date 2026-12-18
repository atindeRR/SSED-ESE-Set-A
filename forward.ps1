foreach ($pair in 'frontend 18080:80','grafana 13000:3000','prometheus 19090:9090','backend 13001:3000') {
    Start-Process kubectl -WindowStyle Hidden -ArgumentList "-n bookstore port-forward svc/$pair" -PassThru | Select-Object Id
}

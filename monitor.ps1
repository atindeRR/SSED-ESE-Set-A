. "$PSScriptRoot/context.ps1"
if (!(kubectl get secret grafana -n bookstore --ignore-not-found -o name)) {
 $secret=@{apiVersion='v1';kind='Secret';metadata=@{name='grafana';namespace='bookstore'};stringData=@{password=[guid]::NewGuid().ToString('N')}}
 $secret | ConvertTo-Json | kubectl create -f -
}
$ip=kubectl get node seta-control-plane -o jsonpath='{.status.addresses[?(@.type=="InternalIP")].address}'
if (!$ip) {throw 'Node IP not found'}
$cfg=(Get-Content prometheus/prometheus.yml -Raw).Replace('NODE_IP',$ip)
$tmp=New-TemporaryFile
try {
 $cfg | Set-Content $tmp.FullName
 kubectl create configmap prom -n bookstore --from-file="prometheus.yml=$($tmp.FullName)" --dry-run=client -o yaml | kubectl apply -f -
} finally {Remove-Item -LiteralPath $tmp.FullName}
kubectl create configmap boards -n bookstore --from-file=prometheus/source.yaml --from-file=prometheus/provider.yaml --from-file=prometheus/alert.yaml --from-file=prometheus/dashboard.json --dry-run=client -o yaml | kubectl apply -f -
kubectl apply -f prometheus/stack.yaml
foreach($app in 'prometheus','grafana'){kubectl rollout status -n bookstore deploy/$app --timeout=150s}

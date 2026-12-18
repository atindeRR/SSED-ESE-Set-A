. "$PSScriptRoot/context.ps1"
$dir="evidence/audit"
New-Item -ItemType Directory -Force $dir | Out-Null
.\verify.ps1 *> "$dir/resources.txt"
.\check.ps1 *> "$dir/check.txt"
kubectl get pods,svc,pvc -n bookstore > "$dir/cluster.txt"
kubectl get configmap settings -n bookstore -o jsonpath='{.data}{"\n"}' > "$dir/database.txt"
kubectl get secret db -n bookstore >> "$dir/database.txt"
Get-Content "$dir/resources.txt" | Select-String 'Configured database|DNS |mounted at|directory|pgdata|Kubernetes Book|Designing Data|status.*ok|configuration file.*successful|KubeStateMetrics' | ForEach-Object Line >> "$dir/database.txt"
kubectl get configmap prom -n bookstore -o jsonpath='{.data.prometheus\.yml}' > "$dir/live-prometheus.yml"
kubectl get pods -n bookstore -o custom-columns='POD:.metadata.name,IMAGE:.spec.containers[0].image,IMAGE_ID:.status.containerStatuses[0].imageID' > "$dir/running-images.txt"
kubectl exec -n bookstore deploy/backend -- node -e "fetch('http://localhost:3000/drill').then(r=>{console.log('/drill',r.status);if(r.status!==404)process.exitCode=1})" > "$dir/post-test.txt"
Invoke-RestMethod http://127.0.0.1:28080/api/books | Format-Table title,price | Out-String >> "$dir/post-test.txt"
(Invoke-RestMethod http://127.0.0.1:29090/api/v1/targets).data.activeTargets | Format-Table health,scrapeUrl | Out-String >> "$dir/post-test.txt"
(Invoke-WebRequest http://127.0.0.1:28080/metrics).Content | Set-Content "$dir/metrics.txt"
$summary=foreach($name in 'api','web'){
 Get-Content "$dir/build-$name.txt" | Select-String 'naming to' | ForEach-Object Line
 Get-Content "$dir/push-$name.txt" | Select-String 'digest:' | ForEach-Object Line
 $layers=docker image inspect "localhost:5000/seta-$name`:audit" "localhost:5000/seta-$name`:v1" --format '{{json .RootFS.Layers}}'
 "seta-$name audit and v1 have identical filesystem layers = $($layers[0] -eq $layers[1])"
}
$summary | Set-Content "$dir/publish.txt"
Get-Content "$dir/registry.txt" | Select-String "Digest:|Status:" | ForEach-Object Line >> "$dir/publish.txt"
node proof.cjs


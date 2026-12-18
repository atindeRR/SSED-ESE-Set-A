. "$PSScriptRoot/context.ps1"
kubectl get namespace bookstore
kubectl get pods,deploy,svc,pvc -n bookstore
kubectl get cm settings -n bookstore -o jsonpath='{.data}'
kubectl get secret db -n bookstore
kubectl get endpointslices -n bookstore
kubectl exec -n bookstore deploy/frontend -- nginx -t
kubectl exec -n bookstore deploy/backend -- node -e "const u=new URL(process.env.DATABASE_URL); console.log('Configured database host',u.hostname);require('dns').lookup(u.hostname,(e,a)=>{if(e)throw e;console.log('DNS',a)});fetch('http://localhost:3000/health').then(r=>r.text()).then(console.log)"
kubectl exec -n bookstore deploy/postgres -- psql -U reader -d books -c 'SELECT id,title,price FROM books ORDER BY id;'
kubectl get pod -n bookstore -l app=postgres -o jsonpath='{.items[0].spec.volumes[0].persistentVolumeClaim.claimName}{" mounted at "}{.items[0].spec.containers[0].volumeMounts[0].mountPath}{"\n"}'
kubectl exec -n bookstore deploy/postgres -- psql -U reader -d books -c 'SHOW data_directory;'
kubectl get deployments -A -o custom-columns='NAME:.metadata.name' | Where-Object {$_ -match 'kube-state-metrics'} | Measure-Object | Select-Object @{n='KubeStateMetricsDeployments';e={$_.Count}} | Format-List
kubectl get deployment -A -o name | Select-String 'kube-state-metrics' | Out-Host
kubectl get deployment frontend backend -n bookstore -o jsonpath='{range .items[*]}{.metadata.name}{" "}{.spec.template.spec.containers[0].resources}{"\n"}{end}'
kubectl get deployment backend -n bookstore -o jsonpath='{.spec.template.spec.containers[0].livenessProbe}{"\n"}{.spec.template.spec.containers[0].readinessProbe}{"\n"}'
kubectl exec -n bookstore deploy/prometheus -- promtool check config /etc/prometheus/prometheus.yml


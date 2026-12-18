. "$PSScriptRoot/context.ps1"
kubectl apply -f k8s/00-namespace.yaml
kubectl apply -f k8s/01-configmap.yaml
if (!(kubectl get secret db -n bookstore --ignore-not-found -o name)) {
 if (kubectl get pvc books -n bookstore --ignore-not-found -o name) {throw 'Existing PVC without db Secret. Restore its original Secret first.'}
 (Get-Content k8s/02-secret.yaml -Raw).Replace('REPLACE_BEFORE_APPLY',[guid]::NewGuid().ToString('N')) | kubectl create -f -
}
kubectl apply -f k8s/03-database-pvc.yaml
kubectl apply -f k8s/04-database.yaml
kubectl rollout status -n bookstore deploy/postgres --timeout=120s

$ErrorActionPreference = "Stop"

Write-Host "=== Nodes & Namespaces ==="
kubectl get nodes
kubectl get namespaces

Write-Host "`n=== Bookstore Resources ==="
kubectl get pods -n bookstore -o wide
kubectl get deployments -n bookstore
kubectl get svc -n bookstore
kubectl get pvc -n bookstore
kubectl get configmap -n bookstore
kubectl get secrets -n bookstore
kubectl get ingress -n bookstore

Write-Host "`n=== Monitoring Resources ==="
kubectl get pods -n monitoring -o wide
kubectl get svc -n monitoring

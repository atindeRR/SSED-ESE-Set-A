#!/usr/bin/env bash
# Step 3: apply all Kubernetes manifests and wait until everything is Running/Ready.
set -euo pipefail
cd "$(dirname "$0")/.."

kubectl apply -f k8s/

kubectl -n bookstore rollout status deploy/postgres --timeout=240s
kubectl -n bookstore rollout status deploy/backend  --timeout=300s
kubectl -n bookstore rollout status deploy/frontend --timeout=240s

echo
kubectl get pods -n bookstore -o wide
echo
kubectl get svc -n bookstore
echo
kubectl get pvc -n bookstore
echo
kubectl get ingress,hpa,configmap,secret -n bookstore

#!/usr/bin/env bash
set -euo pipefail
k() { kubectl --context minikube -n bookstore "$@"; }
k apply -f k8s/00-namespace.yaml -f k8s/01-configmap.yaml
if [[ -z $(k get secret postgres-auth --ignore-not-found -o name) ]]; then
  DB_PASSWORD=$(openssl rand -hex 24) python3 -c 'import os; print(os.path.expandvars(open("k8s/02-secret.yaml").read()))' | k create -f -
fi
k apply -f k8s/03-database-pvc.yaml
for file in k8s/0[456]*; do
  k apply -f "$file"
  name=$(awk '/^  name:/ {print $2;exit}' "$file")
  k rollout status "deployment/$name" --timeout=180s
done
k get pods,svc,pvc
echo "http://$(minikube ip):31080"

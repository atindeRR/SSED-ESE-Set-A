#!/usr/bin/env bash
set -euo pipefail
kubectl apply -f k8s/00-namespace.yaml -f k8s/01-configmap.yaml
if ! kubectl -n bookstore get secret bookstore-db >/dev/null 2>&1; then
  password=$(openssl rand -hex 20)
  sed "s/__GENERATE_AT_DEPLOYMENT__/$password/" k8s/02-secret.yaml | kubectl create -f -
fi
kubectl apply -f k8s/03-database-pvc.yaml -f k8s/04-database.yaml
kubectl rollout status -n bookstore deployment/db --timeout=4m
kubectl apply -f k8s/05-backend.yaml -f k8s/06-frontend.yaml
for name in backend frontend; do kubectl rollout status -n bookstore deployment/$name --timeout=4m; done

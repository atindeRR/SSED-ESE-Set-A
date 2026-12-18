#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

kubectl apply -f "${ROOT_DIR}/k8s/00-namespace.yaml"
kubectl apply -f "${ROOT_DIR}/k8s/01-configmap.yaml"
kubectl apply -f "${ROOT_DIR}/k8s/02-secret.yaml"
kubectl apply -f "${ROOT_DIR}/k8s/03-database-pvc.yaml"
kubectl apply -f "${ROOT_DIR}/k8s/04-database.yaml"
kubectl apply -f "${ROOT_DIR}/k8s/05-backend.yaml"
kubectl apply -f "${ROOT_DIR}/k8s/06-frontend.yaml"
kubectl apply -f "${ROOT_DIR}/k8s/07-ingress.yaml"
kubectl apply -f "${ROOT_DIR}/k8s/08-hpa.yaml"

kubectl rollout status deployment/postgres -n bookstore --timeout=180s
kubectl rollout status deployment/backend -n bookstore --timeout=180s
kubectl rollout status deployment/frontend -n bookstore --timeout=180s

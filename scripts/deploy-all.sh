#!/usr/bin/env sh
set -eu
ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
cd "$ROOT"
if command -v kind >/dev/null 2>&1 && kubectl config current-context | grep -q '^kind-'; then
  kind load docker-image --name ssed-kind salonisingh2448/bookstore-backend:v2 salonisingh2448/bookstore-frontend:v2
fi
kubectl apply -f k8s/
kubectl rollout status deployment/postgres -n bookstore
kubectl rollout status deployment/backend -n bookstore
kubectl rollout status deployment/frontend -n bookstore
kubectl rollout status deployment/prometheus -n monitoring
kubectl rollout status deployment/grafana -n monitoring

#!/usr/bin/env bash
# Run from any directory; never changes the user's default Kubernetes context.
set -euo pipefail
cd "$(dirname "$0")/.."
export KUBECONFIG="$PWD/.local/kubeconfig"
python3 scripts/create-secrets.py
kubectl apply -f k8s/00-namespace.yaml
kubectl apply -f .local/secrets.yaml
kubectl apply -k k8s
kubectl -n bookstore rollout status deployment/postgres --timeout=240s
kubectl -n bookstore rollout status deployment/backend --timeout=240s
kubectl -n bookstore rollout status deployment/frontend --timeout=240s
# See monitoring/README.md for configuration packaging and application.

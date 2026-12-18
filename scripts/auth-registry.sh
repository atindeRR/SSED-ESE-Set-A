#!/usr/bin/env bash
# Optional for private GHCR images. Uses an isolated Docker config; never commits it.
set -euo pipefail
cd "$(dirname "$0")/.."
export KUBECONFIG="$PWD/.local/kubeconfig"
export DOCKER_CONFIG="$PWD/.local/docker"
mkdir -p "$DOCKER_CONFIG"
chmod 700 .local "$DOCKER_CONFIG"
# Authenticate interactively using your own username and read:packages token if
# needed before running this script:
# DOCKER_CONFIG="$PWD/.local/docker" docker login ghcr.io
if [[ ! -f "$DOCKER_CONFIG/config.json" ]]; then
  printf 'Authenticate Docker using the command above first.\n' >&2
  exit 1
fi
kubectl -n bookstore create secret generic ghcr-pull \
  --type=kubernetes.io/dockerconfigjson \
  --from-file=.dockerconfigjson="$DOCKER_CONFIG/config.json" \
  --dry-run=client -o yaml | kubectl apply -f -
kubectl -n bookstore patch serviceaccount default \
  --type=merge -p '{"imagePullSecrets":[{"name":"ghcr-pull"}]}'
printf 'Registry pull Secret configured in this lab namespace. Restart pending Pods if needed.\n'

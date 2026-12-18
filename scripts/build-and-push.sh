#!/usr/bin/env bash
set -euo pipefail

if [ $# -lt 1 ]; then
  echo "Usage: $0 <dockerhub-username> [tag] [--push]"
  exit 1
fi

DOCKERHUB_USER="$1"
TAG="${2:-1.0.0}"
PUSH_FLAG="${3:-}"

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

echo "Updating Kubernetes manifests to use ${DOCKERHUB_USER}/bookstore-*:${TAG}..."
sed -i.bak -E "s|image: .*/bookstore-backend:.*|image: ${DOCKERHUB_USER}/bookstore-backend:${TAG}|g" "${ROOT_DIR}/k8s/05-backend.yaml"
sed -i.bak -E "s|image: .*/bookstore-frontend:.*|image: ${DOCKERHUB_USER}/bookstore-frontend:${TAG}|g" "${ROOT_DIR}/k8s/06-frontend.yaml"
rm -f "${ROOT_DIR}/k8s/05-backend.yaml.bak" "${ROOT_DIR}/k8s/06-frontend.yaml.bak"

echo "Building backend image ${DOCKERHUB_USER}/bookstore-backend:${TAG}..."
docker build -t "${DOCKERHUB_USER}/bookstore-backend:${TAG}" "${ROOT_DIR}/backend"

echo "Building frontend image ${DOCKERHUB_USER}/bookstore-frontend:${TAG}..."
docker build -t "${DOCKERHUB_USER}/bookstore-frontend:${TAG}" "${ROOT_DIR}/frontend"

if [ "${PUSH_FLAG}" = "--push" ]; then
  echo "Pushing images to Docker Hub..."
  docker push "${DOCKERHUB_USER}/bookstore-backend:${TAG}"
  docker push "${DOCKERHUB_USER}/bookstore-frontend:${TAG}"
fi

echo "Done."

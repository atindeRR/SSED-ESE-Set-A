#!/usr/bin/env bash
# Step 2: build, tag and push both images to Docker Hub.
# Run `docker login -u <your-dockerhub-username>` once before this script.
set -euo pipefail
cd "$(dirname "$0")/.."

DOCKER_USER="${DOCKER_USER:-arprtp}"
TAG="${TAG:-v1}"

docker build -t "${DOCKER_USER}/bookstore-backend:${TAG}"  -t "${DOCKER_USER}/bookstore-backend:latest"  ./backend
docker build -t "${DOCKER_USER}/bookstore-frontend:${TAG}" -t "${DOCKER_USER}/bookstore-frontend:latest" ./frontend

docker images | grep -E "REPOSITORY|bookstore-"

for img in bookstore-backend bookstore-frontend; do
  docker push "${DOCKER_USER}/${img}:${TAG}"
  docker push "${DOCKER_USER}/${img}:latest"
done

echo
echo "Images pushed:"
echo "  https://hub.docker.com/r/${DOCKER_USER}/bookstore-backend"
echo "  https://hub.docker.com/r/${DOCKER_USER}/bookstore-frontend"

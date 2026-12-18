#!/usr/bin/env bash
set -euo pipefail

: "${DOCKERHUB_USERNAME:?Set DOCKERHUB_USERNAME to your Docker Hub username}"
IMAGE_TAG="${IMAGE_TAG:-v1}"
PUSH_IMAGES="${PUSH_IMAGES:-true}"

if [[ "$PUSH_IMAGES" == "true" ]]; then
  PLATFORMS="${PLATFORMS:-linux/arm64,linux/amd64}"
  docker buildx build --platform "$PLATFORMS" \
    -t "${DOCKERHUB_USERNAME}/bookstore-backend:${IMAGE_TAG}" \
    --push ./backend
  docker buildx build --platform "$PLATFORMS" \
    -t "${DOCKERHUB_USERNAME}/bookstore-frontend:${IMAGE_TAG}" \
    --push ./frontend
else
  LOCAL_PLATFORM="${LOCAL_PLATFORM:-linux/arm64}"
  docker buildx build --platform "$LOCAL_PLATFORM" \
    -t "${DOCKERHUB_USERNAME}/bookstore-backend:${IMAGE_TAG}" \
    --load ./backend
  docker buildx build --platform "$LOCAL_PLATFORM" \
    -t "${DOCKERHUB_USERNAME}/bookstore-frontend:${IMAGE_TAG}" \
    --load ./frontend
fi

printf 'Backend image: %s/bookstore-backend:%s\n' "$DOCKERHUB_USERNAME" "$IMAGE_TAG"
printf 'Frontend image: %s/bookstore-frontend:%s\n' "$DOCKERHUB_USERNAME" "$IMAGE_TAG"

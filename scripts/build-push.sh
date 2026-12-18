#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
OWNER="${OWNER:-deepakchwdhry}"
TAG="${TAG:-ese-v1}"
# For GHCR, first authenticate Docker with your own GitHub account (write:packages).
# gh auth token | docker login ghcr.io -u YOUR_LOGIN --password-stdin
for component in backend frontend; do
  image="ghcr.io/$OWNER/ssed-bookstore-$component:$TAG"
  docker build --platform linux/amd64 \
    --label org.opencontainers.image.source="https://github.com/Deepakchwdhry/SSED-ESE-Set-A" \
    --label org.opencontainers.image.description="SSED Set A Online Bookstore $component" \
    -t "$image" "$component"
  docker push "$image"
done

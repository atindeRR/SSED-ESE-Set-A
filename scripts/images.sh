#!/usr/bin/env bash
set -euo pipefail
mkdir -p evidence
for app in backend frontend; do
  image="${1:?Docker Hub account}/bookstore-$app:${2:-set-a-v1}"
  docker build -t "$image" "$app" 2>&1 | tee "evidence/build-$app.log"
  docker push "$image" 2>&1 | tee "evidence/push-$app.log"
done

#!/usr/bin/env bash
# Build and publish the lab images, then pull them into a single-node Kind cluster.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${BOOKSTORE_KIND_NODE:?Set BOOKSTORE_KIND_NODE to your Kind node container name}"
if ! docker container inspect bookstore-registry >/dev/null 2>&1; then
  docker run -d --name bookstore-registry -p 127.0.0.1:5051:5000 registry:2
else
  docker start bookstore-registry >/dev/null
fi
if [[ -z $(docker inspect -f '{{with index .NetworkSettings.Networks "kind"}}{{.IPAddress}}{{end}}' bookstore-registry) ]]; then
  docker network connect kind bookstore-registry
fi
hosts_dir=/etc/containerd/certs.d/localhost:5051
docker exec "$BOOKSTORE_KIND_NODE" mkdir -p "$hosts_dir"
printf '[host."http://bookstore-registry:5000"]\n  capabilities = ["pull", "resolve"]\n' |
  docker exec -i "$BOOKSTORE_KIND_NODE" tee "$hosts_dir/hosts.toml" >/dev/null
for app in frontend backend; do
  image="localhost:5051/bookstore-$app:1.0.0"
  docker build -t "$image" "$app"
  docker push "$image"
  docker exec "$BOOKSTORE_KIND_NODE" ctr -n k8s.io images pull --hosts-dir=/etc/containerd/certs.d "$image"
done

#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
kubectl apply -f k8s/00-namespace.yaml
create_secret() {
  local name=$1 field=$2
  shift 2
  if ! kubectl -n bookstore get secret "$name" >/dev/null 2>&1; then
    openssl rand -hex 24 | tr -d '\n' | kubectl -n bookstore create secret generic "$name" "--from-file=$field=/dev/stdin" "$@"
  fi
}
create_secret bookstore-db POSTGRES_PASSWORD --from-literal=POSTGRES_USER=bookstore
create_secret grafana-admin password
kubectl apply -f k8s/
apply_config() {
  kubectl -n bookstore create configmap "$1" "--from-file=$2" --dry-run=client -o yaml | kubectl apply -f -
}
if [[ -n ${BOOKSTORE_KIND_NODE:-} ]]; then
  # Kind's single-node kubelet has a separate CA and a DNS-only certificate.
  tmpdir=$(mktemp -d)
  trap 'rm -f "$tmpdir/kubelet.pem" "$tmpdir/prometheus.yml"; rmdir "$tmpdir"' EXIT
  docker exec "$BOOKSTORE_KIND_NODE" cat /var/lib/kubelet/pki/kubelet.crt > "$tmpdir/kubelet.pem"
  sed "s|ca_file: .*|ca_file: /etc/prometheus/kubelet.pem\\n    server_name: $BOOKSTORE_KIND_NODE|" prometheus/prometheus.yml > "$tmpdir/prometheus.yml"
  kubectl -n bookstore create configmap prometheus-config --from-file="$tmpdir" --dry-run=client -o yaml | kubectl apply -f -
else
  apply_config prometheus-config prometheus/prometheus.yml
fi
apply_config datasources monitoring/grafana/datasource.yaml
apply_config dashboards monitoring/grafana/provider.yaml
apply_config alerts monitoring/grafana/alert.yaml
apply_config dashboard-json monitoring/grafana/dashboard.json
kubectl apply -f monitoring/stack.yaml
# Reload file-provisioned resources even when only a ConfigMap changed.
kubectl -n bookstore rollout restart deployment/prometheus deployment/grafana
for app in postgres backend frontend prometheus grafana; do
  kubectl -n bookstore rollout status "deployment/$app" --timeout=180s
done

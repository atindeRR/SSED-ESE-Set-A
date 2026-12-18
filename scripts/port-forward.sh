#!/usr/bin/env bash
set -euo pipefail

target="${1:-app}"
case "$target" in
  app)
    local_port="${APP_LOCAL_PORT:-8081}"
    exec kubectl port-forward --address 127.0.0.1 \
      --namespace bookstore service/frontend "${local_port}:80"
    ;;
  prometheus)
    local_port="${PROMETHEUS_LOCAL_PORT:-19090}"
    exec kubectl port-forward --address 127.0.0.1 \
      --namespace monitoring service/prometheus "${local_port}:9090"
    ;;
  grafana)
    local_port="${GRAFANA_LOCAL_PORT:-3001}"
    exec kubectl port-forward --address 127.0.0.1 \
      --namespace monitoring service/grafana "${local_port}:3000"
    ;;
  *)
    printf 'Usage: %s [app|prometheus|grafana]\n' "$0" >&2
    exit 2
    ;;
esac

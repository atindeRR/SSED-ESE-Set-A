#!/usr/bin/env bash
set -euo pipefail
context=${KUBE_CONTEXT:-minikube}
url=${GRAFANA_URL:-http://127.0.0.1:3001}
password=$(kubectl --context "$context" -n bookstore-monitoring get secret grafana-admin \
  -o jsonpath='{.data.password}' | base64 -d)
[[ $password =~ ^[0-9a-f]{48}$ ]]
printf 'user = "admin:%s"\n' "$password" | curl -fsS --max-time 10 --config - "$url${1:?Provide an API path}"

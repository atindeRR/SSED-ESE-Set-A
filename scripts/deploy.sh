#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

context=${KUBE_CONTEXT:-minikube}
mode=${1:-all}
k() { kubectl --context "$context" "$@"; }

deploy_app() {
  k apply -f k8s/00-namespace.yaml -f k8s/01-configmap.yaml
  if [[ -z $(k -n bookstore get secret bookstore-db --ignore-not-found -o name) ]]; then
    local template password
    template=$(<k8s/02-secret.yaml)
    password=$(openssl rand -hex 24)
    printf '%s\n' "${template//__GENERATED_HEX_PASSWORD__/$password}" | k create -f -
  fi
  k apply -f k8s/03-database-pvc.yaml -f k8s/04-database.yaml \
    -f k8s/05-backend.yaml -f k8s/06-frontend.yaml
  if [[ ${ENABLE_INGRESS:-0} == 1 ]]; then
    k apply -f k8s/07-ingress.yaml
  fi
  k -n bookstore rollout status deployment/postgres --timeout=240s
  k -n bookstore rollout status deployment/backend --timeout=240s
  k -n bookstore rollout status deployment/frontend --timeout=240s
}

config_map() {
  k -n bookstore-monitoring create configmap "$1" --from-file="$2" \
    --dry-run=client -o yaml | k apply -f -
}

deploy_monitoring() {
  local password kubelet_ca config
  k apply -f monitoring/namespace.yaml
  if [[ -z $(k -n bookstore-monitoring get secret grafana-admin --ignore-not-found -o name) ]]; then
    password=$(openssl rand -hex 24)
    printf 'apiVersion: v1\nkind: Secret\nmetadata:\n  name: grafana-admin\n  namespace: bookstore-monitoring\nstringData:\n  password: "%s"\n' "$password" | k create -f -
  fi

  if [[ -n ${KUBELET_CA_FILE:-} ]]; then
    config_map kubelet-ca "ca.crt=$KUBELET_CA_FILE"
  elif [[ $context == minikube ]]; then
    # Minikube stores the serving leaf first, followed by its dedicated signing CA.
    kubelet_ca=$(minikube -p minikube ssh -- 'sudo cat /var/lib/kubelet/pki/kubelet.crt' </dev/null |
      awk '/BEGIN CERTIFICATE/ { certificate++ } certificate > 1')
    printf '%s\n' "$kubelet_ca" | openssl x509 -noout
    printf '%s\n' "$kubelet_ca" | config_map kubelet-ca 'ca.crt=/dev/stdin'
  else
    printf 'Set KUBELET_CA_FILE to a CA bundle for the kubelet serving certificates.\n' >&2
    return 1
  fi
  if [[ $context == minikube ]]; then
    config_map prometheus-config prometheus/prometheus.yml
  else
    sed '/^      server_name: minikube$/d' prometheus/prometheus.yml |
      config_map prometheus-config 'prometheus.yml=/dev/stdin'
  fi
  config_map grafana-datasource grafana/datasource.yaml
  config_map grafana-dashboard-provider grafana/dashboard-provider.yaml
  config_map grafana-dashboard grafana/bookstore-dashboard.json
  config_map grafana-alerts grafana/alerts.yaml

  for config in prometheus kube-state-metrics grafana; do
    k apply -f "monitoring/$config.yaml"
  done
  for config in prometheus kube-state-metrics grafana; do
    k -n bookstore-monitoring rollout status "deployment/$config" --timeout=240s
  done
}

case "$mode" in
  app) deploy_app ;;
  monitoring) deploy_monitoring ;;
  all) deploy_app; deploy_monitoring ;;
  *) printf 'Usage: bash scripts/deploy.sh [app|monitoring|all]\n' >&2; exit 2 ;;
esac

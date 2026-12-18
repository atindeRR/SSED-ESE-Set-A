#!/usr/bin/env bash
# Deploys Prometheus, kube-state-metrics and Grafana into the "monitoring" namespace.
# ConfigMaps are generated from prometheus/ and grafana/ so the repo files stay the single source of truth.
set -euo pipefail
cd "$(dirname "$0")/.."
NS=monitoring
cm() { kubectl create configmap "$1" -n "$NS" "${@:2}" --dry-run=client -o yaml | kubectl apply -f -; }

kubectl apply -f k8s/monitoring/00-namespace.yaml
cm prometheus-config          --from-file=prometheus.yml=prometheus/prometheus.yml
cm grafana-datasources        --from-file=grafana/provisioning/datasources/
cm grafana-dashboard-provider --from-file=grafana/provisioning/dashboards/
cm grafana-alerting           --from-file=grafana/provisioning/alerting/
cm grafana-dashboards         --from-file=grafana/dashboards/
kubectl apply -f k8s/monitoring/
# Pick up config changes on re-runs
kubectl rollout restart deployment/prometheus deployment/grafana -n "$NS" >/dev/null
kubectl rollout status deployment/prometheus -n "$NS" --timeout=180s
kubectl rollout status deployment/kube-state-metrics -n "$NS" --timeout=180s
kubectl rollout status deployment/grafana -n "$NS" --timeout=180s

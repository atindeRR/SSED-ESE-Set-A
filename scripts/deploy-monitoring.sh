#!/usr/bin/env bash
# Deploy the monitoring stack (Prometheus, kube-state-metrics, metrics-server, Grafana)
# into the current kubectl context. Run from the repository root.
set -euo pipefail
cd "$(dirname "$0")/.."

kubectl apply -f monitoring/00-namespace.yaml

# ConfigMaps generated from the files in git (single source of truth)
cm() { kubectl -n monitoring create configmap "$@" --dry-run=client -o yaml | kubectl apply -f -; }
cm prometheus-config          --from-file=prometheus.yml=prometheus/prometheus.yml
cm grafana-datasources        --from-file=monitoring/grafana/provisioning/datasources/
cm grafana-dashboard-provider --from-file=monitoring/grafana/provisioning/dashboards/
cm grafana-alerting           --from-file=monitoring/grafana/provisioning/alerting/
cm grafana-dashboards         --from-file=monitoring/grafana/dashboards/

kubectl apply -f monitoring/

# metrics-server (for `kubectl top` and the backend HPA). Kind's kubelet uses a
# self-signed certificate, hence --kubelet-insecure-tls.
if ! kubectl -n kube-system get deploy metrics-server >/dev/null 2>&1; then
  kubectl apply -f https://github.com/kubernetes-sigs/metrics-server/releases/download/v0.7.2/components.yaml
  kubectl -n kube-system patch deploy metrics-server --type=json \
    -p='[{"op":"add","path":"/spec/template/spec/containers/0/args/-","value":"--kubelet-insecure-tls"}]'
fi

# pick up changed ConfigMaps
kubectl -n monitoring rollout restart deploy/prometheus deploy/grafana
kubectl -n monitoring rollout status deploy/prometheus --timeout=180s
kubectl -n monitoring rollout status deploy/kube-state-metrics --timeout=180s
kubectl -n monitoring rollout status deploy/grafana --timeout=180s
kubectl -n monitoring get pods,svc
echo "Prometheus: http://localhost:30090   Grafana: http://localhost:30300 (admin/admin)"

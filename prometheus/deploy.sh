#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
ns=bookstore-monitoring
[[ $(kubectl config current-context) == minikube ]]
[[ $(minikube ip) == 192.168.49.2 ]]
kubectl apply -f resources.yaml
# Only the public kubelet serving CA goes into the ConfigMap.
minikube ssh 'sudo cat /var/lib/kubelet/pki/kubelet.crt' |
  tr -d '\r' | awk '/BEGIN CERTIFICATE/{n++} n==2' | openssl x509 |
  kubectl -n "$ns" create configmap prometheus-config --from-file=prometheus.yml --from-file=kubelet-ca.crt=/dev/stdin --dry-run=client -o yaml |
  kubectl apply -f -
kubectl apply -f deployment.yaml
kubectl -n "$ns" rollout status deploy/prometheus --timeout=90s
kubectl -n "$ns" exec deploy/prometheus -- promtool check config /etc/prometheus/prometheus.yml

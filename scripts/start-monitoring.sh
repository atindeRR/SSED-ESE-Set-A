#!/usr/bin/env bash
set -eu
chart="$HOME/.cache/ssed-set-a/kube-prometheus-stack-96.7.0.tgz"
if [ ! -f "$chart" ]; then
  mkdir -p "$(dirname "$chart")"
  helm pull kube-prometheus-stack --version 96.7.0 --repo https://prometheus-community.github.io/helm-charts --destination "$(dirname "$chart")"
fi
kubectl create namespace monitoring --dry-run=client -o yaml | kubectl apply -f -
kubectl -n monitoring create secret generic bookstore-scrapes --from-file=jobs.yaml=prometheus/prometheus.yml --dry-run=client -o yaml | kubectl apply -f -
kubectl -n monitoring create configmap bookstore-dashboard --from-file=bookstore.json=monitoring/bookstore-dashboard.json --dry-run=client -o yaml | kubectl apply -f -
kubectl -n monitoring label configmap bookstore-dashboard grafana_dashboard=1 --overwrite
helm upgrade --install mon "$chart" -n monitoring -f monitoring/values.yaml -f monitoring/alert-values.yaml --wait --timeout 12m

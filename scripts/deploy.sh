#!/usr/bin/env bash
set -euo pipefail

: "${DOCKERHUB_USERNAME:?Set DOCKERHUB_USERNAME to your Docker Hub username}"
: "${POSTGRES_PASSWORD:?Set POSTGRES_PASSWORD before deploying}"
: "${GRAFANA_ADMIN_PASSWORD:?Set GRAFANA_ADMIN_PASSWORD before deploying}"
POSTGRES_USER="${POSTGRES_USER:-bookstore}"
IMAGE_TAG="${IMAGE_TAG:-v1}"

kubectl apply -f k8s/00-namespace.yaml

POSTGRES_USER_B64="$(printf '%s' "$POSTGRES_USER" | base64 | tr -d '\n')"
POSTGRES_PASSWORD_B64="$(printf '%s' "$POSTGRES_PASSWORD" | base64 | tr -d '\n')"
kubectl apply -f - <<EOF
apiVersion: v1
kind: Secret
metadata:
  name: bookstore-db
  namespace: bookstore
type: Opaque
data:
  POSTGRES_USER: ${POSTGRES_USER_B64}
  POSTGRES_PASSWORD: ${POSTGRES_PASSWORD_B64}
EOF

GRAFANA_PASSWORD_B64="$(printf '%s' "$GRAFANA_ADMIN_PASSWORD" | base64 | tr -d '\n')"
kubectl apply -f - <<EOF
apiVersion: v1
kind: Secret
metadata:
  name: grafana-admin
  namespace: monitoring
type: Opaque
data:
  password: ${GRAFANA_PASSWORD_B64}
EOF

kubectl apply -f k8s/01-configmap.yaml
kubectl apply -f k8s/03-database-pvc.yaml
kubectl apply -f k8s/04-database.yaml
kubectl apply -f k8s/05-backend.yaml
kubectl apply -f k8s/06-frontend.yaml

kubectl apply -f k8s/10-prometheus-rbac.yaml
kubectl apply -f k8s/11-kube-state-metrics.yaml

kubectl create configmap prometheus-config \
  --namespace monitoring \
  --from-file=prometheus.yml=prometheus/prometheus.yml \
  --dry-run=client -o yaml | kubectl apply -f -
kubectl apply -f k8s/12-prometheus.yaml

kubectl apply -f k8s/13-grafana-provisioning.yaml
kubectl create configmap grafana-dashboard \
  --namespace monitoring \
  --from-file=dashboard.json=monitoring/grafana-dashboard.json \
  --dry-run=client -o yaml | kubectl apply -f -
kubectl apply -f k8s/14-grafana.yaml

kubectl set image deployment/backend \
  "backend=${DOCKERHUB_USERNAME}/bookstore-backend:${IMAGE_TAG}" \
  --namespace bookstore
kubectl set image deployment/frontend \
  "frontend=${DOCKERHUB_USERNAME}/bookstore-frontend:${IMAGE_TAG}" \
  --namespace bookstore

kubectl rollout status deployment/postgres --namespace bookstore --timeout=180s
kubectl rollout status deployment/backend --namespace bookstore --timeout=180s
kubectl rollout status deployment/frontend --namespace bookstore --timeout=180s
kubectl rollout status deployment/kube-state-metrics --namespace monitoring --timeout=180s
kubectl rollout status deployment/prometheus --namespace monitoring --timeout=180s
kubectl rollout status deployment/grafana --namespace monitoring --timeout=180s

printf 'Deployment is ready. Use scripts/port-forward.sh for local access.\n'

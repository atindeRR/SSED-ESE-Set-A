#!/usr/bin/env bash
# Step 6: open browser-friendly URLs (Codespaces shows them in the PORTS tab).
#   8080 -> Bookstore frontend (Service port-forward)
#   8081 -> Bookstore through the Ingress controller
#   9090 -> Prometheus
#   3001 -> Grafana (admin / admin123)
pkill -f "kubectl port-forward" 2>/dev/null || true
sleep 1
nohup kubectl port-forward -n bookstore svc/frontend 8080:80 --address 0.0.0.0 >/tmp/pf-frontend.log 2>&1 &
nohup kubectl port-forward -n ingress-nginx svc/ingress-nginx-controller 8081:80 --address 0.0.0.0 >/tmp/pf-ingress.log 2>&1 &
if kubectl get ns monitoring >/dev/null 2>&1; then
  nohup kubectl port-forward -n monitoring svc/prometheus-operated 9090:9090 --address 0.0.0.0 >/tmp/pf-prometheus.log 2>&1 &
  GRAFANA_SVC=$(kubectl get svc -n monitoring -o name | grep -m1 grafana)
  nohup kubectl port-forward -n monitoring "${GRAFANA_SVC}" 3001:80 --address 0.0.0.0 >/tmp/pf-grafana.log 2>&1 &
fi
sleep 3
echo "Port-forwards running. Open the PORTS tab:"
echo "  8080 Bookstore | 8081 Bookstore via Ingress | 9090 Prometheus | 3001 Grafana (admin/admin123)"
echo "Logs: /tmp/pf-*.log   Stop all: pkill -f 'kubectl port-forward'"

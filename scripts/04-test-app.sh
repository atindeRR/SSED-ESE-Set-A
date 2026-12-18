#!/usr/bin/env bash
# Step 4: prove the app works through Ingress and NodePort (book list + demo order + metrics).
set -uo pipefail
IP=$(minikube ip)

echo "== Ingress URL:  http://${IP}/"
echo "== NodePort URL: http://${IP}:30080/"
echo
echo "## GET /api/books (via Ingress -> frontend Nginx -> backend Service)"
curl -s "http://${IP}/api/books"; echo; echo
echo "## POST /api/orders (demo order)"
curl -s -i -X POST "http://${IP}/api/orders" -H 'Content-Type: application/json' -d '{"bookIds":[1]}'; echo; echo
echo "## Frontend over NodePort (expect 200)"
curl -s -o /dev/null -w "HTTP %{http_code}\n" "http://${IP}:30080/"
echo
echo "## Backend /health and /metrics (inside the backend Pod)"
kubectl -n bookstore exec deploy/backend -- wget -qO- http://127.0.0.1:3000/health; echo
kubectl -n bookstore exec deploy/backend -- wget -qO- http://127.0.0.1:3000/metrics | grep -E "^http_requests_total|^process_cpu_seconds_total|^process_resident_memory_bytes" | head -20
echo
echo "## Backend -> database uses Service DNS"
kubectl -n bookstore exec deploy/backend -- sh -c 'echo "DB_HOST=$DB_HOST"; nslookup "$DB_HOST" 2>/dev/null | tail -3'

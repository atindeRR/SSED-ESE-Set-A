#!/usr/bin/env bash
set -euo pipefail
date -u
kubectl config current-context
minikube image ls | grep 'localhost:5000/bookstore-'
echo '--- 1 ---'
kubectl get ns bookstore
echo '--- 2 ---'
kubectl -n bookstore get pods
echo '--- 3 ---'
kubectl -n bookstore get deploy
echo '--- 4 ---'
kubectl -n bookstore get svc
echo '--- 5 ---'
kubectl -n bookstore get cm/bookstore-config secret/postgres-credentials
echo '--- 6 ---'
kubectl -n bookstore get pvc
echo '--- 7 ---'
kubectl -n bookstore get deploy frontend backend -o 'custom-columns=APP:.metadata.name,CPU-REQ:.spec.template.spec.containers[0].resources.requests.cpu,CPU-MAX:.spec.template.spec.containers[0].resources.limits.cpu,MEM-REQ:.spec.template.spec.containers[0].resources.requests.memory,MEM-MAX:.spec.template.spec.containers[0].resources.limits.memory'
echo '--- 8 ---'
kubectl -n bookstore describe deploy backend | grep -E 'Liveness:|Readiness:'
echo '--- 9 ---'
curl -fsS http://127.0.0.1:18081/ | grep -E 'title|script'
echo '--- 10 ---'
curl -fsS http://127.0.0.1:18081/api/books | python3 -m json.tool
echo '--- 11 ---'
curl -fsS -w '\nHTTP %{http_code}\n' -H 'Content-Type: application/json' -d '{"bookIds":[1]}' http://127.0.0.1:18081/api/orders
kubectl -n bookstore exec deploy/frontend -- wget -qO- http://backend:3000/health
echo

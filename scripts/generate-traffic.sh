#!/usr/bin/env bash
# Sends a realistic request mix to the bookstore through the Ingress.
# usage: scripts/generate-traffic.sh [seconds] [base-url]
DURATION=${1:-300}; BASE=${2:-http://bookstore.localhost:8088}
end=$((SECONDS + DURATION)); n=0
while [ $SECONDS -lt $end ]; do
  curl -s -o /dev/null "$BASE/api/books"
  curl -s -o /dev/null "$BASE/api/books/$((RANDOM % 4 + 1))"
  curl -s -o /dev/null -X POST "$BASE/api/orders" -H 'Content-Type: application/json' -d '{"bookIds":[1]}'
  curl -s -o /dev/null "$BASE/health"
  (( n % 5 == 0 )) && curl -s -o /dev/null "$BASE/api/books/999"                     # 404
  (( n % 9 == 0 )) && curl -s -o /dev/null -X POST "$BASE/api/books" -H 'Content-Type: application/json' -d '{}'  # 400
  n=$((n + 1)); sleep 0.5
done
echo "sent $n request batches"

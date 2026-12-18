#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${1:-http://127.0.0.1:8080}"
echo "Sending 2xx/4xx/5xx traffic to $BASE_URL..."

for i in $(seq 1 30); do
  curl -s "$BASE_URL/api/books" >/dev/null
  curl -s -X POST -H "Content-Type: application/json" -d '{"bookIds":[1]}' "$BASE_URL/api/orders" >/dev/null
done

for i in $(seq 1 3); do
  curl -s -X POST -H "Content-Type: application/json" -d '{}' "$BASE_URL/api/books" >/dev/null
done

for i in $(seq 1 15); do
  curl -s -X POST -H "Content-Type: application/json" -d '{"title":"ErrTest","author":"Test","price":"bad"}' "$BASE_URL/api/books" >/dev/null
done

echo "Done: 60x 2xx, 3x 400, 15x 500 requests sent."

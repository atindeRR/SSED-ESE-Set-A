#!/usr/bin/env bash

URL="http://localhost:8080"

for ((i=1; i<=210; i++)); do
  code=$(curl -s -o /dev/null -w '%{http_code}' \
    -X POST "$URL/api/books" \
    -H "Content-Type: application/json" \
    -d '{"title":"Alert Test","author":"Test","price":"invalid"}')

  echo "Request $i: HTTP $code"
  sleep 1
done

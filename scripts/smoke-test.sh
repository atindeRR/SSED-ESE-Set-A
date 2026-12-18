#!/usr/bin/env bash
set -euo pipefail

base="${1:-http://127.0.0.1:18080}"
index="$(curl -fsS "$base/")"
grep -q 'Campus Bookstore' <<< "$index"
echo 'Frontend HTML contains Campus Bookstore'
books="$(curl -fsS "$base/api/books")"
jq -e 'length >= 2' <<< "$books"
id="$(jq -r '.[0].id' <<< "$books")"
curl --fail-with-body -sS -H 'Content-Type: application/json' -d "{\"bookIds\":[$id]}" "$base/api/orders" |
  jq -e '.message == "Demo order accepted" and (.orderId | startswith("ORD-"))'
echo 'Catalogue and demo order passed'

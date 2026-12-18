#!/usr/bin/env bash
set -euo pipefail

base="${1:-http://127.0.0.1:18080}"
index="$(curl -fsS "$base/")"
grep -Fq '<div id="root">' <<< "$index"
asset="$(grep -oE '/assets/[^"[:space:]]+\.js' <<< "$index" | head -n 1)"
bundle="$(curl -fsS "$base$asset")"
grep -Fq 'Campus Bookstore' <<< "$bundle"
echo 'Frontend HTML and Campus Bookstore JavaScript bundle are reachable'
books="$(curl -fsS "$base/api/books")"
jq -e 'length >= 2' <<< "$books"
id="$(jq -r '.[0].id' <<< "$books")"
curl --fail-with-body -sS -H 'Content-Type: application/json' -d "{\"bookIds\":[$id]}" "$base/api/orders" |
  jq -e '.message == "Demo order accepted" and (.orderId | startswith("ORD-"))'
echo 'Catalogue and demo order passed'

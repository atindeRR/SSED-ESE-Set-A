#!/usr/bin/env bash
set -euo pipefail
app=${APP_URL:-http://127.0.0.1:8080}
count=${1:-180}
interval=${2:-1}

for ((request=1; request<=count; request++)); do
  curl -fsS --max-time 5 "$app/api/books" >/dev/null
  if ((request % 10 == 0)); then
    status=$(curl -sS --max-time 5 -o /dev/null -w '%{http_code}' \
      -H 'Content-Type: application/json' -d '{}' "$app/api/books")
    [[ $status == 400 ]]
  fi
  sleep "$interval"
done
printf 'Sent %d catalogue requests and %d validation requests.\n' "$count" "$((count / 10))"

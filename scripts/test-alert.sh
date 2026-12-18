#!/usr/bin/env bash
# Run against the lab database with the bookstore frontend port-forward active.
set -euo pipefail
url=${BOOKSTORE_URL:-http://127.0.0.1:18080}
db() {
  kubectl -n bookstore exec -i deployment/postgres -- sh -c 'exec psql -X -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
}
# Only the reserved demonstration title fails. Normal catalogue operations continue.
db <<'SQL'
BEGIN;
CREATE FUNCTION bookstore_alert_test() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Controlled bookstore monitoring test';
END $$;
CREATE TRIGGER bookstore_alert_test BEFORE INSERT ON books
FOR EACH ROW WHEN (NEW.title = '__bookstore_alert_test__') EXECUTE FUNCTION bookstore_alert_test();
COMMIT;
SQL
cleanup() {
  db <<'SQL'
BEGIN;
DROP TRIGGER IF EXISTS bookstore_alert_test ON books;
DROP FUNCTION IF EXISTS bookstore_alert_test();
COMMIT;
SQL
}
trap cleanup EXIT
trap 'exit 130' INT TERM
for ((i=0; i<210; i++)); do
  code=$(curl -sS --max-time 4 -o /dev/null -w '%{http_code}' -H 'Content-Type: application/json' \
    -d '{"title":"__bookstore_alert_test__","author":"Monitoring test"}' "$url/api/books")
  [[ "$code" == 500 ]] || { echo "Unexpected status $code"; exit 1; }
  if ((i % 30 == 0)); then echo "$(date -u +%FT%TZ) controlled HTTP $code, request $((i+1))"; fi
  sleep 1
done

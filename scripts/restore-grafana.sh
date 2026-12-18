#!/usr/bin/env bash
set -euo pipefail

URL="http://localhost:3001"

read -rsp "Grafana admin password: " PASSWORD
echo

python3 - <<'PY'
import json
from pathlib import Path
d = json.loads(Path("monitoring/grafana/dashboard.json").read_text())
Path("/tmp/bookstore-dashboard-import.json").write_text(
    json.dumps({"dashboard": d, "overwrite": True, "folderId": 0})
)
PY

curl -fsS -u "admin:$PASSWORD" \
-H "Content-Type: application/json" \
-X POST "$URL/api/dashboards/db" \
--data-binary @/tmp/bookstore-dashboard-import.json

echo

if ! curl -fsS -u "admin:$PASSWORD" \
"$URL/api/folders/bookstore-alerts" >/dev/null 2>&1; then
  curl -fsS -u "admin:$PASSWORD" \
  -H "Content-Type: application/json" \
  -X POST "$URL/api/folders" \
  -d '{"uid":"bookstore-alerts","title":"Bookstore Alerts"}'
fi

curl -fsS -u "admin:$PASSWORD" \
-H "Content-Type: application/json" \
-H "X-Disable-Provenance: true" \
-X PUT \
"$URL/api/v1/provisioning/folder/bookstore-alerts/rule-groups/Bookstore%20Alerts" \
--data-binary @monitoring/grafana/alert-group.json

echo
echo "Grafana restoration completed."

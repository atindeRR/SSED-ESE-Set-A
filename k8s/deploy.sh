#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
kubectl apply -f 00-namespace.yaml -f 01-configmap.yaml
if [[ -z $(kubectl -n bookstore get secret postgres-credentials --ignore-not-found -o name) ]]; then
  python3 - <<'PY' | kubectl create -f -
import base64, secrets, string
from pathlib import Path
def encode(value):
    return base64.b64encode(value.encode()).decode()
print(string.Template(Path('02-secret.yaml').read_text()).substitute(
    PG_USER_B64=encode('books_' + secrets.token_hex(5)),
    PG_PASSWORD_B64=encode(secrets.token_hex(24))))
PY
fi
kubectl apply -f 03-database-pvc.yaml -f 04-database.yaml
kubectl -n bookstore rollout status deploy/postgres --timeout=150s
kubectl apply -f 05-backend.yaml
kubectl -n bookstore rollout status deploy/backend --timeout=150s
kubectl apply -f 06-frontend.yaml
kubectl -n bookstore rollout status deploy/frontend --timeout=150s

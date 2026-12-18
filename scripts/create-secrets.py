#!/usr/bin/env python3
"""Create local credentials once. Never prints secrets; never overwrites them."""
import os
from pathlib import Path
import secrets
import json
root = Path(__file__).resolve().parents[1]
target = root / '.local' / 'secrets.yaml'
target.parent.mkdir(exist_ok=True)
if target.exists():
    print('Keeping existing .local/secrets.yaml')
else:
    docs = [
        {'apiVersion': 'v1', 'kind': 'Secret', 'metadata': {'name': 'bookstore-db', 'namespace': 'bookstore'}, 'type': 'Opaque', 'stringData': {'username': 'bookstore', 'password': secrets.token_hex(24)}},
        {'apiVersion': 'v1', 'kind': 'Secret', 'metadata': {'name': 'grafana-admin', 'namespace': 'bookstore'}, 'type': 'Opaque', 'stringData': {'admin-password': secrets.token_hex(24)}}]
    # JSON documents are also valid YAML documents.
    fd = os.open(target, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, 'w') as f:
        f.write('---\n' + '\n---\n'.join(json.dumps(d, indent=2) for d in docs) + '\n')
    print('Created .local/secrets.yaml (0600); apply it after the namespace')

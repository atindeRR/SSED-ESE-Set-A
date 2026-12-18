#!/usr/bin/env python3
"""Record real Q1 checks through the frontend reverse proxy, not the API directly."""
import json
import subprocess
import time
from pathlib import Path
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
BASE = 'http://127.0.0.1:8080'
K = ['kubectl', '--kubeconfig', str(ROOT / '.local/kubeconfig'), '-n', 'bookstore']


def api(path, data=None):
    req = Request(BASE + path, data=None if data is None else json.dumps(data).encode(),
                  headers={'Content-Type': 'application/json'})
    with urlopen(req, timeout=30) as r:
        return {'status': r.status, 'body': json.load(r)}


def kubectl(*args):
    return subprocess.check_output(K + list(args), text=True)


def main():
    report = {'timestamp_utc': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())}
    report['catalogue'] = api('/api/books')
    assert report['catalogue']['status'] == 200 and len(report['catalogue']['body']) >= 2
    book_id = report['catalogue']['body'][0]['id']
    report['order'] = api('/api/orders', {'bookIds': [book_id]})
    assert report['order']['status'] == 201
    assert report['order']['body']['bookIds'] == [book_id]
    # Test PVC persistence with a unique catalogue row across a PostgreSQL Pod replacement.
    title = 'PVC verification ' + str(int(time.time()))
    report['created_book'] = api('/api/books', {'title': title, 'author': 'Deployment verification', 'price': 1})
    assert report['created_book']['status'] == 201
    before = json.loads(kubectl('get', 'pods', '-l', 'app=postgres', '-o', 'json'))['items'][0]
    report['postgres_uid_before'] = before['metadata']['uid']
    kubectl('delete', 'pod', before['metadata']['name'], '--wait=true', '--timeout=90s')
    deadline = time.monotonic() + 180
    while time.monotonic() < deadline:
        pods = json.loads(kubectl('get', 'pods', '-l', 'app=postgres', '-o', 'json'))['items']
        ready = [p for p in pods if p['metadata']['uid'] != report['postgres_uid_before'] and
                 any(c['type'] == 'Ready' and c['status'] == 'True' for c in p.get('status', {}).get('conditions', []))]
        if ready:
            report['postgres_uid_after'] = ready[0]['metadata']['uid']
            break
        time.sleep(3)
    else:
        raise RuntimeError('Replacement PostgreSQL pod did not become ready')
    kubectl('rollout', 'status', 'deployment/backend', '--timeout=180s')
    report['catalogue_after_restart'] = api('/api/books')
    assert any(b['title'] == title for b in report['catalogue_after_restart']['body'])
    report['persistence_verified'] = True
    report['resources'] = kubectl('get', 'pods,svc,pvc', '-o', 'wide')
    target = ROOT / 'evidence/q1-verification.json'
    target.parent.mkdir(exist_ok=True)
    target.write_text(json.dumps(report, indent=2) + '\n')
    print(json.dumps(report, indent=2))


if __name__ == '__main__':
    main()

#!/usr/bin/env python3
"""Record final resources, container identity, metrics and disabled test endpoint."""
import json
import subprocess
import time
from pathlib import Path
from urllib.request import urlopen
from urllib.error import HTTPError

ROOT = Path(__file__).resolve().parents[1]
K = ['kubectl', '--kubeconfig', str(ROOT / '.local/kubeconfig'), '-n', 'bookstore']


def main():
    metrics = urlopen('http://127.0.0.1:3001/metrics', timeout=20).read().decode()
    assert 'http_requests_total' in metrics and 'process_cpu_seconds_total' in metrics
    (ROOT / 'evidence/backend-metrics.txt').write_text(metrics)
    pods = json.loads(subprocess.check_output(K + ['get', 'pods', '-o', 'json']))
    ready = [p for p in pods['items'] if any(c['type'] == 'Ready' and c['status'] == 'True' for c in p.get('status', {}).get('conditions', []))]
    assert len(ready) == 6, f'Expected six ready Pods, got {len(ready)}'
    pvcs = json.loads(subprocess.check_output(K + ['get', 'pvc', '-o', 'json']))
    assert len(pvcs['items']) == 3 and all(p['status']['phase'] == 'Bound' for p in pvcs['items'])
    uid = subprocess.check_output(K + ['exec', 'deployment/backend', '--', 'id'], text=True).strip()
    assert 'uid=1000' in uid and 'gid=1000' in uid
    try:
        urlopen('http://127.0.0.1:8080/api/test-error', timeout=10)
    except HTTPError as exc:
        assert exc.code == 404
    else:
        raise AssertionError('Controlled error endpoint still enabled')
    output = subprocess.check_output(K + ['get', 'pods,svc,pvc', '-o', 'wide'], text=True)
    report = {'timestamp_utc': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'ready_pods': len(ready), 'bound_pvcs': len(pvcs['items']), 'backend_identity': uid, 'controlled_endpoint_status': 404, 'resources': output}
    (ROOT / 'evidence/final-state.json').write_text(json.dumps(report, indent=2) + '\n')
    print(json.dumps(report, indent=2))


if __name__ == '__main__':
    main()

"""Run against the forwarded local lab only. PostgreSQL rejects every test price."""
import base64
import json
import subprocess
import time
from datetime import datetime, timezone
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.error import HTTPError

password = base64.b64decode(subprocess.check_output([
    'kubectl', '--context', 'minikube', '-n', 'bookstore', 'get', 'secret',
    'grafana-admin', '-o', 'jsonpath={.data.password}']))
auth = 'Basic ' + base64.b64encode(b'admin:' + password).decode()

def grafana(path):
    req = Request('http://127.0.0.1:13000/api/' + path, headers={'Authorization': auth})
    with urlopen(req, timeout=8) as r:
        return json.load(r)

def state():
    rules = grafana('prometheus/grafana/api/v1/rules')['data']['groups']
    rule = next(r for g in rules for r in g['rules'] if r['name'].startswith('Bookstore API'))
    print(datetime.now(timezone.utc).isoformat(), rule['state'], rule['health'], flush=True)
    assert rule['health'] == 'ok', rule.get('lastError')
    Path('evidence/alert-' + rule['state'] + '.json').write_text(json.dumps(rule, indent=2))
    return rule['state']

def demo():
    dashboard = grafana('dashboards/uid/bookstore')['dashboard']
    assert len(dashboard['panels']) == 4
    dashboard.pop('id', None)
    Path('grafana/export.json').write_text(json.dumps(dashboard, indent=2) + '\n')
    rule = grafana('v1/provisioning/alert-rules/bookstore-errors')
    print(rule['title'], rule['for'], rule['data'][1]['model']['conditions'][0]['evaluator'])
    assert state() == 'inactive'
    url = 'http://127.0.0.1:18080/api/books'
    before = urlopen(url).read()
    for i in range(120):
        req = Request(url, data=b'{"title":"Alert demo","author":"Lab","price":"invalid"}',
                      headers={'Content-Type': 'application/json'})
        try:
            urlopen(req, timeout=5)
            raise RuntimeError('Expected a rejected numeric price')
        except HTTPError as exc:
            assert exc.code == 500
        time.sleep(2)
        if i % 5 == 4:
            print(i+1, 'HTTP 500 responses', flush=True)
            if state() == 'firing':
                break
    else:
        raise RuntimeError('Alert did not fire')
    assert urlopen(url).read() == before
    print('Catalogue unchanged. Test traffic stopped.', flush=True)
    for _ in range(12):
        time.sleep(10)
        if state() == 'inactive':
            return
    raise RuntimeError('Alert did not recover')

if __name__ == '__main__':
    demo()

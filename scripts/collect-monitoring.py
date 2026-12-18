#!/usr/bin/env python3
"""Collect real Prometheus query/target data and Grafana provisioning evidence."""
import base64
import json
import subprocess
import time
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
PROM = 'http://127.0.0.1:9090'
GRAF = 'http://127.0.0.1:3002'
QUERIES = {
    'q1_http_request_rate': 'sum(rate(http_requests_total[5m]))',
    'q2_status_code_counts': 'sum by (status_code) (http_requests_total)',
    'q3_namespace_container_cpu': 'sum(rate(container_cpu_usage_seconds_total{namespace="bookstore", container!="", container!="POD"}[5m]))',
    'backend_cpu': 'sum(rate(container_cpu_usage_seconds_total{namespace="bookstore",container="backend"}[5m]))',
    'backend_ready': 'sum(kube_pod_status_ready{namespace="bookstore",pod=~"backend-.*",condition="true"})',
}


def grafana_auth():
    raw = subprocess.check_output(['kubectl', '--kubeconfig', str(ROOT / '.local/kubeconfig'),
                                  '-n', 'bookstore', 'get', 'secret', 'grafana-admin', '-o', 'json'])
    password = base64.b64decode(json.loads(raw)['data']['admin-password']).decode()
    return 'Basic ' + base64.b64encode(('admin:' + password).encode()).decode()


def get(url, auth=None):
    req = Request(url, headers={} if auth is None else {'Authorization': auth})
    with urlopen(req, timeout=30) as response:
        return json.load(response)


def main():
    out = ROOT / 'evidence'
    out.mkdir(exist_ok=True)
    evidence = {'timestamp_utc': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()),
                'targets': get(PROM + '/api/v1/targets'), 'queries': {}}
    for name, query in QUERIES.items():
        result = get(PROM + '/api/v1/query?' + urlencode({'query': query}))
        assert result['status'] == 'success', result
        assert result['data']['result'], f'No live data for {name}: {query}'
        evidence['queries'][name] = {'promql': query, 'output': result}
    backend_targets = [t for t in evidence['targets']['data']['activeTargets']
                       if t['labels'].get('job') == 'bookstore-backend']
    assert backend_targets and all(t['health'] == 'up' for t in backend_targets), backend_targets
    auth = grafana_auth()
    evidence['grafana_health'] = get(GRAF + '/api/health')
    evidence['grafana_datasources'] = get(GRAF + '/api/datasources', auth)
    evidence['grafana_alert_rules'] = get(GRAF + '/api/v1/provisioning/alert-rules', auth)
    evidence['grafana_evaluation'] = get(GRAF + '/api/prometheus/grafana/api/v1/rules', auth)
    dashboards = get(GRAF + '/api/search?type=dash-db', auth)
    dashboard = next(d for d in dashboards if d['title'] == 'Online Bookstore Monitoring')
    export = get(GRAF + '/api/dashboards/uid/' + dashboard['uid'], auth)
    (out / 'grafana-dashboard-export.json').write_text(json.dumps(export['dashboard'], indent=2) + '\n')
    (out / 'q2-verification.json').write_text(json.dumps(evidence, indent=2) + '\n')
    print('Verified live backend target UP, all five PromQL queries nonempty, Grafana datasource/dashboard/alert APIs; exported evidence.')
    for name, result in evidence['queries'].items():
        print(name + ': ' + json.dumps(result['output']['data']['result']))


if __name__ == '__main__':
    main()

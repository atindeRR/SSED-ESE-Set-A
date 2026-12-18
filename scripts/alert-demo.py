#!/usr/bin/env python3
"""Bounded real-HTTP alert exercise. Captures normal/pending/firing/recovery states."""
import base64
import json
import subprocess
import time
from pathlib import Path
from typing import Any
from urllib.request import Request, urlopen
from urllib.error import HTTPError

ROOT = Path(__file__).resolve().parents[1]
K = ['kubectl', '--kubeconfig', str(ROOT / '.local/kubeconfig'), '-n', 'bookstore']
OUT = ROOT / 'evidence/alert-test.json'


def command(*args):
    return subprocess.check_output(K + list(args), text=True)


def main():
    evidence: dict[str, Any] = {'started_utc': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'samples': [], 'traffic': {}, 'complete': False, 'verification_passed': False}
    OUT.write_text(json.dumps(evidence, indent=2) + '\n')
    secret = json.loads(command('get', 'secret', 'grafana-admin', '-o', 'json'))
    password = base64.b64decode(secret['data']['admin-password']).decode()
    auth = 'Basic ' + base64.b64encode(('admin:' + password).encode()).decode()

    def observe(phase):
        req = Request('http://127.0.0.1:3002/api/prometheus/grafana/api/v1/rules', headers={'Authorization': auth})
        with urlopen(req, timeout=30) as response:
            state = json.load(response)
        sample = {'at_utc': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'phase': phase, 'evaluation': state}
        evidence['samples'].append(sample)
        OUT.write_text(json.dumps(evidence, indent=2) + '\n')
        states = [r.get('state') for g in state.get('data', {}).get('groups', []) for r in g.get('rules', [])]
        print(phase + ' ' + str(states), flush=True)

    def load(phase, seconds, errors):
        deadline = time.monotonic() + seconds
        next_sample = 0
        counts = {}
        while time.monotonic() < deadline:
            path = '/api/test-error' if errors else '/api/books'
            req = Request('http://127.0.0.1:8080' + path)
            try:
                with urlopen(req, timeout=10) as response:
                    code = response.status
                    response.read()
            except HTTPError as e:
                code = e.code
                e.read()
            counts[str(code)] = counts.get(str(code), 0) + 1
            if time.monotonic() >= next_sample:
                observe(phase)
                next_sample = time.monotonic() + 15
            time.sleep(0.5)
        evidence['traffic'][phase] = counts
        OUT.write_text(json.dumps(evidence, indent=2) + '\n')

    # Requires an already deployed ConfigMap and backend; changes only this lab.
    try:
        load('normal', 90, False)
        command('patch', 'configmap', 'bookstore-config', '--type=merge', '-p', json.dumps({'data': {'ENABLE_TEST_ERRORS': 'true'}}))
        command('rollout', 'restart', 'deployment/backend')
        command('rollout', 'status', 'deployment/backend', '--timeout=180s')
        load('controlled_500', 240, True)
    finally:
        command('patch', 'configmap', 'bookstore-config', '--type=merge', '-p', json.dumps({'data': {'ENABLE_TEST_ERRORS': 'false'}}))
        command('rollout', 'restart', 'deployment/backend')
        command('rollout', 'status', 'deployment/backend', '--timeout=180s')
    load('recovery', 420, False)
    observe('final')
    states = {r.get('state') for s in evidence['samples'] for g in s['evaluation'].get('data', {}).get('groups', []) for r in g.get('rules', [])}
    evidence['observed_states'] = sorted(s for s in states if s)
    OUT.write_text(json.dumps(evidence, indent=2) + '\n')
    assert 'pending' in states and 'firing' in states, f'Missing actual alert transition: {states}'
    final = [r.get('state') for g in evidence['samples'][-1]['evaluation'].get('data', {}).get('groups', []) for r in g.get('rules', [])]
    assert final and all(s == 'inactive' for s in final), f'Alert did not recover: {final}'
    evidence['complete'] = True
    evidence['verification_passed'] = True
    OUT.write_text(json.dumps(evidence, indent=2) + '\n')
    print('Verified normal -> pending -> firing -> recovered with real HTTP 500 traffic; controlled endpoint disabled.', flush=True)


if __name__ == '__main__':
    main()

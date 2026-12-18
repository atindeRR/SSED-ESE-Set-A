#!/usr/bin/env python3
"""Run reproducible local tests and record outputs without collecting secrets."""
import json
import subprocess
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
K = ['kubectl', '--kubeconfig', str(ROOT / '.local/kubeconfig')]
CHECKS = [
    ['python3', str(ROOT / 'scripts/test-alert-evidence.py')],
    ['npm', 'test', '--prefix', 'backend'],
    ['npm', 'test', '--prefix', 'frontend'],
    ['npm', 'run', 'build', '--prefix', 'frontend'],
    K + ['apply', '--dry-run=server', '-k', 'k8s'],
    K + ['apply', '--dry-run=server', '-k', 'monitoring'],
    ['docker', 'run', '--rm', '--network', 'none', '--entrypoint', 'promtool',
     '-v', str(ROOT / 'monitoring') + ':/tests:ro', 'prom/prometheus:v3.8.0',
     'test', 'rules', '/tests/alert-expression-tests.yaml'],
]


def main():
    results = {'timestamp_utc': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'checks': []}
    for cmd in CHECKS:
        p = subprocess.run(cmd, cwd=ROOT, text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=240)
        # Store portable commands rather than local home-directory paths.
        command = ' '.join(cmd).replace(str(ROOT), '$REPO')
        results['checks'].append({'command': command, 'exit_code': p.returncode, 'output': p.stdout})
        print(command + ': exit ' + str(p.returncode), flush=True)
        (ROOT / 'evidence/checks.json').write_text(json.dumps(results, indent=2) + '\n')
        if p.returncode:
            raise RuntimeError(p.stdout)
    print('All recorded test/build/server-validation checks passed.')


if __name__ == '__main__':
    main()

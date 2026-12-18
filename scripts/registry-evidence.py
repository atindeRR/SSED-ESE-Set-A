#!/usr/bin/env python3
"""Read back registry versions and manifests after pushing; never records tokens."""
import json
import subprocess
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def run(cmd):
    return subprocess.check_output(cmd, text=True, cwd=ROOT)


def main():
    report = {'timestamp_utc': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'images': []}
    for component in ('backend', 'frontend'):
        package = 'ssed-bookstore-' + component
        image = 'ghcr.io/deepakchwdhry/' + package + ':ese-v1'
        details = json.loads(run(['gh', 'api', 'user/packages/container/' + package]))
        versions = json.loads(run(['gh', 'api', 'user/packages/container/' + package + '/versions']))
        version = next(v for v in versions if 'ese-v1' in v['metadata']['container']['tags'])
        manifest = json.loads(run(['docker', '--config', str(ROOT / '.local/docker'), 'manifest', 'inspect', image]))
        report['images'].append({'image': image, 'package_url': details['html_url'], 'visibility': details['visibility'],
                                 'registry_digest': version['name'], 'manifest': manifest})
    (ROOT / 'evidence/registry-verification.json').write_text(json.dumps(report, indent=2) + '\n')
    print(json.dumps([{k: v for k, v in image.items() if k != 'manifest'} for image in report['images']], indent=2))


if __name__ == '__main__':
    main()

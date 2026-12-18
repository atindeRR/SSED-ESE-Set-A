import json
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import urlopen

def api(path):
    with urlopen('http://127.0.0.1:19090/api/v1/' + path, timeout=10) as r:
        return json.load(r)['data']

targets = api('targets')['activeTargets']
for t in targets:
    print(t['scrapeUrl'], t['health'], t['lastError'] or 'healthy')
assert {'backend', 'cadvisor'} <= {t['labels']['job'] for t in targets if t['health']=='up'}
for expr in Path('prometheus/queries.txt').read_text().splitlines():
    rows = api('query?' + urlencode({'query': expr}))['result']
    print(expr, rows)
    assert rows and all(float(r['value'][1]) >= 0 for r in rows)

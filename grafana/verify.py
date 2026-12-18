"""Use the running Grafana instance and its Prometheus proxy."""
import datetime
import json
import sys
import time
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen

base = 'http://127.0.0.1:13000'
api = base + '/api/'
app = 'http://127.0.0.1:18081/api/'

def get(url):
    with urlopen(url, timeout=10) as response:
        return json.load(response)

print(datetime.datetime.now(datetime.timezone.utc).isoformat())
print('Grafana', get(api + 'health'))
health = get(api + 'datasources/uid/bookstore-prom/health')
print(health['status'], health['message'])
assert health['status'] == 'OK'
print(get(api + 'datasources/uid/bookstore-prom')['url'])
info = get(api + 'dashboards/uid/bookstore')
dashboard = info['dashboard']
print(dashboard['title'], base + info['meta']['url'])
assert dashboard['title'] == 'Online Bookstore Monitoring' and len(dashboard['panels']) == 4
if '--export' in sys.argv:
    dashboard.pop('id', None)
    Path(__file__).with_name('dashboard.json').write_text(json.dumps(dashboard, indent=2) + '\n')
if '--traffic' in sys.argv:
    for _ in range(5):
        books = get(app + 'books')
        print('GET /api/books', len(books), 'books')
        time.sleep(1)
    req = Request(app + 'orders', json.dumps({'bookIds':[books[0]['id']]}).encode(),
                  {'Content-Type':'application/json'})
    with urlopen(req) as response:
        print('POST /api/orders', response.status, json.load(response))
    time.sleep(13)
for panel in dashboard['panels']:
    q = panel['targets'][0]['expr']
    print(panel['title'], '|', panel['type'], '|', panel['fieldConfig']['defaults']['unit'])
    print(q)
    proxy = api + 'datasources/proxy/uid/' + panel['datasource']['uid']
    rows = get(proxy + '/api/v1/query?' + urlencode({'query':q}))['data']['result']
    assert rows, q
    for row in rows:
        print(row['metric'], row['value'][1])
print('UP measures Service scrape success, not individual Pod readiness.')

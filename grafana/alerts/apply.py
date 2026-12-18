"""Apply only the dedicated Bookstore alert group to local Grafana."""
import base64
import json
import subprocess
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.error import HTTPError

group = json.loads(Path(__file__).with_name('group.json').read_text())
pw = subprocess.check_output(['kubectl', '-n', 'bookstore-monitoring', 'get',
    'secret', 'grafana-admin', '-o', 'jsonpath={.data.password}'])
auth = base64.b64encode(b'admin:' + base64.b64decode(pw)).decode()

def api(path, method='GET', body=None):
    req = Request('http://127.0.0.1:13000/api/' + path,
                  json.dumps(body).encode() if body else None, method=method,
                  headers={'Authorization': 'Basic ' + auth, 'Content-Type': 'application/json'})
    with urlopen(req, timeout=15) as response:
        return json.load(response)

folder = group['folderUid']
try:
    api('folders/' + folder)
except HTTPError as error:
    if error.code != 404:
        raise
    api('folders', 'POST', {'uid':folder, 'title':'Bookstore Alerts'})
path = 'v1/provisioning/folder/' + folder + '/rule-groups/' + group['name']
try:
    existing = api(path)
    if any(r['uid'] != 'bookstore-high-5xx' for r in existing['rules']):
        raise RuntimeError('Unrelated rules found in group')
except HTTPError as error:
    if error.code != 404:
        raise
try:
    api(path, 'PUT', group)
except HTTPError as error:
    print(error.code, error.read().decode()[:400])
    raise
saved = api(path)
print(saved['interval'], saved['rules'][0]['title'], saved['rules'][0]['for'])

import json
from pathlib import Path
from urllib.request import urlopen
from urllib.parse import urlencode
from datetime import datetime, timezone

root = Path(__file__).resolve().parents[2]
config = json.loads(Path(__file__).with_name('group.json').read_text())
rule = config['rules'][0]

def get(url):
    with urlopen(url, timeout=8) as response:
        return json.load(response)

def log(text):
    line = datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M:%S UTC ') + text
    print(line, flush=True)
    with (root / 'Q2-Part-C-verification.txt').open('a') as file:
        print(line, file=file)

def status():
    groups = get('http://127.0.0.1:13000/api/prometheus/grafana/api/v1/rules')['data']['groups']
    group = next(g for g in groups if g['folderUid']==config['folderUid'] and g['name']==config['name'])
    r = next(r for r in group['rules'] if r['uid']==rule['uid'])
    values = []
    for q in rule['data'][:2]:
        rows = get('http://127.0.0.1:19090/api/v1/query?' + urlencode({'query':q['model']['expr']}))['data']['result']
        values.append(float(rows[0]['value'][1]))
    state = {'inactive':'Normal','pending':'Pending','firing':'Firing'}.get(r['state'],r['state'])
    log(f"{state} | health={r['health']} | evaluated={r['lastEvaluation']} | live 5xx={values[0]:.3f}% traffic={values[1]:.3f} req/s")
    return state

if __name__ == '__main__':
    print(rule['title'])
    print(rule['data'][0]['model']['expr'])
    print('C:',rule['data'][2]['model']['expression'], '| interval 30s | pending 2m')
    status()

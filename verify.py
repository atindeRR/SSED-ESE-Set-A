from pathlib import Path
import subprocess as sp, json, time, urllib.request as http, urllib.error, base64
from urllib.parse import quote
from playwright.sync_api import sync_playwright
out=Path('evidence')
out.mkdir(exist_ok=True)
def run(*args):
    return sp.check_output(['kubectl','--context','kind-ese-bookstore','-n','bookstore',*args],text=True)
def get(url):
    return http.urlopen('http://127.0.0.1:'+url,timeout=10).read().decode()
def save(name,content):
    (out/name).write_text(content,encoding='utf8')
def snap(name):
    page.screenshot(path=str(out/(name+'.png')),full_page=True)
def visit(url):
    page.goto('http://127.0.0.1:'+url)
    page.wait_for_timeout(3000)
def capture():
    visit('8080')
    page.locator('article').first.wait_for()
    snap('catalogue')
    page.on('dialog',lambda d:d.accept())
    with page.expect_response('**/api/orders') as result:
        page.locator('article button').first.click()
    assert result.value.status==201
    save('api.txt',get('8080/api/books')+'\n201 '+result.value.text())
    page.goto('http://127.0.0.1:8080/api/books')
    snap('books')
    page.goto((out/'api.txt').resolve().as_uri())
    snap('order')
    save('metrics.txt',get('8080/metrics'))
    visit('8080/metrics')
    snap('metrics')
    visit('3001/login')
    page.locator('input[name=user]').fill('admin')
    password=base64.b64decode(run('get','secret','credentials','-o','jsonpath={.data.GRAFANA_PASSWORD}')).decode()
    page.locator('input[name=password]').fill(password)
    page.locator('button[type=submit]').first.click()
    page.wait_for_timeout(4000)
    for n in range(105):
        try:
            get('8080/api/test-error')
        except urllib.error.HTTPError as ex:
            assert ex.code==503
        get('8080/api/books')
        time.sleep(2)
        if n==40:
            visit('3001/alerting/list')
            snap('pending')
    visit('3001/alerting/list')
    snap('alert')
    state=page.request.get('http://127.0.0.1:3001/api/prometheus/grafana/api/v1/rules').json()
    save('alert.json',json.dumps(state,indent=2))
    visit('3001/d/bookstore/online-bookstore-monitoring?from=now-5m&to=now')
    page.wait_for_timeout(4000)
    snap('dashboard')
    targets=json.loads(get('9090/api/v1/targets'))['data']['activeTargets']
    save('targets.json',json.dumps([{k:t[k] for k in ['scrapeUrl','health','lastError']} for t in targets],indent=2))
    visit('9090/targets')
    snap('targets')
    queries=[s.split('\n')[0] for s in Path('README.md').read_text(encoding='utf8').split('~~~promql\n')[1:]]
    results={}
    for i,q in enumerate(queries,1):
        results[q]=json.loads(get('9090/api/v1/query?query='+quote(q)))['data']['result']
        visit('9090/query?g0.expr='+quote(q)+'&g0.tab=1&g0.show_tree=0&g0.range_input=1h')
        snap('query'+str(i))
    save('queries.json',json.dumps(results,indent=2))
    print(results,flush=True)
    assert len(results)==3 and all(results.values())
    assert len(targets)>=2 and all(t['health']=='up' for t in targets)
    assert 'firing' in json.dumps(state).lower()
if __name__=='__main__':
    procs=[]
    try:
        run('set','env','deployment/backend','ALERT_TEST=true')
        run('rollout','status','deployment/backend','--timeout=150s')
        for svc,ports in [('frontend','8080:80'),('prometheus','9090:9090'),('grafana','3001:3000')]:
            procs.append(sp.Popen(['kubectl','--context','kind-ese-bookstore','-n','bookstore','port-forward','svc/'+svc,ports],stdout=sp.DEVNULL))
        time.sleep(5)
        with sync_playwright() as pw:
            browser=pw.chromium.launch()
            page=browser.new_page(viewport={'width':1500,'height':1050})
            capture()
            browser.close()
    finally:
        for proc in procs:proc.terminate()
        run('set','env','deployment/backend','ALERT_TEST-')
        run('rollout','status','deployment/backend','--timeout=150s')

#!/usr/bin/env python3
"""Capture real browser evidence; credentials remain in memory, never screenshots."""
import base64
import json
import subprocess
from pathlib import Path
from urllib.parse import urlencode
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'evidence/screenshots'
OUT.mkdir(parents=True, exist_ok=True)


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(channel='chrome', headless=True)
        context = browser.new_context(viewport={'width': 1440, 'height': 1080})
        page = context.new_page()
        page.goto('http://127.0.0.1:8080', wait_until='domcontentloaded')
        page.get_by_role('heading', name='The Kubernetes Book', exact=True).wait_for()
        page.screenshot(path=str(OUT / '01-bookstore-catalogue.png'), full_page=True)
        dialogs = []
        def dialog_seen(d):
            dialogs.append(d.message)
            d.accept()
        page.on('dialog', dialog_seen)
        with page.expect_response(lambda r: r.url.endswith('/api/orders') and r.request.method == 'POST') as event:
            page.get_by_role('button', name='Place demo order').first.click()
        response = event.value
        assert response.status == 201
        order = response.json()
        assert order['message'] == 'Demo order accepted'
        (ROOT / 'evidence/browser-order.json').write_text(json.dumps({'status': response.status, 'response': order, 'dialogs': dialogs}, indent=2) + '\n')
        page.goto('http://127.0.0.1:9090/targets', wait_until='domcontentloaded')
        page.wait_for_timeout(3000)
        page.screenshot(path=str(OUT / '02-prometheus-targets.png'), full_page=True)
        queries = [
            'sum(rate(http_requests_total[5m]))',
            'sum by (status_code) (http_requests_total)',
            'sum(rate(container_cpu_usage_seconds_total{namespace="bookstore",container!="",container!="POD"}[5m]))',
        ]
        for i, query in enumerate(queries, 1):
            page.goto('http://127.0.0.1:9090/query?' + urlencode({'g0.expr': query, 'g0.tab': 'table'}), wait_until='domcontentloaded')
            page.wait_for_timeout(2500)
            page.screenshot(path=str(OUT / f'02-promql-{i}.png'), full_page=True)
        secret = subprocess.check_output(['kubectl', '--kubeconfig', str(ROOT / '.local/kubeconfig'), '-n', 'bookstore', 'get', 'secret', 'grafana-admin', '-o', 'json'])
        password = base64.b64decode(json.loads(secret)['data']['admin-password']).decode()
        page.goto('http://127.0.0.1:3002/login', wait_until='domcontentloaded')
        page.locator('input[name="user"]').fill('admin')
        page.locator('input[name="password"]').fill(password)
        page.get_by_role('button', name='Log in', exact=True).click()
        page.wait_for_timeout(2500)
        if page.get_by_text('Skip', exact=True).count():
            page.get_by_text('Skip', exact=True).click()
        page.goto('http://127.0.0.1:3002/d/bookstore-monitoring/online-bookstore-monitoring?from=now-15m&to=now&refresh=5s', wait_until='domcontentloaded')
        page.wait_for_timeout(15000)
        page.screenshot(path=str(OUT / '03-grafana-dashboard.png'), full_page=True)
        page.goto('http://127.0.0.1:3002/alerting/list', wait_until='domcontentloaded')
        page.wait_for_timeout(5000)
        group = page.get_by_text('bookstore-http', exact=True)
        if group.count():
            group.click()
            page.wait_for_timeout(1500)
        page.screenshot(path=str(OUT / '04-grafana-alert-rule.png'), full_page=True)
        page.goto('http://127.0.0.1:3002/alerting/grafana/bookstore-high-5xx/view', wait_until='domcontentloaded')
        page.wait_for_timeout(7000)
        page.screenshot(path=str(OUT / '05-grafana-alert-details.png'), full_page=True)
        browser.close()
    print('Captured real browser screenshots and verified browser-initiated demo order HTTP 201.')


if __name__ == '__main__':
    main()

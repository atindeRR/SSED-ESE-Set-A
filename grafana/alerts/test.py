"""Bounded local test. Create the stop file to end early."""
import json
import time
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from status import get, log, status, root

stop = root / 'grafana/alerts/STOP'
url = 'http://127.0.0.1:18081/api/books'
books = get(url)
log(f'Baseline GET /api/books 200, {len(books)} books')
start = time.monotonic()
for i in range(180):
    if stop.exists() or time.monotonic()-start >= 900:
        break
    if get(url) != books:
        raise RuntimeError('Catalogue changed, stopping test')
    req = Request(url, json.dumps({'title':'Controlled alert test','author':'Bookstore',
        'price':'invalid-price'}).encode(), {'Content-Type':'application/json'})
    try:
        with urlopen(req, timeout=5):
            raise RuntimeError('Unexpected successful insert, stopping')
    except HTTPError as e:
        if e.code != 500:
            raise
        if i < 3 or i % 12 == 0:
            log(f'GET /api/books 200 | POST /api/books invalid price -> HTTP {e.code} {e.read().decode()} | test #{i+1}')
    if i % 6 == 0:
        status()
    for _ in range(10):
        if stop.exists():
            break
        time.sleep(0.5)
log(f'Test stopped. GET /api/books 200, catalogue unchanged={get(url)==books}')

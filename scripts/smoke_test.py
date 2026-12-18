"""Local demo verification; requires a running bookstore and Python 3 only."""
import argparse
import json
from urllib.request import Request, urlopen

def call(base, path, payload=None):
    data = json.dumps(payload).encode() if payload is not None else None
    with urlopen(Request(base.rstrip('/') + path, data=data,
                         headers={'Content-Type': 'application/json'}), timeout=10) as r:
        return r.status, r.read().decode()

def main():
    p = argparse.ArgumentParser()
    p.add_argument('--app', default='http://127.0.0.1:8080')
    p.add_argument('--backend', default='http://127.0.0.1:3000')
    args = p.parse_args()
    code, html = call(args.app, '/')
    assert code == 200 and '<' in html, 'Frontend unavailable'
    code, body = call(args.app, '/api/books')
    books = json.loads(body)
    assert code == 200 and books, 'Missing catalogue'
    print('PASS catalogue:', json.dumps(books))
    code, body = call(args.app, '/api/orders', {'bookIds': [books[0]['id']]})
    order = json.loads(body)
    assert code == 201 and order.get('orderId'), 'Order failed'
    print('PASS demo order:', body)
    code, body = call(args.backend, '/health')
    assert code == 200 and json.loads(body)['status'] == 'ok'
    code, metrics = call(args.backend, '/metrics')
    assert code == 200 and 'http_requests_total' in metrics and 'process_cpu_seconds_total' in metrics
    print('PASS backend health and metrics')
    print('\n'.join(line for line in metrics.splitlines() if line.startswith('http_requests_total{')))
if __name__ == '__main__':
    main()

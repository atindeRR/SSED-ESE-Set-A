"""Generate controlled local HTTP traffic; the error mode never inserts a book."""
import argparse
import json
import time
from urllib.request import Request, urlopen
from urllib.error import HTTPError

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--app', default='http://127.0.0.1:8080')
    p.add_argument('--mode', choices=['normal','errors'], default='normal')
    p.add_argument('--seconds', type=int, default=180)
    p.add_argument('--interval', type=float, default=0.5)
    a = p.parse_args()
    if a.seconds <= 0 or a.interval < 0.1:
        p.error('seconds must be positive; interval must be at least 0.1 s')
    if not a.app.startswith(('http://localhost:', 'http://127.0.0.1:')):
        p.error('Use only a local port-forward or Compose URL.')
    end = time.monotonic() + a.seconds
    counts = {}
    while time.monotonic() < end:
        if a.mode == 'errors':
            # Invalid numeric price rejected by PostgreSQL; existing 500 handler responds.
            request = Request(a.app.rstrip('/')+'/api/books',
                data=json.dumps({'title':'Alert test','author':'Demo','price':'not-a-number'}).encode(),
                headers={'Content-Type':'application/json'})
        else:
            request = Request(a.app.rstrip('/') + '/api/books')
        try:
            with urlopen(request, timeout=5) as r:
                status = r.status
        except HTTPError as exc:
            status = exc.code
        counts[status] = counts.get(status, 0) + 1
        expected = 500 if a.mode == 'errors' else 200
        if status != expected:
            raise SystemExit(f'Unexpected HTTP {status}; expected {expected}. Stop and inspect logs.')
        if sum(counts.values()) % 20 == 0:
            print('Observed:', counts, flush=True)
        time.sleep(a.interval)
    print('Final HTTP status counts:', counts)
if __name__ == '__main__':
    main()

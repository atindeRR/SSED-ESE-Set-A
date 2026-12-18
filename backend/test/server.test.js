import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import net from 'node:net';

async function start(t, enabled = '') {
  const reservation = net.createServer();
  reservation.listen(0, '127.0.0.1');
  await once(reservation, 'listening');
  const port = reservation.address().port;
  await new Promise(resolve => reservation.close(resolve));
  const child = spawn(process.execPath, ['--import', './test/support/database.js', 'src/server.js'], {
    cwd: new URL('..', import.meta.url),
    env: { ...process.env, PORT: String(port), ENABLE_TEST_ERRORS: enabled },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  t.after(async () => {
    if (child.exitCode === null) { child.kill(); await once(child, 'exit'); }
  });
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('API startup timed out')), 30000);
    child.stdout.on('data', chunk => {
      if (chunk.toString().includes('Bookstore API')) { clearTimeout(timeout); resolve(); }
    });
    child.once('exit', code => { clearTimeout(timeout); reject(new Error(`API exited ${code}`)); });
  });
  return (path, options) => fetch(`http://127.0.0.1:${port}${path}`, options);
}

test('controlled error endpoint returns 500 only when explicitly enabled', async t => {
  const request = await start(t, 'true');
  const response = await request('/api/test-error');
  assert.equal(response.status, 500);
  assert.deepEqual(await response.json(), { error: 'Controlled test error' });
});

for (const enabled of ['', 'false', 'TRUE', '1']) {
  test(`controlled error endpoint is absent with flag ${JSON.stringify(enabled)}`, async t => {
    const request = await start(t, enabled);
    assert.equal((await request('/api/test-error')).status, 404);
  });
}

test('scrapes and health probes do not dilute the application error ratio', async t => {
  const request = await start(t, 'true');
  await request('/api/test-error');
  await request('/health');
  await request('/health?probe=readiness');
  await request('/metrics');
  const metrics = await (await request('/metrics')).text();
  const counters = metrics.split('\n').filter(line => line.startsWith('http_requests_total{'));
  assert.equal(counters.length, 1, counters.join('\n'));
  assert.match(counters[0], /route="\/api\/test-error",status_code="500"} 1$/);
});

test('unmatched URLs share a bounded route label', async t => {
  const request = await start(t);
  for (const path of ['/missing/customer-1', '/missing/customer-2?secret=value', '/missing/customer-3']) {
    assert.equal((await request(path)).status, 404);
  }
  const metrics = await (await request('/metrics')).text();
  const counters = metrics.split('\n').filter(line => line.startsWith('http_requests_total{'));
  assert.equal(counters.length, 1, counters.join('\n'));
  assert.match(counters[0], /route="unmatched",status_code="404"} 3$/);
  assert.doesNotMatch(metrics, /customer-|secret=value/);
});

test('health and default process metrics retain their supplied contracts', async t => {
  const request = await start(t);
  assert.deepEqual(await (await request('/health')).json(), { status: 'ok' });
  const response = await request('/metrics');
  assert.match(response.headers.get('content-type'), /text\/plain/);
  assert.match(await response.text(), /process_cpu_user_seconds_total/);
});

test('catalogue and book creation retain their supplied contracts', async t => {
  const request = await start(t);
  const books = await (await request('/api/books')).json();
  assert.deepEqual(books, [{ id: 1, title: 'Test Book', author: 'Test Author', price: '12.50' }]);
  const options = body => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const invalid = await request('/api/books', options({ title: 'Incomplete' }));
  assert.equal(invalid.status, 400);
  assert.deepEqual(await invalid.json(), { error: 'title and author are required' });
  const created = await request('/api/books', options({ title: 'New Book', author: 'Author', price: 4 }));
  assert.equal(created.status, 201);
  assert.deepEqual(await created.json(), { id: 2, title: 'New Book', author: 'Author', price: 4 });
});

test('demo orders return the accepted message without introducing persistence', async t => {
  const request = await start(t);
  const response = await request('/api/orders', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ bookIds: [1, 2] })
  });
  assert.equal(response.status, 201);
  const order = await response.json();
  assert.equal(order.message, 'Demo order accepted');
  assert.deepEqual(order.bookIds, [1, 2]);
  assert.match(order.orderId, /^ORD-\d+$/);
});

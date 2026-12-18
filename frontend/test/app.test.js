import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { JSDOM } from 'jsdom';

async function render(t, apiUrl = '') {
  const { outputFiles } = await build({
    entryPoints: ['src/main.jsx'], bundle: true, write: false,
    format: 'iife', loader: { '.css': 'empty' },
    define: { 'import.meta.env.VITE_API_URL': JSON.stringify(apiUrl), 'process.env.NODE_ENV': '"production"' }
  });
  const dom = new JSDOM('<div id="root"></div>', { url: 'https://bookstore.example', runScripts: 'outside-only' });
  t.after(() => dom.window.close());
  const requests = [];
  const alerts = [];
  dom.window.fetch = async (url, options) => {
    requests.push({ url, options });
    return { ok: true, json: async () => options ? { message: 'Demo order accepted' } : [
      { id: 7, title: 'The Kubernetes Book', author: 'Nigel Poulton', price: '29.99' }
    ] };
  };
  dom.window.alert = message => alerts.push(message);
  dom.window.eval(outputFiles[0].text);
  await waitFor(() => dom.window.document.querySelector('button'));
  return { dom, requests, alerts };
}

async function waitFor(condition) {
  for (let attempt = 0; attempt < 100; attempt++) {
    if (condition()) return;
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  assert.fail('React did not finish rendering');
}

test('catalogue and demo orders use same-origin API by default without changing the supplied UI', async t => {
  const { dom, requests, alerts } = await render(t);
  assert.equal(requests[0].url, '/api/books');
  assert.equal(dom.window.document.querySelector('h1').textContent, 'Campus Bookstore');
  assert.match(dom.window.document.querySelector('article').textContent, /The Kubernetes Bookby Nigel Poulton\$29.99Place demo order/);
  dom.window.document.querySelector('button').click();
  await waitFor(() => alerts.length);
  assert.equal(requests[1].url, '/api/orders');
  assert.equal(requests[1].options.method, 'POST');
  assert.deepEqual(JSON.parse(requests[1].options.body), { bookIds: [7] });
  assert.deepEqual(alerts, ['Demo order accepted']);
});

test('explicit VITE_API_URL remains supported', async t => {
  const { requests } = await render(t, 'https://api.example');
  assert.equal(requests[0].url, 'https://api.example/api/books');
});

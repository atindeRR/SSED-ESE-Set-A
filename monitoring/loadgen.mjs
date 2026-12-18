// Dependency-free traffic generator (Node 18+) for the monitoring demo.
// Usage: node monitoring/loadgen.mjs [baseUrl] [seconds] [rps] [errorPercent]
//   errorPercent > 0 also calls /api/simulate-error (needs FAULT_INJECTION_ENABLED=true)
//   to create HTTP 500s for the Grafana 5xx alert test.
const [base = 'http://localhost:8080', seconds = '300', rps = '5', errorPct = '0'] = process.argv.slice(2);
const end = Date.now() + Number(seconds) * 1000;
const counts = {};

async function hit(method, path, body) {
  try {
    const r = await fetch(base + path, {
      method, headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined
    });
    await r.arrayBuffer();
    counts[r.status] = (counts[r.status] || 0) + 1;
  } catch { counts.network_error = (counts.network_error || 0) + 1; }
}

function pick() {
  const roll = Math.random() * 100;
  if (roll < Number(errorPct)) return hit('GET', '/api/simulate-error');
  const r = Math.random();
  if (r < 0.60) return hit('GET', '/api/books');                                   // browse catalogue
  if (r < 0.85) return hit('POST', '/api/orders', { bookIds: [1 + Math.floor(Math.random() * 3)] }); // demo order
  if (r < 0.95) return hit('POST', '/api/books', { title: '' });                   // 400 validation error
  return hit('GET', '/api/does-not-exist');                                         // 404
}

const timer = setInterval(() => {
  if (Date.now() > end) {
    clearInterval(timer);
    setTimeout(() => console.log('status counts:', JSON.stringify(counts)), 1500);
    return;
  }
  for (let i = 0; i < Number(rps); i++) pick();
}, 1000);

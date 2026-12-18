import express from 'express';
import cors from 'cors';
import pg from 'pg';
import client from 'prom-client';

const app = express();
const port = Number(process.env.PORT || 3000);
// Connection string is injected through the environment (Kubernetes: built from
// ConfigMap DB_HOST/DB_PORT/DB_NAME + Secret POSTGRES_USER/POSTGRES_PASSWORD).
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
// An idle client loses its connection when PostgreSQL restarts. Without this
// handler the 'error' event would crash the process; the pool reconnects on next use.
pool.on('error', err => console.error('PostgreSQL idle client error (will reconnect):', err.message));
// Controlled-test switch for the Grafana 5xx alert (Q2 Part C). Off by default.
const faultInjection = String(process.env.FAULT_INJECTION_ENABLED || 'false') === 'true';

app.use(cors());
app.use(express.json());

// ---------- Prometheus instrumentation (prom-client) ----------
client.collectDefaultMetrics();   // process_cpu_seconds_total, process_resident_memory_bytes, nodejs_* ...
const httpRequests = new client.Counter({
  name: 'http_requests_total', help: 'Total HTTP requests',
  labelNames: ['method', 'route', 'status_code']
});
const httpDuration = new client.Histogram({
  name: 'http_request_duration_seconds', help: 'HTTP request duration in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5]
});
app.use((req, res, next) => {
  const end = httpDuration.startTimer();
  res.on('finish', () => {
    // Use the matched route pattern to keep label cardinality low
    const route = req.route?.path ? `${req.baseUrl || ''}${req.route.path}` : 'unmatched';
    const labels = { method: req.method, route, status_code: String(res.statusCode) };
    httpRequests.inc(labels);
    end(labels);
  });
  next();
});

async function initDb() {
  // PostgreSQL may still be starting: retry instead of crashing the Pod
  for (let attempt = 1; ; attempt++) {
    try { await pool.query('SELECT 1'); break; }
    catch (e) {
      if (attempt >= 30) throw e;
      console.log(`Waiting for PostgreSQL (${attempt}/30): ${e.message}`);
      await new Promise(r => setTimeout(r, 2000));
    }
  }
  await pool.query(`CREATE TABLE IF NOT EXISTS books (
    id SERIAL PRIMARY KEY, title TEXT NOT NULL, author TEXT NOT NULL,
    price NUMERIC(10,2) NOT NULL DEFAULT 0, created_at TIMESTAMPTZ DEFAULT NOW()
  )`);
  const count = await pool.query('SELECT COUNT(*) FROM books');
  if (Number(count.rows[0].count) === 0) {
    await pool.query(`INSERT INTO books(title,author,price) VALUES
      ('The Kubernetes Book','Nigel Poulton',29.99),
      ('Designing Data-Intensive Applications','Martin Kleppmann',45.00)`);
  }
}

app.get('/health', (_req, res) => res.json({ status: 'ok' }));
app.get('/api/books', async (_req, res, next) => {
  try { res.json((await pool.query('SELECT * FROM books ORDER BY id')).rows); }
  catch (e) { next(e); }
});
app.post('/api/books', async (req, res, next) => {
  try {
    const { title, author, price = 0 } = req.body;
    if (!title || !author) return res.status(400).json({ error: 'title and author are required' });
    const result = await pool.query(
      'INSERT INTO books(title,author,price) VALUES($1,$2,$3) RETURNING *', [title, author, price]);
    res.status(201).json(result.rows[0]);
  } catch (e) { next(e); }
});
app.post('/api/orders', (req, res) => res.status(201).json({
  message: 'Demo order accepted', bookIds: req.body.bookIds || [], orderId: `ORD-${Date.now()}`
}));
// Returns HTTP 500 only when FAULT_INJECTION_ENABLED=true (alert demonstration)
app.get('/api/simulate-error', (_req, res) => {
  if (!faultInjection) return res.status(404).json({ error: 'fault injection disabled' });
  res.status(500).json({ error: 'Simulated failure for alert testing' });
});
app.get('/metrics', async (_req, res) => {
  res.set('Content-Type', client.register.contentType);
  res.end(await client.register.metrics());
});
app.use((err, _req, res, _next) => {
  console.error(err); res.status(500).json({ error: 'Internal server error' });
});

initDb().then(() => app.listen(port, '0.0.0.0', () => console.log(`Bookstore API on ${port}`)))
  .catch(err => { console.error('Database initialization failed', err); process.exit(1); });

import express from 'express';
import cors from 'cors';
import pg from 'pg';
import client from 'prom-client';

const app = express();
const port = Number(process.env.PORT || 3000);
// Connection string comes from the environment (built from ConfigMap + Secret in Kubernetes)
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
app.use(cors());
app.use(express.json());

client.collectDefaultMetrics();
const httpRequests = new client.Counter({
  name: 'http_requests_total', help: 'Total HTTP requests',
  labelNames: ['method', 'route', 'status_code']
});
app.use((req, res, next) => {
  res.on('finish', () => httpRequests.inc({
    // use the matched route pattern; unknown paths share one label value to keep cardinality low
    method: req.method, route: req.route?.path || 'unmatched', status_code: String(res.statusCode)
  }));
  next();
});

async function initDb() {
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

// PostgreSQL may still be starting when the backend Pod comes up, so retry instead of crashing
async function initDbWithRetry(retries = 15, delayMs = 4000) {
  for (let attempt = 1; ; attempt++) {
    try { await initDb(); return; }
    catch (err) {
      if (attempt >= retries) throw err;
      console.warn(`Database not ready (attempt ${attempt}/${retries}): ${err.message}`);
      await new Promise(r => setTimeout(r, delayMs));
    }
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
// Controlled failure endpoint used only to demonstrate the HTTP 5xx Grafana alert
app.get('/api/simulate-error', (_req, res) => res.status(500).json({ error: 'Simulated failure for alert testing' }));
app.get('/metrics', async (_req, res) => {
  res.set('Content-Type', client.register.contentType);
  res.end(await client.register.metrics());
});
app.use((err, _req, res, _next) => {
  console.error(err); res.status(500).json({ error: 'Internal server error' });
});

// Start listening immediately so /health answers the Kubernetes probes while the database starts
const server = app.listen(port, '0.0.0.0', () => console.log(`Bookstore API on ${port}`));
// Graceful shutdown when Kubernetes stops the Pod
process.on('SIGTERM', () => server.close(() => pool.end().then(() => process.exit(0))));

initDbWithRetry().then(() => console.log('Database ready'))
  .catch(err => { console.error('Database initialization failed', err); process.exit(1); });

import express from 'express';
import cors from 'cors';
import pg from 'pg';
import client from 'prom-client';

const app = express();
const port = Number(process.env.PORT || 3000);
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
// Keep the API alive (and returning HTTP 500) if PostgreSQL drops idle connections.
pool.on('error', err => console.error('PostgreSQL pool error:', err.message));
app.use(cors());
app.use(express.json());

client.collectDefaultMetrics();
const httpRequests = new client.Counter({
  name: 'http_requests_total', help: 'Total HTTP requests',
  labelNames: ['method', 'route', 'status_code']
});
app.use((req, res, next) => {
  res.on('finish', () => httpRequests.inc({
    method: req.method, route: req.route?.path || req.path, status_code: String(res.statusCode)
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
      ('Designing Data-Intensive Applications','Martin Kleppmann',45.00),
      ('Site Reliability Engineering','Betsy Beyer et al.',39.50),
      ('Prometheus: Up & Running','Julien Pivotto',34.25)`);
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
app.get('/api/books/:id', async (req, res, next) => {
  try {
    const result = await pool.query('SELECT * FROM books WHERE id = $1', [req.params.id]);
    if (!result.rows.length) return res.status(404).json({ error: 'Book not found' });
    res.json(result.rows[0]);
  } catch (e) { next(e); }
});
app.get('/metrics', async (_req, res) => {
  res.set('Content-Type', client.register.contentType);
  res.end(await client.register.metrics());
});
app.use((err, _req, res, _next) => {
  console.error(err); res.status(500).json({ error: 'Internal server error' });
});

// PostgreSQL may still be starting when the API Pod comes up: retry instead of crash-looping.
async function initDbWithRetry(attempts = 30, delayMs = 2000) {
  for (let i = 1; ; i++) {
    try { return await initDb(); }
    catch (err) {
      if (i >= attempts) throw err;
      console.log(`Database not ready (${err.code || err.message}), retry ${i}/${attempts} in ${delayMs} ms`);
      await new Promise(r => setTimeout(r, delayMs));
    }
  }
}

const server = initDbWithRetry()
  .then(() => app.listen(port, '0.0.0.0', () => console.log(`Bookstore API on ${port}`)))
  .catch(err => { console.error('Database initialization failed', err); process.exit(1); });
// Graceful shutdown when Kubernetes stops the Pod.
process.on('SIGTERM', async () => { (await server)?.close(); await pool.end().catch(() => {}); process.exit(0); });

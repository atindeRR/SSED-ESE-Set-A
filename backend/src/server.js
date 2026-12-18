import express from 'express';
import pg from 'pg';
import client from 'prom-client';

const app = express();
const port = Number(process.env.PORT || 3000);
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL,
  connectionTimeoutMillis: 2500, query_timeout: 4000 });
pool.on('error', error => console.error('Idle connection failed', error.code));
client.collectDefaultMetrics();
const requests = new client.Counter({
  name: 'http_requests_total',
  help: 'Completed application requests, excluding probes and scrapes',
  labelNames: ['method', 'route', 'status_code']
});
app.use((req, res, next) => {
  if (req.path !== '/health' && req.path !== '/metrics') {
    res.on('finish', () => requests.inc({
      method: req.method, route: req.route?.path || 'other', status_code: String(res.statusCode)
    }));
  }
  next();
});
app.use(express.json({ limit: '16kb' }));
const route = fn => (req, res, next) => Promise.resolve(fn(req, res)).catch(next);

async function initDb() {
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    await db.query('SELECT pg_advisory_xact_lock(316)');
    await db.query(`CREATE TABLE IF NOT EXISTS books (
      id SERIAL PRIMARY KEY, title TEXT NOT NULL, author TEXT NOT NULL,
      price NUMERIC(10,2) NOT NULL DEFAULT 0, created_at TIMESTAMPTZ DEFAULT NOW()
    )`);
    if (!(await db.query('SELECT 1 FROM books LIMIT 1')).rowCount) {
      await db.query(`INSERT INTO books(title,author,price) VALUES
        ('The Kubernetes Book','Nigel Poulton',29.99),
        ('Designing Data-Intensive Applications','Martin Kleppmann',45.00)`);
    }
    await db.query(`CREATE TABLE IF NOT EXISTS orders (
      id SERIAL PRIMARY KEY, book_ids INTEGER[] NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW()
    )`);
    await db.query('COMMIT');
  } catch (err) {
    await db.query('ROLLBACK');
    throw err;
  } finally { db.release(); }
}

// Liveness checks the process. Readiness also checks the database.
app.get('/health', async (req, res) => {
  try {
    if (req.query.ready) await pool.query('SELECT 1');
    res.json({ status: 'ok' });
  } catch { res.status(503).json({ status: 'waiting for database' }); }
});
app.get('/api/books', route(async (_req, res) => {
  res.json((await pool.query('SELECT * FROM books ORDER BY id')).rows);
}));
app.post('/api/books', route(async (req, res) => {
  const { title, author, price = 0 } = req.body || {};
  if (typeof title !== 'string' || !title.trim() || typeof author !== 'string' ||
      !author.trim() || !Number.isFinite(Number(price)) || price < 0 || price > 99999999.99)
    return res.status(400).json({ error: 'Provide a title, author and valid price.' });
  const result = await pool.query(
    'INSERT INTO books(title,author,price) VALUES($1,$2,$3) RETURNING *', [title, author, price]);
  res.status(201).json(result.rows[0]);
}));
app.post('/api/orders', route(async (req, res) => {
  const ids = req.body?.bookIds;
  if (!Array.isArray(ids) || !ids.length || ids.length > 100 ||
      !ids.every(id => Number.isInteger(id) && id > 0 && id <= 2147483647))
    return res.status(400).json({ error: 'Select 1 to 100 books.' });
  const found = await pool.query('SELECT id FROM books WHERE id = ANY($1::int[])', [ids]);
  if (found.rowCount !== new Set(ids).size)
    return res.status(404).json({ error: 'Book unavailable.' });
  const result = await pool.query('INSERT INTO orders(book_ids) VALUES($1) RETURNING id', [ids]);
  res.status(201).json({ message: 'Demo order accepted', bookIds: ids,
    orderId: 'ORD-' + String(result.rows[0].id).padStart(4, '0') });
}));
// Only kubectl exec inside this Pod can reach the synthetic error path.
app.post('/internal/test-error', (req, res) => {
  if (req.socket.remoteAddress !== '127.0.0.1') return res.sendStatus(404);
  res.status(503).json({ error: 'Controlled alert test' });
});
app.get('/metrics', route(async (_req, res) => {
  res.set('Content-Type', client.register.contentType);
  res.end(await client.register.metrics());
}));
app.use((err, _req, res, _next) => {
  if (err.status === 400 || err.status === 413)
    return res.status(err.status).json({ error: 'Invalid request body.' });
  console.error('Request failed', err.code);
  res.status(500).json({ error: 'Internal server error' });
});

for (let i = 0; ; i++) {
  try { await initDb(); break; }
  catch (err) {
    console.error('Database initialization failed', err.code);
    if (i === 29) process.exit(1);
    await new Promise(resolve => setTimeout(resolve, 2000));
  }
}
const server = app.listen(port, '0.0.0.0', () => console.log('Bookstore API on', port));
process.on('SIGTERM', () => server.close(() => pool.end()));

import express from 'express';
import cors from 'cors';
import pg from 'pg';
import client from 'prom-client';

const app = express();
const port = Number(process.env.PORT || 3000);

function buildDatabaseUrl() {
  if (process.env.DATABASE_URL) {
    return process.env.DATABASE_URL;
  }
  const user = encodeURIComponent(process.env.POSTGRES_USER || 'bookstore');
  const pass = encodeURIComponent(process.env.POSTGRES_PASSWORD || 'change-me');
  const host = process.env.POSTGRES_HOST || 'postgres';
  const dbPort = process.env.POSTGRES_PORT || '5432';
  const dbName = process.env.POSTGRES_DB || 'bookstore';
  return `postgresql://${user}:${pass}@${host}:${dbPort}/${dbName}`;
}

const pool = new pg.Pool({ connectionString: buildDatabaseUrl() });
// Prevent unhandled EventEmitter crashes when PostgreSQL restarts or resets idle connections
pool.on('error', err => {
  console.error('Idle PostgreSQL client error (pool will reconnect automatically):', err.message);
});
app.use(cors());
app.use(express.json());

client.collectDefaultMetrics();

const httpRequests = new client.Counter({
  name: 'http_requests_total',
  help: 'Total HTTP requests',
  labelNames: ['method', 'route', 'status_code']
});

const httpRequestDuration = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5]
});

app.use((req, res, next) => {
  const start = process.hrtime.bigint();
  res.on('finish', () => {
    const route = req.route?.path || req.path;
    const labels = {
      method: req.method,
      route,
      status_code: String(res.statusCode)
    };
    httpRequests.inc(labels);
    const durationSec = Number(process.hrtime.bigint() - start) / 1e9;
    httpRequestDuration.observe(labels, durationSec);
  });
  next();
});

async function initDb(maxRetries = 15, delayMs = 2000) {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      await pool.query(`CREATE TABLE IF NOT EXISTS books (
        id SERIAL PRIMARY KEY,
        title TEXT NOT NULL,
        author TEXT NOT NULL,
        price NUMERIC(10,2) NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ DEFAULT NOW()
      )`);
      await pool.query(`CREATE TABLE IF NOT EXISTS orders (
        id SERIAL PRIMARY KEY,
        order_code TEXT NOT NULL UNIQUE,
        book_ids INTEGER[] NOT NULL DEFAULT '{}',
        created_at TIMESTAMPTZ DEFAULT NOW()
      )`);
      const count = await pool.query('SELECT COUNT(*) FROM books');
      if (Number(count.rows[0].count) === 0) {
        await pool.query(`INSERT INTO books(title,author,price) VALUES
          ('The Kubernetes Book','Nigel Poulton',29.99),
          ('Designing Data-Intensive Applications','Martin Kleppmann',45.00),
          ('Site Reliability Engineering','Betsy Beyer et al.',39.99),
          ('Prometheus: Up & Running','Julien Pivotto & Brian Brazil',42.50)`);
      }
      console.log(`Database initialized successfully (attempt ${attempt})`);
      return;
    } catch (err) {
      console.error(`Database connection attempt ${attempt}/${maxRetries} failed:`, err.message);
      if (attempt === maxRetries) throw err;
      await new Promise(resolve => setTimeout(resolve, delayMs));
    }
  }
}

app.get('/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected' });
  } catch (err) {
    console.error('Health check DB error:', err.message);
    res.status(503).json({ status: 'degraded', database: 'disconnected' });
  }
});

app.get('/api/books', async (_req, res, next) => {
  try {
    res.json((await pool.query('SELECT * FROM books ORDER BY id')).rows);
  } catch (e) {
    next(e);
  }
});

app.get('/api/books/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid book id' });
    const result = await pool.query('SELECT * FROM books WHERE id = $1', [id]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Book not found' });
    res.json(result.rows[0]);
  } catch (e) {
    next(e);
  }
});

app.post('/api/books', async (req, res, next) => {
  try {
    const { title, author, price = 0 } = req.body;
    if (!title || !author) return res.status(400).json({ error: 'title and author are required' });
    const result = await pool.query(
      'INSERT INTO books(title,author,price) VALUES($1,$2,$3) RETURNING *',
      [title, author, price]
    );
    res.status(201).json(result.rows[0]);
  } catch (e) {
    next(e);
  }
});

app.get('/api/orders', async (_req, res, next) => {
  try {
    res.json((await pool.query('SELECT * FROM orders ORDER BY id DESC')).rows);
  } catch (e) {
    next(e);
  }
});

app.post('/api/orders', async (req, res, next) => {
  try {
    const bookIds = Array.isArray(req.body.bookIds) ? req.body.bookIds.map(Number).filter(Number.isInteger) : [];
    const orderId = `ORD-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    await pool.query('INSERT INTO orders(order_code, book_ids) VALUES($1, $2)', [orderId, bookIds]);
    res.status(201).json({
      message: 'Demo order accepted',
      bookIds,
      orderId
    });
  } catch (e) {
    next(e);
  }
});

// Controlled 5xx endpoint for demonstrating HTTP 5xx error-rate alert rules (Q2 Part C)
app.get('/api/simulate-error', (_req, res) => {
  res.status(500).json({ error: 'Simulated internal server error for alert testing' });
});

app.get('/metrics', async (_req, res) => {
  res.set('Content-Type', client.register.contentType);
  res.end(await client.register.metrics());
});

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

initDb()
  .then(() => app.listen(port, '0.0.0.0', () => console.log(`Bookstore API listening on port ${port}`)))
  .catch(err => {
    console.error('Database initialization failed', err);
    process.exit(1);
  });

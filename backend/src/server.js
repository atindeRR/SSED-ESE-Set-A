import express from 'express';
import cors from 'cors';
import pg from 'pg';
import client from 'prom-client';

const app = express();
const port = Number(process.env.APPLICATION_PORT || process.env.PORT || 3000);

function buildDatabaseUrl() {
  if (process.env.DATABASE_URL) {
    return process.env.DATABASE_URL;
  }
  const host = process.env.DATABASE_HOST || 'localhost';
  const dbPort = process.env.DATABASE_PORT || '5432';
  const dbName = process.env.DATABASE_NAME || process.env.POSTGRES_DB || 'bookstore';
  const user = encodeURIComponent(process.env.POSTGRES_USER || 'bookstore');
  const password = encodeURIComponent(process.env.POSTGRES_PASSWORD || '');
  return `postgresql://${user}:${password}@${host}:${dbPort}/${dbName}`;
}

const pool = new pg.Pool({ connectionString: buildDatabaseUrl() });
pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL pool error:', err.message);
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
    const durationSeconds = Number(process.hrtime.bigint() - start) / 1e9;
    const route = req.route?.path || (res.statusCode === 404 ? 'unmatched' : req.path);
    const labels = {
      method: req.method,
      route,
      status_code: String(res.statusCode)
    };
    httpRequests.inc(labels);
    httpRequestDuration.observe(labels, durationSeconds);
  });
  next();
});

async function initDb() {
  await pool.query(`CREATE TABLE IF NOT EXISTS books (
    id SERIAL PRIMARY KEY,
    title TEXT NOT NULL,
    author TEXT NOT NULL,
    price NUMERIC(10,2) NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW()
  )`);
  await pool.query(`CREATE TABLE IF NOT EXISTS orders (
    id SERIAL PRIMARY KEY,
    order_id TEXT NOT NULL UNIQUE,
    book_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW()
  )`);
  const count = await pool.query('SELECT COUNT(*) FROM books');
  if (Number(count.rows[0].count) === 0) {
    await pool.query(`INSERT INTO books(title,author,price) VALUES
      ('The Kubernetes Book','Nigel Poulton',29.99),
      ('Designing Data-Intensive Applications','Martin Kleppmann',45.00),
      ('Prometheus: Up & Running','Julien Pivotto & Brian Brazil',39.50)`);
  }
}

app.get('/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected' });
  } catch (err) {
    res.status(503).json({ status: 'error', database: 'disconnected', error: err.message });
  }
});

app.get('/api/books', async (_req, res, next) => {
  try {
    const result = await pool.query('SELECT * FROM books ORDER BY id');
    res.json(result.rows);
  } catch (e) {
    next(e);
  }
});

app.post('/api/books', async (req, res, next) => {
  try {
    const { title, author, price = 0 } = req.body;
    if (!title || !author) {
      return res.status(400).json({ error: 'title and author are required' });
    }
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
    const result = await pool.query('SELECT * FROM orders ORDER BY id DESC');
    res.json(result.rows);
  } catch (e) {
    next(e);
  }
});

app.post('/api/orders', async (req, res, next) => {
  try {
    const bookIds = Array.isArray(req.body.bookIds) ? req.body.bookIds : [];
    const orderId = `ORD-${Date.now()}`;
    await pool.query('INSERT INTO orders(order_id, book_ids) VALUES($1, $2::jsonb)', [
      orderId,
      JSON.stringify(bookIds)
    ]);
    res.status(201).json({
      message: 'Demo order accepted',
      bookIds,
      orderId
    });
  } catch (e) {
    next(e);
  }
});

// Controlled endpoint to generate genuine HTTP 500 responses for alert verification
app.get('/api/error-test', (_req, _res, next) => {
  next(new Error('Controlled simulated internal server error for alerting verification'));
});

app.get('/metrics', async (_req, res) => {
  res.set('Content-Type', client.register.contentType);
  res.end(await client.register.metrics());
});

app.use((err, _req, res, _next) => {
  console.error(err);
  const status = err.statusCode || err.status || 500;
  res.status(status).json({ error: status === 500 ? 'Internal server error' : err.message });
});

initDb()
  .then(() => app.listen(port, '0.0.0.0', () => console.log(`Bookstore API on ${port}`)))
  .catch(err => {
    console.error('Database initialization failed', err);
    process.exit(1);
  });

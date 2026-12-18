import express from 'express';
import cors from 'cors';
import pg from 'pg';
import client from 'prom-client';

const app = express();
const port = Number(process.env.PORT || 3000);

function buildConnectionString() {
  if (process.env.DATABASE_URL) {
    return process.env.DATABASE_URL;
  }
  const host = process.env.DB_HOST || process.env.POSTGRES_HOST || 'localhost';
  const dbPort = process.env.DB_PORT || '5432';
  const dbName = process.env.DB_NAME || process.env.POSTGRES_DB || 'bookstore';
  const user = encodeURIComponent(process.env.DB_USER || process.env.POSTGRES_USER || 'bookstore');
  const password = encodeURIComponent(process.env.DB_PASSWORD || process.env.POSTGRES_PASSWORD || 'change-me');
  return `postgresql://${user}:${password}@${host}:${dbPort}/${dbName}`;
}

const pool = new pg.Pool({ connectionString: buildConnectionString() });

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
  help: 'HTTP request latency in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5]
});

app.use((req, res, next) => {
  const endTimer = httpRequestDuration.startTimer();
  res.on('finish', () => {
    const labels = {
      method: req.method,
      route: req.route?.path || req.path,
      status_code: String(res.statusCode)
    };
    httpRequests.inc(labels);
    endTimer(labels);
  });
  next();
});

async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS books (
      id SERIAL PRIMARY KEY,
      title TEXT NOT NULL,
      author TEXT NOT NULL,
      price NUMERIC(10,2) NOT NULL DEFAULT 0,
      description TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);
  await pool.query(`ALTER TABLE books ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT ''`);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS orders (
      id SERIAL PRIMARY KEY,
      order_code TEXT NOT NULL UNIQUE,
      book_ids INTEGER[] NOT NULL DEFAULT '{}',
      total NUMERIC(10,2) NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);

  const count = await pool.query('SELECT COUNT(*) FROM books');
  if (Number(count.rows[0].count) === 0) {
    await pool.query(
      `INSERT INTO books (title, author, price, description) VALUES
        ('The Kubernetes Book', 'Nigel Poulton', 29.99, 'A concise, practical guide to Kubernetes architecture, Deployments, Services, Ingress, and autoscaling.'),
        ('Designing Data-Intensive Applications', 'Martin Kleppmann', 45.00, 'Deep dive into the principles behind scalable, reliable, and maintainable distributed data systems.'),
        ('Site Reliability Engineering', 'Betsy Beyer et al.', 39.50, 'How Google runs production systems using SLOs, monitoring, alerting, and automation.'),
        ('Prometheus: Up & Running', 'Brian Brazil', 34.00, 'Practical observability and metrics instrumentation with PromQL, service discovery, and alerting.')`
    );
  }
}

app.get('/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected' });
  } catch (err) {
    console.error('Health check failed', err);
    res.status(503).json({ status: 'error', database: 'disconnected' });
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

app.get('/api/books/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid book id' });
    }
    const result = await pool.query('SELECT * FROM books WHERE id = $1', [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Book not found' });
    }
    res.json(result.rows[0]);
  } catch (e) {
    next(e);
  }
});

app.post('/api/books', async (req, res, next) => {
  try {
    const { title, author, price = 0, description = '' } = req.body;
    if (!title || !author) {
      return res.status(400).json({ error: 'title and author are required' });
    }
    const result = await pool.query(
      'INSERT INTO books (title, author, price, description) VALUES ($1, $2, $3, $4) RETURNING *',
      [title, author, price, description]
    );
    res.status(201).json(result.rows[0]);
  } catch (e) {
    next(e);
  }
});

app.get('/api/orders', async (_req, res, next) => {
  try {
    const result = await pool.query('SELECT * FROM orders ORDER BY id DESC LIMIT 20');
    res.json(result.rows);
  } catch (e) {
    next(e);
  }
});

app.post('/api/orders', async (req, res, next) => {
  try {
    const rawIds = Array.isArray(req.body?.bookIds) ? req.body.bookIds : [];
    const bookIds = rawIds.map(Number).filter((id) => Number.isInteger(id) && id > 0);

    let total = 0;
    if (bookIds.length > 0) {
      const priceResult = await pool.query(
        'SELECT COALESCE(SUM(price), 0) AS total FROM books WHERE id = ANY($1::int[])',
        [bookIds]
      );
      total = Number(priceResult.rows[0].total || 0);
    }

    const orderCode = `ORD-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    await pool.query(
      'INSERT INTO orders (order_code, book_ids, total) VALUES ($1, $2, $3)',
      [orderCode, bookIds, total]
    );

    res.status(201).json({
      message: 'Demo order accepted',
      bookIds,
      orderId: orderCode,
      total
    });
  } catch (e) {
    next(e);
  }
});

// Controlled 5xx endpoint for testing Prometheus/Grafana 5xx error-rate alerting
app.get('/api/simulate-error', (_req, res) => {
  res.status(500).json({ error: 'Simulated 500 error for alert verification' });
});

app.get('/metrics', async (_req, res) => {
  res.set('Content-Type', client.register.contentType);
  res.end(await client.register.metrics());
});

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

let server;
initDb()
  .then(() => {
    server = app.listen(port, '0.0.0.0', () => console.log(`Bookstore API listening on ${port}`));
  })
  .catch((err) => {
    console.error('Database initialization failed', err);
    process.exit(1);
  });

function shutdown() {
  if (server) {
    server.close(() => {
      pool.end().finally(() => process.exit(0));
    });
  } else {
    pool.end().finally(() => process.exit(0));
  }
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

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
  const host = process.env.DB_HOST || 'localhost';
  const dbPort = process.env.DB_PORT || '5432';
  const dbName = process.env.DB_NAME || process.env.POSTGRES_DB || 'bookstore';
  const user = process.env.DB_USER || process.env.POSTGRES_USER || 'bookstore';
  const password = process.env.DB_PASSWORD || process.env.POSTGRES_PASSWORD || 'change-me';
  return `postgresql://${encodeURIComponent(user)}:${encodeURIComponent(password)}@${host}:${dbPort}/${dbName}`;
}

const pool = new pg.Pool({
  connectionString: buildConnectionString(),
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

app.use(cors());
app.use(express.json());

// Prometheus default Node.js / process metrics
client.collectDefaultMetrics();

const httpRequests = new client.Counter({
  name: 'http_requests_total',
  help: 'Total HTTP requests',
  labelNames: ['method', 'route', 'status_code'],
});

const httpRequestDuration = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'HTTP request duration in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
});

app.use((req, res, next) => {
  const startNs = process.hrtime.bigint();
  res.on('finish', () => {
    const route = req.route?.path || req.path;
    const labels = {
      method: req.method,
      route,
      status_code: String(res.statusCode),
    };
    httpRequests.inc(labels);
    const durationSec = Number(process.hrtime.bigint() - startNs) / 1e9;
    httpRequestDuration.observe(labels, durationSec);
  });
  next();
});

async function initDb(retries = 15, delayMs = 2000) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS books (
          id SERIAL PRIMARY KEY,
          title TEXT NOT NULL,
          author TEXT NOT NULL,
          description TEXT NOT NULL DEFAULT '',
          price NUMERIC(10,2) NOT NULL DEFAULT 0,
          created_at TIMESTAMPTZ DEFAULT NOW()
        )
      `);
      await pool.query(`
        ALTER TABLE books
        ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT ''
      `);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS orders (
          id SERIAL PRIMARY KEY,
          order_ref TEXT NOT NULL,
          book_ids JSONB NOT NULL,
          total_price NUMERIC(10,2) NOT NULL DEFAULT 0,
          created_at TIMESTAMPTZ DEFAULT NOW()
        )
      `);

      const count = await pool.query('SELECT COUNT(*) FROM books');
      if (Number(count.rows[0].count) === 0) {
        await pool.query(`
          INSERT INTO books (title, author, description, price) VALUES
          ('The Kubernetes Book', 'Nigel Poulton', 'Practical guide to container orchestration, Pods, Deployments, Services, and Ingress in Kubernetes.', 29.99),
          ('Designing Data-Intensive Applications', 'Martin Kleppmann', 'Deep dive into reliable, scalable, and maintainable distributed data systems.', 45.00),
          ('Site Reliability Engineering', 'Niall Richard Murphy et al.', 'How Google runs production systems with SLIs, SLOs, monitoring, and incident alerting.', 39.50),
          ('The DevOps Handbook', 'Gene Kim et al.', 'Principles and practices for CI/CD, observability, and high-velocity software delivery.', 34.00)
        `);
      }
      return;
    } catch (err) {
      console.warn(`Database init attempt ${attempt}/${retries} failed: ${err.message}`);
      if (attempt === retries) throw err;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

app.get('/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected', uptime: Math.round(process.uptime()) });
  } catch (err) {
    res.status(503).json({ status: 'error', database: 'disconnected', message: err.message });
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
      return res.status(400).json({ error: 'Invalid book ID' });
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
    const { title, author, description = '', price = 0 } = req.body;
    if (!title || !author) {
      return res.status(400).json({ error: 'title and author are required' });
    }
    const result = await pool.query(
      'INSERT INTO books(title, author, description, price) VALUES($1, $2, $3, $4) RETURNING *',
      [title, author, description, price]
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
    if (req.body?.simulateError) {
      return res.status(500).json({ error: 'Simulated order service error' });
    }
    const bookIds = Array.isArray(req.body?.bookIds) ? req.body.bookIds.map(Number).filter(Number.isInteger) : [];
    let total = 0;
    if (bookIds.length > 0) {
      const priceRes = await pool.query(
        'SELECT COALESCE(SUM(price), 0) AS total FROM books WHERE id = ANY($1::int[])',
        [bookIds]
      );
      total = Number(priceRes.rows[0].total || 0);
    }
    const orderId = `ORD-${Date.now()}`;
    await pool.query(
      'INSERT INTO orders(order_ref, book_ids, total_price) VALUES($1, $2::jsonb, $3)',
      [orderId, JSON.stringify(bookIds), total]
    );
    res.status(201).json({
      message: 'Demo order accepted',
      bookIds,
      orderId,
      total,
    });
  } catch (e) {
    next(e);
  }
});

// Controlled endpoint to simulate HTTP 500 responses for testing Grafana 5xx alerting (Q2 Part C)
app.get('/api/simulate-error', (_req, res) => {
  res.status(500).json({ error: 'Simulated 500 error for monitoring and alert verification' });
});

app.get('/metrics', async (_req, res) => {
  res.set('Content-Type', client.register.contentType);
  res.end(await client.register.metrics());
});

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

if (process.env.NODE_ENV !== 'test') {
  initDb()
    .then(() => {
      app.listen(port, '0.0.0.0', () => console.log(`Bookstore API on ${port}`));
    })
    .catch((err) => {
      console.error('Database initialization failed', err);
      process.exit(1);
    });
}

export { app, pool, initDb };

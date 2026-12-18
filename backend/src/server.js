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
  const host = process.env.POSTGRES_HOST || 'postgres';
  const dbPort = process.env.POSTGRES_PORT || '5432';
  const dbName = process.env.POSTGRES_DB || 'bookstore';
  const user = encodeURIComponent(process.env.POSTGRES_USER || 'bookstore');
  const password = encodeURIComponent(process.env.POSTGRES_PASSWORD || 'bookstore123');
  return `postgresql://${user}:${password}@${host}:${dbPort}/${dbName}`;
}

const pool = new pg.Pool({ connectionString: buildConnectionString() });
pool.on('error', (err) => {
  console.error('PostgreSQL pool client error:', err.message);
});

app.use(cors());
app.use(express.json());

// Prometheus default Node.js process metrics + custom HTTP metrics
client.collectDefaultMetrics();

const httpRequests = new client.Counter({
  name: 'http_requests_total',
  help: 'Total HTTP requests',
  labelNames: ['method', 'route', 'status_code']
});
httpRequests.inc({ method: 'GET', route: '/api/simulate-error', status_code: '500' }, 0);

const httpRequestDuration = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'HTTP request duration in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5]
});

app.use((req, res, next) => {
  const start = process.hrtime.bigint();
  res.on('finish', () => {
    const durationSec = Number(process.hrtime.bigint() - start) / 1e9;
    const labels = {
      method: req.method,
      route: req.route?.path || req.path,
      status_code: String(res.statusCode)
    };
    httpRequests.inc(labels);
    httpRequestDuration.observe(labels, durationSec);
  });
  next();
});

async function initDb(retries = 20, delayMs = 2000) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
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
      await pool.query(`
        ALTER TABLE books
        ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT ''
      `);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS orders (
          id SERIAL PRIMARY KEY,
          order_id TEXT NOT NULL,
          book_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
          created_at TIMESTAMPTZ DEFAULT NOW()
        )
      `);

      const count = await pool.query('SELECT COUNT(*) FROM books');
      if (Number(count.rows[0].count) === 0) {
        await pool.query(
          `INSERT INTO books(title, author, price, description) VALUES
            ($1, $2, $3, $4),
            ($5, $6, $7, $8),
            ($9, $10, $11, $12),
            ($13, $14, $15, $16)`,
          [
            'The Kubernetes Book',
            'Nigel Poulton',
            29.99,
            'Practical guide to Kubernetes architecture, Deployments, Services, ConfigMaps, Secrets, and production operations.',
            'Designing Data-Intensive Applications',
            'Martin Kleppmann',
            45.0,
            'Foundations of reliable, scalable, and maintainable distributed data architectures.',
            'Prometheus: Up & Running',
            'Brian Brazil',
            39.99,
            'End-to-end infrastructure and application observability with Prometheus, PromQL, and alerting.',
            'Site Reliability Engineering',
            'Betsy Beyer',
            42.5,
            'Principles and practices for operating resilient cloud-native systems with SLIs, SLOs, and monitoring.'
          ]
        );
      }
      console.log('Database initialized successfully');
      return;
    } catch (err) {
      console.warn(`Database connection attempt ${attempt}/${retries} failed: ${err.message}`);
      if (attempt === retries) throw err;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

app.get('/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected' });
  } catch (err) {
    res.status(503).json({ status: 'unhealthy', database: 'disconnected', error: err.message });
  }
});

app.get('/api/books', async (_req, res, next) => {
  try {
    const result = await pool.query('SELECT * FROM books ORDER BY id');
    res.json(result.rows);
  } catch (err) {
    next(err);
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
  } catch (err) {
    next(err);
  }
});

app.post('/api/books', async (req, res, next) => {
  try {
    const { title, author, price = 0, description = '' } = req.body;
    if (!title || !author) {
      return res.status(400).json({ error: 'title and author are required' });
    }
    const result = await pool.query(
      'INSERT INTO books(title, author, price, description) VALUES($1, $2, $3, $4) RETURNING *',
      [title, author, price, description]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    next(err);
  }
});

app.get('/api/orders', async (_req, res, next) => {
  try {
    const result = await pool.query('SELECT * FROM orders ORDER BY id DESC LIMIT 20');
    res.json(result.rows);
  } catch (err) {
    next(err);
  }
});

app.post('/api/orders', async (req, res, next) => {
  try {
    const bookIds = Array.isArray(req.body?.bookIds) ? req.body.bookIds : [];
    const orderId = `ORD-${Date.now()}`;
    await pool.query(
      'INSERT INTO orders(order_id, book_ids) VALUES($1, $2::jsonb)',
      [orderId, JSON.stringify(bookIds)]
    );
    res.status(201).json({
      message: 'Demo order accepted',
      bookIds,
      orderId
    });
  } catch (err) {
    next(err);
  }
});

// Controlled 5xx endpoint for verifying Grafana 5xx alerting rule (Q2 Part C)
app.all('/api/simulate-error', (_req, res) => {
  res.status(500).json({
    error: 'Simulated HTTP 500 internal server error for alerting verification'
  });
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
  .then(() => {
    app.listen(port, '0.0.0.0', () => console.log(`Bookstore API on ${port}`));
  })
  .catch((err) => {
    console.error('Database initialization failed', err);
    process.exit(1);
  });

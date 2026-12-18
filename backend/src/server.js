import express from 'express';
import cors from 'cors';
import pg from 'pg';
import client from 'prom-client';

const app = express();
const port = Number(process.env.PORT || 3000);

function buildPoolConfig() {
  if (process.env.DATABASE_URL) {
    return { connectionString: process.env.DATABASE_URL };
  }
  return {
    host: process.env.DB_HOST || 'postgres.bookstore.svc.cluster.local',
    port: Number(process.env.DB_PORT || 5432),
    database: process.env.DB_NAME || 'bookstore',
    user: process.env.DB_USER || 'bookstore',
    password: process.env.DB_PASSWORD || 'bookstore-demo-pass'
  };
}

const pool = new pg.Pool(buildPoolConfig());

app.use(cors());
app.use(express.json());

// Prometheus default process metrics and HTTP instrumentation
client.collectDefaultMetrics();

const httpRequests = new client.Counter({
  name: 'http_requests_total',
  help: 'Total HTTP requests',
  labelNames: ['method', 'route', 'status_code']
});

const httpRequestDuration = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'HTTP request duration in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5]
});

app.use((req, res, next) => {
  const start = process.hrtime.bigint();
  res.on('finish', () => {
    const route = req.route?.path ? `${req.baseUrl || ''}${req.route.path}` : req.path;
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

async function initDb() {
  await pool.query(`CREATE TABLE IF NOT EXISTS books (
    id SERIAL PRIMARY KEY,
    title TEXT NOT NULL,
    author TEXT NOT NULL,
    price NUMERIC(10,2) NOT NULL DEFAULT 0,
    description TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ DEFAULT NOW()
  )`);

  await pool.query(`ALTER TABLE books ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT ''`);

  await pool.query(`CREATE TABLE IF NOT EXISTS orders (
    id SERIAL PRIMARY KEY,
    order_code TEXT NOT NULL,
    book_ids JSONB NOT NULL,
    total_price NUMERIC(10,2) NOT NULL DEFAULT 0,
    customer_name TEXT NOT NULL DEFAULT 'Demo Student',
    created_at TIMESTAMPTZ DEFAULT NOW()
  )`);

  const count = await pool.query('SELECT COUNT(*) FROM books');
  if (Number(count.rows[0].count) === 0) {
    await pool.query(`INSERT INTO books(title, author, price, description) VALUES
      ('The Kubernetes Book', 'Nigel Poulton', 29.99, 'A concise, practical guide to Kubernetes architecture, Pods, Deployments, Services, and production operations.'),
      ('Designing Data-Intensive Applications', 'Martin Kleppmann', 45.00, 'Deep dive into reliable, scalable, and maintainable distributed data systems.'),
      ('Prometheus: Up & Running', 'Brian Brazil', 39.50, 'Infrastructure and application monitoring with Prometheus, PromQL, exporters, and alerting.'),
      ('Site Reliability Engineering', 'Betsy Beyer et al.', 42.00, 'How Google runs production systems with SLIs, SLOs, observability, and automation.')`);
  }
}

async function initDbWithRetry(retries = 12, delayMs = 2500) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      await initDb();
      console.log('Database initialized successfully');
      return;
    } catch (err) {
      console.error(`Database init attempt ${attempt}/${retries} failed:`, err.message);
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
    res.status(503).json({ status: 'unhealthy', error: err.message });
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
      return res.status(404).json({ error: 'Book not found' });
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
    if (!title || !author) return res.status(400).json({ error: 'title and author are required' });
    const result = await pool.query(
      'INSERT INTO books(title, author, price, description) VALUES($1, $2, $3, $4) RETURNING *',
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
    const bookIds = Array.isArray(req.body.bookIds) ? req.body.bookIds.map(Number).filter(Number.isInteger) : [];
    const customerName = String(req.body.customerName || 'Demo Student').slice(0, 100);
    if (bookIds.length === 0) {
      return res.status(400).json({ error: 'bookIds array is required' });
    }

    const booksRes = await pool.query('SELECT id, price FROM books WHERE id = ANY($1::int[])', [bookIds]);
    const totalPrice = booksRes.rows.reduce((sum, row) => sum + Number(row.price), 0);
    const orderCode = `ORD-${Date.now()}`;

    const insertRes = await pool.query(
      'INSERT INTO orders(order_code, book_ids, total_price, customer_name) VALUES($1, $2::jsonb, $3, $4) RETURNING *',
      [orderCode, JSON.stringify(bookIds), totalPrice, customerName]
    );

    res.status(201).json({
      message: 'Demo order accepted',
      orderId: orderCode,
      bookIds,
      totalPrice,
      order: insertRes.rows[0]
    });
  } catch (e) {
    next(e);
  }
});

// Controlled 5xx endpoint strictly for Q2 Part C alert demonstration
app.get('/api/debug/simulate-error', (_req, res) => {
  if (process.env.ENABLE_ALERT_TEST !== 'true') {
    return res.status(404).json({ error: 'Not found' });
  }
  return res.status(500).json({
    error: 'Simulated 500 Internal Server Error for Grafana alert verification'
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

initDbWithRetry()
  .then(() => app.listen(port, '0.0.0.0', () => console.log(`Bookstore API listening on ${port}`)))
  .catch((err) => {
    console.error('Database initialization failed', err);
    process.exit(1);
  });

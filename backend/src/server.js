import express from 'express';
import cors from 'cors';
import pg from 'pg';
import client from 'prom-client';

const app = express();
const port = Number(process.env.PORT || 3000);

if (!process.env.DATABASE_URL) {
  console.warn('Warning: DATABASE_URL environment variable is not set.');
}

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
let dbReady = false;

app.use(cors());
app.use(express.json());

client.collectDefaultMetrics();
const httpRequests = new client.Counter({
  name: 'http_requests_total',
  help: 'Total HTTP requests',
  labelNames: ['method', 'route', 'status_code']
});

app.use((req, res, next) => {
  res.on('finish', () => {
    httpRequests.inc({
      method: req.method,
      route: req.route?.path || req.path,
      status_code: String(res.statusCode)
    });
  });
  next();
});

async function initDb(retries = 15, delayMs = 3000) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      await pool.query(`CREATE TABLE IF NOT EXISTS books (
        id SERIAL PRIMARY KEY,
        title TEXT NOT NULL,
        author TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        price NUMERIC(10,2) NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ DEFAULT NOW()
      )`);
      await pool.query(`ALTER TABLE books ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT ''`);
      await pool.query(`CREATE TABLE IF NOT EXISTS orders (
        id SERIAL PRIMARY KEY,
        order_id TEXT NOT NULL UNIQUE,
        book_ids JSONB NOT NULL,
        created_at TIMESTAMPTZ DEFAULT NOW()
      )`);

      const count = await pool.query('SELECT COUNT(*) FROM books');
      if (Number(count.rows[0].count) === 0) {
        await pool.query(`INSERT INTO books(title, author, description, price) VALUES
          ('The Kubernetes Book', 'Nigel Poulton', 'A practical guide to container orchestration, Deployments, Services, ConfigMaps, and Kubernetes architecture.', 29.99),
          ('Designing Data-Intensive Applications', 'Martin Kleppmann', 'Deep dive into reliable, scalable, and maintainable distributed data systems.', 45.00),
          ('Site Reliability Engineering', 'Betsy Beyer et al.', 'How Google runs production systems using SLOs, monitoring, alerting, and automation.', 39.50),
          ('Prometheus: Up & Running', 'Brian Brazil', 'Infrastructure and application performance monitoring with Prometheus and PromQL.', 34.99)`);
      }
      dbReady = true;
      console.log('PostgreSQL initialized successfully.');
      return;
    } catch (err) {
      console.error(`Database init attempt ${attempt}/${retries} failed: ${err.message}`);
      if (attempt === retries) throw err;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

app.get('/health', async (_req, res) => {
  if (!dbReady) {
    return res.status(503).json({ status: 'initializing', database: 'connecting' });
  }
  try {
    await pool.query('SELECT 1');
    return res.json({ status: 'ok', database: 'connected' });
  } catch (err) {
    return res.status(503).json({ status: 'error', database: 'disconnected', error: err.message });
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
    return res.json(result.rows[0]);
  } catch (e) {
    return next(e);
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
    return res.status(201).json(result.rows[0]);
  } catch (e) {
    return next(e);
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
    const bookIds = Array.isArray(req.body?.bookIds) ? req.body.bookIds : [];
    const orderId = `ORD-${Date.now()}`;
    await pool.query(
      'INSERT INTO orders(order_id, book_ids) VALUES($1, $2)',
      [orderId, JSON.stringify(bookIds)]
    );
    res.status(201).json({
      message: 'Demo order accepted',
      bookIds,
      orderId
    });
  } catch (e) {
    next(e);
  }
});

// Controlled endpoint to demonstrate HTTP 5xx alerting in Grafana
app.get('/api/simulate-error', (_req, res) => {
  res.status(500).json({ error: 'Simulated server error for 5xx alert verification' });
});

app.get('/metrics', async (_req, res) => {
  res.set('Content-Type', client.register.contentType);
  res.end(await client.register.metrics());
});

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(port, '0.0.0.0', () => {
  console.log(`Bookstore API listening on port ${port}`);
});

initDb().catch((err) => {
  console.error('Database initialization failed permanently:', err);
  process.exit(1);
});

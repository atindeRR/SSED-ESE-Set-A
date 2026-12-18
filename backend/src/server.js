import express from 'express';
import cors from 'cors';
import pg from 'pg';
import client from 'prom-client';

const app = express();
const port = Number(process.env.PORT || 3000);

function createPoolConfig() {
  if (process.env.DATABASE_URL) {
    return { connectionString: process.env.DATABASE_URL };
  }
  return {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 5432),
    database: process.env.DB_NAME || process.env.POSTGRES_DB || 'bookstore',
    user: process.env.DB_USER || process.env.POSTGRES_USER || 'bookstore',
    password: process.env.DB_PASSWORD || process.env.POSTGRES_PASSWORD
  };
}

const pool = new pg.Pool(createPoolConfig());

pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL idle client error:', err.message);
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

async function initDb(retries = 15, delayMs = 2000) {
  for (let attempt = 1; attempt <= retries; attempt++) {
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
        order_id TEXT NOT NULL UNIQUE,
        book_ids JSONB NOT NULL,
        total_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ DEFAULT NOW()
      )`);

      const count = await pool.query('SELECT COUNT(*) FROM books');
      if (Number(count.rows[0].count) === 0) {
        await pool.query(`INSERT INTO books(title,author,price) VALUES
          ('The Kubernetes Book','Nigel Poulton',29.99),
          ('Designing Data-Intensive Applications','Martin Kleppmann',45.00),
          ('Prometheus: Up & Running','Julien Pivotto & Brian Brazil',39.99),
          ('Site Reliability Engineering','Betsy Beyer et al.',42.50)`);
      }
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
    res.status(503).json({ status: 'error', database: 'disconnected', detail: err.message });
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
    const numericPrice = Number(price);
    if (!title || !author) {
      return res.status(400).json({ error: 'title and author are required' });
    }
    if (!Number.isFinite(numericPrice) || numericPrice < 0) {
      return res.status(400).json({ error: 'price must be a valid non-negative number' });
    }
    const result = await pool.query(
      'INSERT INTO books(title,author,price) VALUES($1,$2,$3) RETURNING *',
      [title, author, numericPrice.toFixed(2)]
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
    const rawIds = req.body?.bookIds;
    if (!Array.isArray(rawIds) || rawIds.length === 0) {
      return res.status(400).json({ error: 'bookIds must be a non-empty array' });
    }

    const bookIds = rawIds.map(Number).filter((id) => Number.isInteger(id) && id > 0);
    if (bookIds.length === 0) {
      return res.status(400).json({ error: 'bookIds must contain valid positive integers' });
    }

    const booksResult = await pool.query('SELECT id, price FROM books WHERE id = ANY($1::int[])', [bookIds]);
    if (booksResult.rows.length === 0) {
      return res.status(404).json({ error: 'No matching books found for order' });
    }

    const priceMap = new Map(booksResult.rows.map((b) => [b.id, Number(b.price)]));
    const totalAmount = bookIds.reduce((sum, id) => sum + (priceMap.get(id) || 0), 0);
    const orderId = `ORD-${Date.now()}`;

    const insertResult = await pool.query(
      'INSERT INTO orders(order_id, book_ids, total_amount) VALUES($1, $2::jsonb, $3) RETURNING *',
      [orderId, JSON.stringify(bookIds), totalAmount.toFixed(2)]
    );

    const saved = insertResult.rows[0];
    res.status(201).json({
      message: 'Demo order accepted',
      orderId: saved.order_id,
      bookIds: saved.book_ids,
      totalAmount: Number(saved.total_amount),
      createdAt: saved.created_at
    });
  } catch (e) {
    next(e);
  }
});

// Controlled endpoint for verifying Prometheus/Grafana 5xx alerting without breaking DB readiness
app.get('/api/simulate-error', (_req, _res, next) => {
  next(new Error('Controlled simulated HTTP 500 error for alert testing'));
});

app.get('/metrics', async (_req, res, next) => {
  try {
    res.set('Content-Type', client.register.contentType);
    res.end(await client.register.metrics());
  } catch (e) {
    next(e);
  }
});

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

initDb()
  .then(() => {
    const server = app.listen(port, '0.0.0.0', () => console.log(`Bookstore API on ${port}`));
    const shutdown = async () => {
      server.close(async () => {
        await pool.end().catch(() => {});
        process.exit(0);
      });
    };
    process.on('SIGTERM', shutdown);
    process.on('SIGINT', shutdown);
  })
  .catch((err) => {
    console.error('Database initialization failed', err);
    process.exit(1);
  });

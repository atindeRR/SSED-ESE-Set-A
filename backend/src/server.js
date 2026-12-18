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
    host: process.env.POSTGRES_HOST || process.env.PGHOST || 'postgres',
    port: Number(process.env.POSTGRES_PORT || process.env.PGPORT || 5432),
    user: process.env.POSTGRES_USER || process.env.PGUSER || 'bookstore',
    password: process.env.POSTGRES_PASSWORD || process.env.PGPASSWORD,
    database: process.env.POSTGRES_DB || process.env.PGDATABASE || 'bookstore',
  };
}

const pool = new pg.Pool(buildPoolConfig());
pool.on('error', (err) => {
  console.error('PostgreSQL pool idle client error:', err.message);
});
app.use(cors());
app.use(express.json());

client.collectDefaultMetrics();
const httpRequests = new client.Counter({
  name: 'http_requests_total',
  help: 'Total HTTP requests',
  labelNames: ['method', 'route', 'status_code'],
});

const IGNORED_METRIC_PATHS = new Set(['/health', '/metrics']);

app.use((req, res, next) => {
  res.on('finish', () => {
    if (IGNORED_METRIC_PATHS.has(req.path)) return;
    const route = req.route?.path || (res.statusCode === 404 ? 'not_found' : 'unmatched');
    httpRequests.inc({
      method: req.method,
      route,
      status_code: String(res.statusCode),
    });
  });
  next();
});

async function initDb(maxAttempts = 20, delayMs = 2000) {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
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
        book_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
        created_at TIMESTAMPTZ DEFAULT NOW()
      )`);
      const count = await pool.query('SELECT COUNT(*) FROM books');
      if (Number(count.rows[0].count) === 0) {
        await pool.query(`INSERT INTO books(title,author,price) VALUES
          ('The Kubernetes Book','Nigel Poulton',29.99),
          ('Designing Data-Intensive Applications','Martin Kleppmann',45.00)`);
      }
      return;
    } catch (err) {
      console.error(`Database init attempt ${attempt}/${maxAttempts} failed: ${err.message}`);
      if (attempt === maxAttempts) throw err;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

app.get('/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected' });
  } catch (err) {
    res.status(503).json({ status: 'error', database: 'disconnected' });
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
    const result = await pool.query('SELECT * FROM books WHERE id = $1', [Number(req.params.id)]);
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
    const bookIds = Array.isArray(req.body?.bookIds) ? req.body.bookIds : [];
    const orderId = `ORD-${Date.now()}`;
    await pool.query('INSERT INTO orders(order_id, book_ids) VALUES($1, $2::jsonb)', [
      orderId,
      JSON.stringify(bookIds),
    ]);
    res.status(201).json({
      message: 'Demo order accepted',
      bookIds,
      orderId,
    });
  } catch (e) {
    next(e);
  }
});

if (process.env.ENABLE_TEST_ERROR_ENDPOINT === 'true') {
  app.get('/api/test-error', (_req, res) => {
    res.status(500).json({ error: 'Simulated 500 error for alert verification' });
  });
}

app.get('/metrics', async (_req, res) => {
  res.set('Content-Type', client.register.contentType);
  res.end(await client.register.metrics());
});

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

initDb()
  .then(() => app.listen(port, '0.0.0.0', () => console.log(`Bookstore API on ${port}`)))
  .catch((err) => {
    console.error('Database initialization failed', err);
    process.exit(1);
  });

import express from 'express';
import cors from 'cors';
import pg from 'pg';
import client from 'prom-client';

const app = express();
const port = Number(process.env.PORT || 3000);
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
pool.on('error', (err) => console.warn('PostgreSQL idle client error (will reconnect):', err.message));
app.use(cors());
app.use(express.json());

client.collectDefaultMetrics();
const httpRequests = new client.Counter({
  name: 'http_requests_total',
  help: 'Total HTTP requests',
  labelNames: ['method', 'route', 'status_code']
});
app.use((req, res, next) => {
  res.on('finish', () => httpRequests.inc({
    method: req.method,
    route: req.route?.path || req.path,
    status_code: String(res.statusCode)
  }));
  next();
});

async function initDbWithRetry(maxAttempts = 20, delayMs = 2000) {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      await pool.query(`CREATE TABLE IF NOT EXISTS books (
        id SERIAL PRIMARY KEY, title TEXT NOT NULL, author TEXT NOT NULL,
        price NUMERIC(10,2) NOT NULL DEFAULT 0, created_at TIMESTAMPTZ DEFAULT NOW()
      )`);
      const count = await pool.query('SELECT COUNT(*) FROM books');
      if (Number(count.rows[0].count) === 0) {
        await pool.query(`INSERT INTO books(title,author,price) VALUES
          ('The Kubernetes Book','Nigel Poulton',29.99),
          ('Designing Data-Intensive Applications','Martin Kleppmann',45.00)`);
      }
      return;
    } catch (err) {
      console.warn(`DB init attempt ${attempt}/${maxAttempts} failed: ${err.message}`);
      if (attempt === maxAttempts) throw err;
      await new Promise(resolve => setTimeout(resolve, delayMs));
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
  } catch (e) { next(e); }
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
  } catch (e) { next(e); }
});

app.post('/api/orders', (req, res) => res.status(201).json({
  message: 'Demo order accepted',
  bookIds: req.body.bookIds || [],
  orderId: `ORD-${Date.now()}`
}));

if (process.env.ENABLE_DEMO_ERROR === 'true') {
  app.get('/api/demo-error', (_req, res) => {
    res.status(500).json({ error: 'Simulated 5xx error for alert demonstration' });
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

initDbWithRetry()
  .then(() => app.listen(port, '0.0.0.0', () => console.log(`Bookstore API on ${port}`)))
  .catch(err => {
    console.error('Database initialization failed', err);
    process.exit(1);
  });

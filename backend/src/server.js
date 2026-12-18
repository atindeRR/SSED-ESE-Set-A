import express from 'express';
import cors from 'cors';
import pg from 'pg';
import client from 'prom-client';

const app = express();
const port = Number(process.env.PORT || 3000);
const pool = new pg.Pool(process.env.DATABASE_URL
  ? { connectionString: process.env.DATABASE_URL }
  : {
      host: process.env.DB_HOST || 'localhost',
      port: Number(process.env.DB_PORT || 5432),
      database: process.env.DB_NAME || 'bookstore',
      user: process.env.DB_USER || 'bookstore',
      password: process.env.DB_PASSWORD || 'change-me',
    });
app.use(cors());

client.collectDefaultMetrics();
const httpRequests = new client.Counter({
  name: 'http_requests_total',
  help: 'Total completed HTTP requests, excluding metrics scrapes',
  labelNames: ['method', 'route', 'status_code']
});
app.use((req, res, next) => {
  if (req.path !== '/metrics') {
    res.on('finish', () => {
      const knownMethods = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS', 'HEAD']);
      const route = req.route?.path;
      const normalizedRoute = route
        ? `${req.baseUrl}${route}`
        : req.path === '/health' ? '/health' : 'unmatched';
      httpRequests.inc({
        method: knownMethods.has(req.method) ? req.method : 'OTHER',
        route: normalizedRoute,
        status_code: String(res.statusCode),
      });
    });
  }
  next();
});
app.use(express.json());

async function initDb() {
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
}

app.get('/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'ok' });
  } catch (error) {
    console.error('Health check failed', error);
    res.status(503).json({ status: 'error', database: 'unavailable' });
  }
});
app.get('/api/books', async (_req, res, next) => {
  try { res.json((await pool.query('SELECT * FROM books ORDER BY id')).rows); }
  catch (e) { next(e); }
});
app.get('/api/books/:id', async (req, res, next) => {
  try {
    const result = await pool.query('SELECT * FROM books WHERE id = $1', [req.params.id]);
    if (result.rowCount === 0) return res.status(404).json({ error: 'Book not found' });
    res.json(result.rows[0]);
  } catch (e) { next(e); }
});
app.post('/api/books', async (req, res, next) => {
  try {
    const { title, author, price = 0 } = req.body;
    if (!title || !author) return res.status(400).json({ error: 'title and author are required' });
    const result = await pool.query(
      'INSERT INTO books(title,author,price) VALUES($1,$2,$3) RETURNING *', [title, author, price]);
    res.status(201).json(result.rows[0]);
  } catch (e) { next(e); }
});
app.post('/api/orders', (req, res) => res.status(201).json({
  message: 'Demo order accepted', bookIds: req.body.bookIds || [], orderId: `ORD-${Date.now()}`
}));
app.get('/api/demo-error', (_req, res) => {
  if (process.env.DEMO_ERRORS_ENABLED !== 'true') {
    return res.sendStatus(404);
  }
  res.status(500).json({ error: 'Controlled monitoring demonstration error' });
});
app.get('/metrics', async (_req, res) => {
  res.set('Content-Type', client.register.contentType);
  res.end(await client.register.metrics());
});
app.use((err, _req, res, _next) => {
  console.error(err); res.status(500).json({ error: 'Internal server error' });
});

async function start() {
  for (let attempt = 1; attempt <= 30; attempt += 1) {
    try {
      await initDb();
      app.listen(port, '0.0.0.0', () => console.log(`Bookstore API on ${port}`));
      return;
    } catch (error) {
      if (attempt === 30) {
        console.error('Database initialization failed after 30 attempts', error);
        await pool.end();
        process.exitCode = 1;
        return;
      }
      console.error(`Database unavailable (attempt ${attempt}/30); retrying in 1s`);
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }
}

start();

import express from 'express';
import cors from 'cors';
import pg from 'pg';
import client from 'prom-client';

const app = express();
const port = Number(process.env.PORT || 3000);
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
app.use(cors());
app.use(express.json());

client.collectDefaultMetrics();
const httpRequests = new client.Counter({
  name: 'http_requests_total', help: 'Total HTTP requests',
  labelNames: ['method', 'route', 'status_code']
});
const httpDuration = new client.Histogram({
  name: 'http_request_duration_seconds', help: 'HTTP request duration in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5]
});
app.use((req, res, next) => {
  const start = process.hrtime.bigint();
  res.on('finish', () => {
    if (req.path === '/metrics') return;
    const route = req.route?.path || req.path;
    const labels = { method: req.method, route, status_code: String(res.statusCode) };
    httpRequests.inc(labels);
    httpDuration.observe(labels, Number(process.hrtime.bigint() - start) / 1e9);
  });
  next();
});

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

app.get('/health', (_req, res) => res.json({ status: 'ok' }));
app.get('/api/books', async (_req, res, next) => {
  try { res.json((await pool.query('SELECT * FROM books ORDER BY id')).rows); }
  catch (e) { next(e); }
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
app.get('/metrics', async (_req, res) => {
  res.set('Content-Type', client.register.contentType);
  res.end(await client.register.metrics());
});
app.use((err, _req, res, _next) => {
  console.error(err); res.status(500).json({ error: 'Internal server error' });
});

async function start() {
  for (let attempt = 1; attempt <= 30; attempt++) {
    try {
      await initDb();
      app.listen(port, '0.0.0.0', () => console.log(`Bookstore API on ${port}`));
      return;
    } catch (err) {
      console.error(`Database initialization failed (attempt ${attempt}/30)`, err.code || err.message);
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
  }
  process.exit(1);
}

start();

import express from 'express';
import cors from 'cors';
import pg from 'pg';
import client from 'prom-client';

const app = express();
const port = Number(process.env.PORT || 3000);

function buildDatabaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const user = encodeURIComponent(process.env.POSTGRES_USER || 'bookstore');
  const pass = encodeURIComponent(process.env.POSTGRES_PASSWORD || 'change-me');
  const host = process.env.DB_HOST || 'postgres';
  const dbPort = process.env.DB_PORT || '5432';
  const dbName = process.env.DB_NAME || process.env.POSTGRES_DB || 'bookstore';
  return `postgresql://${user}:${pass}@${host}:${dbPort}/${dbName}`;
}

const pool = new pg.Pool({ connectionString: buildDatabaseUrl() });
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

async function initDb(retries = 15, delayMs = 2000) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      await pool.query(`CREATE TABLE IF NOT EXISTS books (
        id SERIAL PRIMARY KEY, title TEXT NOT NULL, author TEXT NOT NULL,
        price NUMERIC(10,2) NOT NULL DEFAULT 0, created_at TIMESTAMPTZ DEFAULT NOW()
      )`);
      const count = await pool.query('SELECT COUNT(*) FROM books');
      if (Number(count.rows[0].count) === 0) {
        await pool.query(`INSERT INTO books(title,author,price) VALUES
          ('The Kubernetes Book','Nigel Poulton',29.99),
          ('Designing Data-Intensive Applications','Martin Kleppmann',45.00),
          ('Site Reliability Engineering','Niall Richard Murphy',39.99)`);
      }
      return;
    } catch (err) {
      console.warn(`DB init attempt ${attempt}/${retries} failed: ${err.message}`);
      if (attempt === retries) throw err;
      await new Promise(resolve => setTimeout(resolve, delayMs));
    }
  }
}

app.get('/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok' });
  } catch (err) {
    res.status(503).json({ status: 'unhealthy', error: err.message });
  }
});

app.get('/api/books', async (_req, res, next) => {
  try {
    res.json((await pool.query('SELECT * FROM books ORDER BY id')).rows);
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

app.post('/api/orders', (req, res) => {
  res.status(201).json({
    message: 'Demo order accepted',
    bookIds: req.body.bookIds || [],
    orderId: `ORD-${Date.now()}`
  });
});

// Controlled 5xx endpoint for demonstrating Prometheus/Grafana 5xx alerting (Q2 Part C)
app.get('/api/simulate-error', (_req, res) => {
  res.status(500).json({ error: 'Simulated 500 internal server error for alerting test' });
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
  .then(() => app.listen(port, '0.0.0.0', () => console.log(`Bookstore API on ${port}`)))
  .catch(err => {
    console.error('Database initialization failed', err);
    process.exit(1);
  });

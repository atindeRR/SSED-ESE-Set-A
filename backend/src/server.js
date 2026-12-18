import express from 'express';
import cors from 'cors';
import pg from 'pg';
import client from 'prom-client';

const app = express();
const port = Number(process.env.PORT || 3000);

// Connection details come from the environment only (ConfigMap + Secret in Kubernetes).
// DATABASE_URL wins when provided; otherwise the DB_* variables are combined.
function buildConnectionString() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const host = process.env.DB_HOST || 'localhost';
  const dbPort = process.env.DB_PORT || '5432';
  const name = process.env.DB_NAME || 'bookstore';
  const user = process.env.DB_USER || 'bookstore';
  const password = process.env.DB_PASSWORD || '';
  return `postgresql://${encodeURIComponent(user)}:${encodeURIComponent(password)}@${host}:${dbPort}/${name}`;
}

const pool = new pg.Pool({ connectionString: buildConnectionString() });
pool.on('error', (err) => console.error('Unexpected PostgreSQL pool error', err));

app.use(cors());
app.use(express.json());

client.collectDefaultMetrics();
const httpRequests = new client.Counter({
  name: 'http_requests_total',
  help: 'Total HTTP requests',
  labelNames: ['method', 'route', 'status_code'],
});
const httpDuration = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'HTTP request duration in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.01, 0.05, 0.1, 0.3, 0.5, 1, 2, 5],
});
app.use((req, res, next) => {
  const startedAt = process.hrtime.bigint();
  res.on('finish', () => {
    const labels = {
      method: req.method,
      route: req.route?.path || req.path,
      status_code: String(res.statusCode),
    };
    const seconds = Number(process.hrtime.bigint() - startedAt) / 1e9;
    httpRequests.inc(labels);
    httpDuration.observe(labels, seconds);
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

// PostgreSQL may still be starting when the backend boots, so retry instead of crash-looping.
async function initDbWithRetry(attempts = 30, delayMs = 2000) {
  for (let i = 1; i <= attempts; i += 1) {
    try {
      await initDb();
      console.log('Database schema and seed data ready');
      return;
    } catch (err) {
      console.error(`Database init attempt ${i}/${attempts} failed: ${err.message}`);
      if (i === attempts) throw err;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

app.get('/health', (_req, res) => res.json({ status: 'ok' }));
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
app.post('/api/orders', (req, res) =>
  res.status(201).json({
    message: 'Demo order accepted',
    bookIds: req.body.bookIds || [],
    orderId: `ORD-${Date.now()}`,
  })
);
// Demo-only endpoint used to prove the "Bookstore High 5xx Error Rate" alert rule.
app.get('/api/test-error', (_req, res) =>
  res.status(500).json({ error: 'Simulated internal error for alerting demo' })
);
app.get('/metrics', async (_req, res) => {
  res.set('Content-Type', client.register.contentType);
  res.end(await client.register.metrics());
});
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

initDbWithRetry()
  .then(() =>
    app.listen(port, '0.0.0.0', () => console.log(`Bookstore API on ${port}`))
  )
  .catch((err) => {
    console.error('Database initialization failed', err);
    process.exit(1);
  });

// Clean shutdown so Kubernetes rollouts do not drop in-flight requests.
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => {
    console.log(`${signal} received, shutting down`);
    pool.end().finally(() => process.exit(0));
  });
}

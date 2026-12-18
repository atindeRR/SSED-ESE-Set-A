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
    host: process.env.DB_HOST || process.env.PGHOST || 'postgres',
    port: Number(process.env.DB_PORT || process.env.PGPORT || 5432),
    database: process.env.DB_NAME || process.env.PGDATABASE || process.env.POSTGRES_DB || 'bookstore',
    user: process.env.DB_USER || process.env.PGUSER || process.env.POSTGRES_USER || 'bookstore',
    password: process.env.DB_PASSWORD || process.env.PGPASSWORD || process.env.POSTGRES_PASSWORD,
  };
}

const pool = new pg.Pool(createPoolConfig());
pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL pool error:', err.message);
});

app.use(cors());
app.use(express.json());

client.collectDefaultMetrics();

const httpRequests = new client.Counter({
  name: 'http_requests_total',
  help: 'Total HTTP requests',
  labelNames: ['method', 'route', 'status_code'],
});

const httpRequestDuration = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'HTTP request duration in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
});

app.use((req, res, next) => {
  if (req.path === '/metrics') {
    return next();
  }
  const endTimer = httpRequestDuration.startTimer();
  res.on('finish', () => {
    const labels = {
      method: req.method,
      route: req.route?.path || req.path,
      status_code: String(res.statusCode),
    };
    httpRequests.inc(labels);
    endTimer(labels);
  });
  next();
});

async function initDb(retries = 10, delayMs = 3000) {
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
          ('Designing Data-Intensive Applications','Martin Kleppmann',45.00)`);
      }
      return;
    } catch (err) {
      console.error(`Database initialization attempt ${attempt}/${retries} failed:`, err.message);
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
    console.error('Health check failed:', err.message);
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

app.post('/api/books', async (req, res, next) => {
  try {
    const { title, author, price = 0 } = req.body;
    if (!title || !author) {
      return res.status(400).json({ error: 'title and author are required' });
    }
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
    orderId: `ORD-${Date.now()}`,
  });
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
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON payload' });
  }
  res.status(500).json({ error: 'Internal server error' });
});

let server;
initDb()
  .then(() => {
    server = app.listen(port, '0.0.0.0', () => console.log(`Bookstore API on ${port}`));
  })
  .catch((err) => {
    console.error('Database initialization failed', err);
    process.exit(1);
  });

function shutdown(signal) {
  console.log(`Received ${signal}, shutting down gracefully...`);
  if (server) {
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  } else {
    process.exit(0);
  }
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

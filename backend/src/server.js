import express from 'express';
import cors from 'cors';
import pg from 'pg';
import client from 'prom-client';

const app = express();
const port = Number(process.env.PORT || 3000);

function buildDatabaseUrl() {
  if (process.env.DATABASE_URL) {
    return process.env.DATABASE_URL;
  }
  const user = encodeURIComponent(process.env.POSTGRES_USER || 'bookstore');
  const password = encodeURIComponent(process.env.POSTGRES_PASSWORD || 'change-me');
  const host = process.env.DB_HOST || 'db';
  const dbPort = process.env.DB_PORT || '5432';
  const dbName = process.env.DB_NAME || process.env.POSTGRES_DB || 'bookstore';
  return `postgresql://${user}:${password}@${host}:${dbPort}/${dbName}`;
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
        id SERIAL PRIMARY KEY,
        title TEXT NOT NULL,
        author TEXT NOT NULL,
        price NUMERIC(10,2) NOT NULL DEFAULT 0,
        description TEXT NOT NULL DEFAULT 'University course textbook available at the Campus Bookstore.',
        isbn TEXT NOT NULL DEFAULT '978-0-00-000000-0',
        stock INTEGER NOT NULL DEFAULT 25,
        created_at TIMESTAMPTZ DEFAULT NOW()
      )`);
      await pool.query(`ALTER TABLE books ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT 'University course textbook available at the Campus Bookstore.'`);
      await pool.query(`ALTER TABLE books ADD COLUMN IF NOT EXISTS isbn TEXT NOT NULL DEFAULT '978-0-00-000000-0'`);
      await pool.query(`ALTER TABLE books ADD COLUMN IF NOT EXISTS stock INTEGER NOT NULL DEFAULT 25`);

      const count = await pool.query('SELECT COUNT(*) FROM books');
      if (Number(count.rows[0].count) === 0) {
        await pool.query(`INSERT INTO books(title, author, price, description, isbn, stock) VALUES
          ('The Kubernetes Book', 'Nigel Poulton', 29.99, 'A practical guide to container orchestration, pods, deployments, services, and production Kubernetes operations.', '978-1-91-658500-3', 42),
          ('Designing Data-Intensive Applications', 'Martin Kleppmann', 45.00, 'Foundational principles of reliable, scalable, and maintainable distributed data systems.', '978-1-44-937332-0', 18),
          ('Prometheus: Up & Running', 'Brian Brazil', 39.50, 'Infrastructure and application performance monitoring with Prometheus, PromQL, and Alertmanager.', '978-1-49-203414-8', 30),
          ('Docker Deep Dive', 'Nigel Poulton', 27.99, 'Zero-to-Docker walkthrough covering images, multi-stage builds, networking, and container security.', '978-1-91-658522-5', 35)`);
      }
      return;
    } catch (err) {
      console.warn(`Database connection attempt ${attempt}/${retries} failed: ${err.message}`);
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
    res.status(503).json({ status: 'error', database: 'disconnected', error: err.message });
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
    const bookId = Number(req.params.id);
    if (!Number.isInteger(bookId) || bookId <= 0) {
      return res.status(400).json({ error: 'Invalid book ID' });
    }
    const result = await pool.query('SELECT * FROM books WHERE id = $1', [bookId]);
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
    const { title, author, price = 0, description, isbn, stock } = req.body;
    if (!title || !author) {
      return res.status(400).json({ error: 'title and author are required' });
    }
    const result = await pool.query(
      `INSERT INTO books(title, author, price, description, isbn, stock)
       VALUES($1, $2, $3, COALESCE($4, 'University course textbook available at the Campus Bookstore.'), COALESCE($5, '978-0-00-000000-0'), COALESCE($6, 25))
       RETURNING *`,
      [title, author, price, description ?? null, isbn ?? null, stock ?? null]
    );
    res.status(201).json(result.rows[0]);
  } catch (e) {
    next(e);
  }
});

app.post('/api/orders', (req, res) => {
  if (req.body?.simulateError) {
    return res.status(500).json({ error: 'Simulated order processing failure' });
  }
  const bookIds = Array.isArray(req.body?.bookIds) ? req.body.bookIds : [];
  res.status(201).json({
    message: 'Demo order accepted',
    bookIds,
    orderId: `ORD-${Date.now()}`
  });
});

app.get('/api/simulate-error', (_req, res) => {
  res.status(500).json({ error: 'Simulated backend HTTP 500 for alert verification' });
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
  .then(() => {
    app.listen(port, '0.0.0.0', () => console.log(`Bookstore API on ${port}`));
  })
  .catch((err) => {
    console.error('Database initialization failed', err);
    process.exit(1);
  });

import express from 'express';
import cors from 'cors';
import pg from 'pg';
import { metricsMiddleware, metricsHandler } from './metrics.js';

const app = express();
const port = Number(process.env.PORT || 3000);

function buildPoolConfig() {
  if (process.env.DATABASE_URL) {
    return { connectionString: process.env.DATABASE_URL };
  }
  return {
    host: process.env.DB_HOST || process.env.PGHOST || 'localhost',
    port: Number(process.env.DB_PORT || process.env.PGPORT || 5432),
    database: process.env.DB_NAME || process.env.POSTGRES_DB || process.env.PGDATABASE || 'bookstore',
    user: process.env.DB_USER || process.env.POSTGRES_USER || process.env.PGUSER || 'bookstore',
    password: process.env.DB_PASSWORD || process.env.POSTGRES_PASSWORD || process.env.PGPASSWORD || '',
  };
}

const pool = new pg.Pool(buildPoolConfig());
pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL idle client error:', err.message);
});

app.use(cors());
app.use(express.json());
app.use(metricsMiddleware);

const SEED_BOOKS = [
  {
    title: 'The Kubernetes Book',
    author: 'Nigel Poulton',
    price: 29.99,
    category: 'Cloud & Kubernetes',
    isbn: '978-1916585003',
    stock: 15,
    description: 'A clear, practical guide to Kubernetes architecture, Pods, Deployments, Services, storage, and real-world cluster operations.',
  },
  {
    title: 'Designing Data-Intensive Applications',
    author: 'Martin Kleppmann',
    price: 45.00,
    category: 'Distributed Systems',
    isbn: '978-1449373320',
    stock: 10,
    description: 'Foundational principles behind reliable, scalable, and maintainable data systems, replication, partitioning, and consensus.',
  },
  {
    title: 'Site Reliability Engineering',
    author: 'Betsy Beyer, Chris Jones, Jennifer Petoff, Niall Murphy',
    price: 39.50,
    category: 'Observability & SRE',
    isbn: '978-1491929124',
    stock: 12,
    description: 'How Google runs production systems with SLIs, SLOs, monitoring, alerting, incident response, and automation.',
  },
  {
    title: 'Prometheus: Up & Running',
    author: 'Julien Pivotto, Brian Brazil',
    price: 36.00,
    category: 'Monitoring',
    isbn: '978-1098131142',
    stock: 18,
    description: 'Comprehensive guide to instrumentation, PromQL queries, exporters, Kubernetes service discovery, and alerting.',
  },
];

async function initDb(retries = 5, delayMs = 2000) {
  for (let attempt = 1; attempt <= retries; attempt += 1) {
    try {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS books (
          id SERIAL PRIMARY KEY,
          title TEXT NOT NULL,
          author TEXT NOT NULL,
          price NUMERIC(10,2) NOT NULL DEFAULT 0,
          description TEXT NOT NULL DEFAULT '',
          category TEXT NOT NULL DEFAULT 'General',
          isbn TEXT NOT NULL DEFAULT '',
          stock INTEGER NOT NULL DEFAULT 10,
          created_at TIMESTAMPTZ DEFAULT NOW()
        )
      `);

      await pool.query(`
        ALTER TABLE books
        ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT '',
        ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'General',
        ADD COLUMN IF NOT EXISTS isbn TEXT NOT NULL DEFAULT '',
        ADD COLUMN IF NOT EXISTS stock INTEGER NOT NULL DEFAULT 10
      `);

      await pool.query(`
        CREATE TABLE IF NOT EXISTS orders (
          id SERIAL PRIMARY KEY,
          order_code TEXT UNIQUE NOT NULL,
          customer_name TEXT NOT NULL DEFAULT 'Campus Student',
          total_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
          status TEXT NOT NULL DEFAULT 'CONFIRMED',
          created_at TIMESTAMPTZ DEFAULT NOW()
        )
      `);

      await pool.query(`
        CREATE TABLE IF NOT EXISTS order_items (
          id SERIAL PRIMARY KEY,
          order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
          book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE RESTRICT,
          quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
          unit_price NUMERIC(10,2) NOT NULL
        )
      `);

      const count = await pool.query('SELECT COUNT(*) FROM books');
      if (Number(count.rows[0].count) === 0) {
        for (const book of SEED_BOOKS) {
          await pool.query(
            `INSERT INTO books (title, author, price, description, category, isbn, stock)
             VALUES ($1, $2, $3, $4, $5, $6, $7)`,
            [book.title, book.author, book.price, book.description, book.category, book.isbn, book.stock]
          );
        }
      }
      return;
    } catch (err) {
      if (attempt === retries) throw err;
      console.warn(`Database init attempt ${attempt}/${retries} failed (${err.message}); retrying in ${delayMs}ms...`);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

app.get('/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected' });
  } catch (err) {
    console.error('Health check database error:', err.message);
    res.status(503).json({ status: 'error', database: 'disconnected' });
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
    res.json(result.rows[0]);
  } catch (e) {
    next(e);
  }
});

app.post('/api/books', async (req, res, next) => {
  try {
    const {
      title,
      author,
      price = 0,
      description = '',
      category = 'General',
      isbn = '',
      stock = 10,
    } = req.body;
    if (!title || !author) {
      return res.status(400).json({ error: 'title and author are required' });
    }
    const numericPrice = Number(price);
    if (!Number.isFinite(numericPrice) || numericPrice < 0) {
      return res.status(400).json({ error: 'price must be a non-negative number' });
    }
    const result = await pool.query(
      `INSERT INTO books (title, author, price, description, category, isbn, stock)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [title.trim(), author.trim(), numericPrice, description, category, isbn, Number(stock) || 10]
    );
    res.status(201).json(result.rows[0]);
  } catch (e) {
    next(e);
  }
});

app.get('/api/orders', async (_req, res, next) => {
  try {
    const result = await pool.query(`
      SELECT
        o.id,
        o.order_code AS "orderId",
        o.customer_name AS "customerName",
        o.total_amount::float8 AS "totalAmount",
        o.status,
        o.created_at AS "createdAt",
        COALESCE(
          json_agg(
            json_build_object(
              'bookId', oi.book_id,
              'title', b.title,
              'author', b.author,
              'quantity', oi.quantity,
              'unitPrice', oi.unit_price::float8
            )
            ORDER BY oi.id
          ) FILTER (WHERE oi.id IS NOT NULL),
          '[]'::json
        ) AS items
      FROM orders o
      LEFT JOIN order_items oi ON oi.order_id = o.id
      LEFT JOIN books b ON b.id = oi.book_id
      GROUP BY o.id
      ORDER BY o.created_at DESC, o.id DESC
    `);
    res.json(result.rows);
  } catch (e) {
    next(e);
  }
});

app.post('/api/orders', async (req, res, next) => {
  const rawBookIds = req.body?.bookIds;
  const customerName = String(req.body?.customerName || 'Campus Student').trim() || 'Campus Student';

  if (!Array.isArray(rawBookIds) || rawBookIds.length === 0) {
    return res.status(400).json({ error: 'bookIds must be a non-empty array of book IDs' });
  }

  const parsedIds = rawBookIds.map((id) => Number(id));
  if (parsedIds.some((id) => !Number.isInteger(id) || id <= 0)) {
    return res.status(400).json({ error: 'All bookIds must be positive integers' });
  }

  const quantityByBookId = new Map();
  for (const id of parsedIds) {
    quantityByBookId.set(id, (quantityByBookId.get(id) || 0) + 1);
  }
  const uniqueBookIds = [...quantityByBookId.keys()];

  const dbClient = await pool.connect();
  try {
    await dbClient.query('BEGIN');

    const booksResult = await dbClient.query(
      'SELECT id, title, author, price FROM books WHERE id = ANY($1::int[])',
      [uniqueBookIds]
    );

    if (booksResult.rows.length !== uniqueBookIds.length) {
      await dbClient.query('ROLLBACK');
      return res.status(404).json({ error: 'One or more requested books were not found' });
    }

    const bookMap = new Map(booksResult.rows.map((b) => [b.id, b]));
    let totalAmount = 0;
    const items = [];
    for (const [bookId, quantity] of quantityByBookId.entries()) {
      const book = bookMap.get(bookId);
      const unitPrice = Number(book.price);
      totalAmount += unitPrice * quantity;
      items.push({
        bookId,
        title: book.title,
        author: book.author,
        quantity,
        unitPrice,
      });
    }

    const orderCode = `ORD-${Date.now()}-${Math.floor(Math.random() * 1000).toString().padStart(3, '0')}`;
    const orderResult = await dbClient.query(
      `INSERT INTO orders (order_code, customer_name, total_amount, status)
       VALUES ($1, $2, $3, 'CONFIRMED')
       RETURNING id, order_code, customer_name, total_amount, status, created_at`,
      [orderCode, customerName, totalAmount.toFixed(2)]
    );
    const order = orderResult.rows[0];

    for (const item of items) {
      await dbClient.query(
        `INSERT INTO order_items (order_id, book_id, quantity, unit_price)
         VALUES ($1, $2, $3, $4)`,
        [order.id, item.bookId, item.quantity, item.unitPrice.toFixed(2)]
      );
    }

    await dbClient.query('COMMIT');

    res.status(201).json({
      message: 'Demo order accepted',
      orderId: order.order_code,
      id: order.id,
      bookIds: parsedIds,
      customerName: order.customer_name,
      totalAmount: Number(order.total_amount),
      status: order.status,
      createdAt: order.created_at,
      items,
    });
  } catch (e) {
    await dbClient.query('ROLLBACK').catch(() => {});
    next(e);
  } finally {
    dbClient.release();
  }
});

// Controlled 5xx endpoint for Prometheus/Grafana alerting verification
app.all('/api/debug/error', (_req, res) => {
  res.status(500).json({ error: 'Controlled simulated 500 error for monitoring verification' });
});

app.get('/metrics', metricsHandler);

app.use((_req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

app.use((err, _req, res, _next) => {
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON payload' });
  }
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

initDb()
  .then(() => app.listen(port, '0.0.0.0', () => console.log(`Bookstore API on ${port}`)))
  .catch((err) => {
    console.error('Database initialization failed', err);
    process.exit(1);
  });

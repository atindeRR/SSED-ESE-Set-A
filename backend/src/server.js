import pg from 'pg';
import { createApp } from './app.js';

const port = Number(process.env.PORT || 3000);
const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  connectionTimeoutMillis: 3000,
  query_timeout: 5000
});
pool.on('error', err => console.error('Unexpected database connection error', err));
let shuttingDown = false;
const app = createApp(pool, {
  enableDemoErrors: process.env.ENABLE_DEMO_ERRORS === 'true',
  isShuttingDown: () => shuttingDown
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

let server;
async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`${signal}: draining HTTP connections`);
  const deadline = setTimeout(() => process.exit(1), 10000);
  deadline.unref();
  try {
    if (server) await new Promise((resolve, reject) => server.close(err => err ? reject(err) : resolve()));
    await pool.end();
    clearTimeout(deadline);
  } catch (err) {
    console.error('Shutdown failed', err);
    process.exitCode = 1;
  }
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

initDb().then(() => {
  if (!shuttingDown) {
    server = app.listen(port, '0.0.0.0', () => console.log(`Bookstore API on ${port}`));
  }
}).catch(async err => {
  console.error('Database initialization failed', err);
  process.exitCode = 1;
  await shutdown('startup failure');
});

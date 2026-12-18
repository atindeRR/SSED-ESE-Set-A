import express from 'express';
import cors from 'cors';
import client from 'prom-client';

export function createApp(pool, { enableDemoErrors = false, isShuttingDown = () => false } = {}) {
  const app = express();
  const registry = new client.Registry();
  client.collectDefaultMetrics({ register: registry });
  const httpRequests = new client.Counter({
    name: 'http_requests_total', help: 'Total HTTP requests',
    labelNames: ['method', 'route', 'status_code'],
    registers: [registry]
  });

  app.use(cors());
  app.use((req, res, next) => {
    if (req.path !== '/metrics' && req.path !== '/health') {
      res.on('finish', () => httpRequests.inc({
        method: req.method, route: req.route?.path || 'unmatched', status_code: String(res.statusCode)
      }));
    }
    next();
  });
  app.use(express.json());

  app.get('/health', async (_req, res) => {
    if (isShuttingDown()) return res.status(503).json({ status: 'shutting_down' });
    try {
      await pool.query('SELECT 1');
      res.json({ status: 'ok', database: 'connected' });
    } catch {
      res.status(503).json({ status: 'unavailable', database: 'disconnected' });
    }
  });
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
  if (enableDemoErrors) {
    app.post('/api/demo/error', (_req, res) => {
      res.status(500).json({ error: 'Intentional demo error for alert verification' });
    });
  }
  app.get('/metrics', async (_req, res, next) => {
    try {
      res.set('Content-Type', registry.contentType);
      res.end(await registry.metrics());
    } catch (e) { next(e); }
  });
  app.use((err, _req, res, _next) => {
    console.error(err);
    const status = err.status >= 400 && err.status < 500 ? err.status : 500;
    res.status(status).json({ error: status === 500 ? 'Internal server error' : 'Invalid request' });
  });
  return app;
}

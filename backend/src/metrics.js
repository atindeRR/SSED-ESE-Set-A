import client from 'prom-client';

const register = new client.Registry();

client.collectDefaultMetrics({
  register,
  labels: { service: 'bookstore-backend' },
});

const appInfo = new client.Gauge({
  name: 'bookstore_app_info',
  help: 'Online Bookstore backend runtime metadata',
  labelNames: ['version', 'node_version'],
  registers: [register],
});
appInfo.set({ version: '1.0.0', node_version: process.version }, 1);

const httpRequestsTotal = new client.Counter({
  name: 'http_requests_total',
  help: 'Total number of HTTP requests processed',
  labelNames: ['method', 'route', 'status_code'],
  registers: [register],
});

const httpRequestDurationSeconds = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
  registers: [register],
});

function normalizeRoute(req) {
  if (req.route?.path) {
    return `${req.baseUrl || ''}${req.route.path}`;
  }
  if (req.path === '/health') return '/health';
  return 'unmatched';
}

export function metricsMiddleware(req, res, next) {
  if (req.path === '/metrics') {
    return next();
  }

  const startTime = process.hrtime.bigint();
  let recorded = false;

  const record = (aborted = false) => {
    if (recorded) return;
    recorded = true;

    const durationSeconds = Number(process.hrtime.bigint() - startTime) / 1e9;
    const statusCode = aborted && !res.writableEnded ? '499' : String(res.statusCode || 500);
    const labels = {
      method: req.method,
      route: normalizeRoute(req),
      status_code: statusCode,
    };

    httpRequestsTotal.inc(labels);
    httpRequestDurationSeconds.observe(labels, durationSeconds);
  };

  res.on('finish', () => record(false));
  res.on('close', () => {
    if (!res.writableFinished) {
      record(true);
    }
  });

  return next();
}

export async function metricsHandler(_req, res, next) {
  try {
    res.set('Content-Type', register.contentType);
    res.end(await register.metrics());
  } catch (err) {
    next(err);
  }
}

export { register, httpRequestsTotal, httpRequestDurationSeconds };

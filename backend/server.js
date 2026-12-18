
const express = require('express');
const cors = require('cors');
const path = require('path');
const { Pool } = require('pg');
const prom = require('prom-client');

const app = express();

app.use(cors());
app.use(express.json());

// PostgreSQL connection
const db = new Pool({
    host: process.env.DB_HOST || 'postgres',
    port: Number(process.env.DB_PORT || 5432),
    database: process.env.DB_NAME || 'bookstore',
    user: process.env.DB_USER || 'bookstore_user',
    password: process.env.DB_PASSWORD || 'bookstore_pass'
});

// Prometheus monitoring
const reg = new prom.Registry();

prom.collectDefaultMetrics({
    register: reg
});

const reqs = new prom.Counter({
    name: 'http_requests_total',
    help: 'Total HTTP requests',
    labelNames: ['method', 'route', 'status_code'],
    registers: [reg]
});

app.use((req, res, next) => {
    res.on('finish', () => {
        reqs.inc({
            method: req.method,
            route: req.route?.path || req.path,
            status_code: String(res.statusCode)
        });
    });
    next();
});

// Initialize database
async function init() {
    await db.query(`
        CREATE TABLE IF NOT EXISTS books (
            id SERIAL PRIMARY KEY,
            title TEXT,
            author TEXT,
            price NUMERIC(8,2),
            description TEXT
        );

        CREATE TABLE IF NOT EXISTS orders (
            id SERIAL PRIMARY KEY,
            book_id INT REFERENCES books(id),
            quantity INT,
            student_name TEXT,
            created_at TIMESTAMPTZ DEFAULT now()
        );
    `);

    const result = await db.query(
        'SELECT count(*)::int AS n FROM books'
    );

    if (result.rows[0].n === 0) {
        await db.query(`
            INSERT INTO books (title, author, price, description)
            VALUES
            ('The Pragmatic Programmer',
             'Andrew Hunt and David Thomas',
             499,
             'Software craftsmanship'),

            ('Clean Code',
             'Robert C. Martin',
             599,
             'Readable code principles'),

            ('Introduction to Algorithms',
             'Thomas H. Cormen et al.',
             899,
             'Algorithms textbook');
        `);
    }
}

// Health check
app.get('/health', async (req, res) => {
    try {
        await db.query('SELECT 1');

        res.json({
            status: 'ok',
            database: 'connected'
        });
    } catch (error) {
        res.status(503).json({
            status: 'error',
            database: 'disconnected'
        });
    }
});

// Get all books
app.get('/api/books', async (req, res, next) => {
    try {
        const result = await db.query(
            'SELECT * FROM books ORDER BY id'
        );

        res.json(result.rows);
    } catch (error) {
        next(error);
    }
});

// Place an order
app.post('/api/orders', async (req, res, next) => {
    try {
        const { bookId, quantity, studentName } = req.body;

        if (
            !Number.isInteger(+bookId) ||
            !Number.isInteger(+quantity) ||
            +quantity < 1 ||
            !String(studentName || '').trim()
        ) {
            return res.status(400).json({
                error: 'Valid bookId, quantity and studentName required'
            });
        }

        const book = await db.query(
            'SELECT id FROM books WHERE id = $1',
            [bookId]
        );

        if (!book.rowCount) {
            return res.status(404).json({
                error: 'Book not found'
            });
        }

        const order = await db.query(
            `INSERT INTO orders
             (book_id, quantity, student_name)
             VALUES ($1, $2, $3)
             RETURNING *`,
            [bookId, quantity, studentName.trim()]
        );

        res.status(201).json({
            message: 'Demo order placed',
            order: order.rows[0]
        });
    } catch (error) {
        next(error);
    }
});

// Prometheus metrics
app.get('/metrics', async (req, res) => {
    res.set('Content-Type', reg.contentType);
    res.end(await reg.metrics());
});

// Serve React frontend
app.use(express.static(path.join(__dirname, 'public')));

// React application fallback
app.get('*', (req, res) => {
    res.sendFile(
        path.join(__dirname, 'public', 'index.html')
    );
});

// Error handler
app.use((error, req, res, next) => {
    console.error(error);

    res.status(500).json({
        error: 'Internal server error'
    });
});

// Start application
init()
    .then(() => {
        app.listen(Number(process.env.PORT || 3000), () => {
            console.log('Bookstore application running on port 3000');
        });
    })
    .catch(error => {
        console.error('Application startup failed:', error);
        process.exit(1);
    });


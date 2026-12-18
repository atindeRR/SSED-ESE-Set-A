import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

const API_BASE = import.meta.env.VITE_API_URL ?? '';

function App() {
  const [books, setBooks] = useState([]);
  const [message, setMessage] = useState('Loading catalogue...');
  const [query, setQuery] = useState('');
  const [selectedBook, setSelectedBook] = useState(null);
  const [orderNotice, setOrderNotice] = useState(null);
  const [orderingId, setOrderingId] = useState(null);

  async function load() {
    try {
      const r = await fetch(`${API_BASE}/api/books`);
      if (!r.ok) throw new Error('API unavailable');
      setBooks(await r.json());
      setMessage('');
    } catch {
      setMessage('Could not load books. Check that the backend is running.');
    }
  }

  useEffect(() => {
    load();
  }, []);

  const filteredBooks = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return books;
    return books.filter(
      (b) =>
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q)
    );
  }, [books, query]);

  async function order(book) {
    try {
      setOrderingId(book.id);
      const r = await fetch(`${API_BASE}/api/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookIds: [book.id] }),
      });
      const data = await r.json();
      setOrderNotice({
        bookTitle: book.title,
        orderId: data.orderId,
        message: data.message,
      });
      setSelectedBook(null);
    } finally {
      setOrderingId(null);
    }
  }

  return (
    <main>
      <header className="hero">
        <div>
          <span className="badge">
            <span className="dot" />
            Online Bookstore · Kubernetes
          </span>
          <h1>
            Campus <span>Bookstore</span>
          </h1>
          <p>Browse curated engineering titles, inspect details, and place instant demo orders.</p>
        </div>
        <div className="hero-stats">
          <div className="stat-box">
            <strong>{books.length}</strong>
            <span>Books</span>
          </div>
          <div className="stat-box">
            <strong>24/7</strong>
            <span>K8s Ready</span>
          </div>
        </div>
      </header>

      <div className="toolbar">
        <input
          className="search-input"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by book title or author..."
          aria-label="Search books"
        />
      </div>

      {orderNotice && (
        <div className="order-banner" role="status">
          <span>
            <strong>{orderNotice.message}</strong> for <em>{orderNotice.bookTitle}</em> — Order ID:{' '}
            <code>{orderNotice.orderId}</code>
          </span>
          <button type="button" onClick={() => setOrderNotice(null)}>
            Dismiss
          </button>
        </div>
      )}

      {message && <p className="status-msg">{message}</p>}

      <section className="grid">
        {filteredBooks.map((b) => (
          <article className="card" key={b.id}>
            <div>
              <span className="card-id">BOOK #{b.id}</span>
              <h2>{b.title}</h2>
              <p className="author">by {b.author}</p>
            </div>
            <div>
              <div className="price-row">
                <span style={{ color: 'var(--muted)', fontSize: '13px' }}>Demo Price</span>
                <strong className="price">${Number(b.price).toFixed(2)}</strong>
              </div>
              <div className="actions">
                <button
                  type="button"
                  className="btn-primary"
                  disabled={orderingId === b.id}
                  onClick={() => order(b)}
                >
                  {orderingId === b.id ? 'Ordering...' : 'Place demo order'}
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setSelectedBook(b)}
                >
                  Details
                </button>
              </div>
            </div>
          </article>
        ))}
      </section>

      {selectedBook && (
        <div className="modal-backdrop" onClick={() => setSelectedBook(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <span className="card-id">BOOK #{selectedBook.id}</span>
            <h3>{selectedBook.title}</h3>
            <p>Author: {selectedBook.author}</p>
            <p>
              Price: <strong style={{ color: 'var(--yellow)' }}>${Number(selectedBook.price).toFixed(2)}</strong>
            </p>
            <p>
              Added:{' '}
              {selectedBook.created_at
                ? new Date(selectedBook.created_at).toLocaleString()
                : 'Starter Catalogue'}
            </p>
            <div className="modal-actions">
              <button
                type="button"
                className="btn-primary"
                onClick={() => order(selectedBook)}
              >
                Place demo order
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setSelectedBook(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <footer>
        <span>
          <strong>Campus Bookstore</strong> · React + Vite · Node.js API · PostgreSQL
        </span>
        <span>Monitored by Prometheus &amp; Grafana</span>
      </footer>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);

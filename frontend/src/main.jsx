import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

const API_BASE = import.meta.env.VITE_API_URL ?? '';

function App() {
  const [books, setBooks] = useState([]);
  const [selectedBook, setSelectedBook] = useState(null);
  const [message, setMessage] = useState('Loading catalogue...');
  const [orderNotice, setOrderNotice] = useState(null);
  const [busyId, setBusyId] = useState(null);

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

  async function viewDetails(book) {
    try {
      const r = await fetch(`${API_BASE}/api/books/${book.id}`);
      if (!r.ok) throw new Error('Failed to load book details');
      setSelectedBook(await r.json());
    } catch {
      setSelectedBook(book);
    }
  }

  async function order(book) {
    setBusyId(book.id);
    setOrderNotice(null);
    try {
      const r = await fetch(`${API_BASE}/api/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookIds: [book.id] })
      });
      const data = await r.json();
      if (!r.ok) {
        throw new Error(data.error || 'Order failed');
      }
      setOrderNotice({
        type: 'success',
        text: `${data.message} — Order ID: ${data.orderId} (${book.title}, $${Number(book.price).toFixed(2)})`
      });
    } catch (err) {
      setOrderNotice({
        type: 'error',
        text: err.message || 'Could not place demo order.'
      });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <main>
      <header>
        <h1>Campus Bookstore</h1>
        <p>Browse course books, inspect details, and place demo orders</p>
      </header>

      {orderNotice && (
        <div className={`notice ${orderNotice.type}`} role="status">
          <span>{orderNotice.text}</span>
          <button className="ghost" onClick={() => setOrderNotice(null)} aria-label="Dismiss notification">
            Dismiss
          </button>
        </div>
      )}

      {message && <p className="status">{message}</p>}

      {selectedBook && (
        <section className="detail-card" aria-label="Book details">
          <div className="detail-header">
            <div>
              <h2>{selectedBook.title}</h2>
              <p className="author">by {selectedBook.author}</p>
            </div>
            <button className="ghost" onClick={() => setSelectedBook(null)}>
              Close
            </button>
          </div>
          <p className="description">
            {selectedBook.description || 'No description available for this title.'}
          </p>
          <div className="detail-actions">
            <strong>${Number(selectedBook.price).toFixed(2)}</strong>
            <button disabled={busyId === selectedBook.id} onClick={() => order(selectedBook)}>
              {busyId === selectedBook.id ? 'Placing order...' : 'Place demo order'}
            </button>
          </div>
        </section>
      )}

      <section className="grid">
        {books.map((b) => (
          <article key={b.id}>
            <h2>{b.title}</h2>
            <p className="author">by {b.author}</p>
            <strong className="price">${Number(b.price).toFixed(2)}</strong>
            <div className="actions">
              <button className="secondary" onClick={() => viewDetails(b)}>
                View details
              </button>
              <button disabled={busyId === b.id} onClick={() => order(b)}>
                {busyId === b.id ? 'Ordering...' : 'Place demo order'}
              </button>
            </div>
          </article>
        ))}
      </section>

      <footer>React frontend · Node.js/Express API · PostgreSQL · Prometheus &amp; Grafana</footer>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);

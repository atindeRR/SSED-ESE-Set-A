import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

const API_BASE = import.meta.env.VITE_API_URL ?? '';

function App() {
  const [books, setBooks] = useState([]);
  const [message, setMessage] = useState('Loading catalogue...');
  const [orderStatus, setOrderStatus] = useState(null);
  const [orderingId, setOrderingId] = useState(null);

  async function load() {
    try {
      const r = await fetch(`${API_BASE}/api/books`);
      if (!r.ok) throw new Error(`API unavailable (${r.status})`);
      setBooks(await r.json());
      setMessage('');
    } catch {
      setMessage('Could not load books. Check that the backend is running.');
    }
  }

  useEffect(() => { load(); }, []);

  async function order(book) {
    setOrderingId(book.id);
    setOrderStatus(null);
    try {
      const r = await fetch(`${API_BASE}/api/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookIds: [book.id] })
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) {
        throw new Error(data.error || `Order failed (${r.status})`);
      }
      setOrderStatus({
        type: 'success',
        text: `${data.message}: ${book.title} (Order ID: ${data.orderId}, Total: $${Number(data.totalAmount ?? book.price).toFixed(2)})`
      });
    } catch (err) {
      setOrderStatus({
        type: 'error',
        text: err.message || 'Could not place demo order.'
      });
    } finally {
      setOrderingId(null);
    }
  }

  return (
    <main>
      <header>
        <h1>Campus Bookstore</h1>
        <p>Explore the starter catalogue</p>
      </header>
      {message && <p className="notice">{message}</p>}
      {orderStatus && (
        <p className={`status ${orderStatus.type}`} role="status">
          {orderStatus.text}
        </p>
      )}
      <section className="grid">
        {books.map((b) => (
          <article key={b.id}>
            <h2>{b.title}</h2>
            <p>by {b.author}</p>
            <strong>${Number(b.price).toFixed(2)}</strong>
            <button onClick={() => order(b)} disabled={orderingId === b.id}>
              {orderingId === b.id ? 'Placing order...' : 'Place demo order'}
            </button>
          </article>
        ))}
      </section>
      <footer>React frontend · Node API · PostgreSQL</footer>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);

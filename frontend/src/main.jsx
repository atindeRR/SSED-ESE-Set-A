import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

const API_BASE = import.meta.env.VITE_API_URL !== undefined ? import.meta.env.VITE_API_URL : '';

function App() {
  const [books, setBooks] = useState([]);
  const [message, setMessage] = useState('Loading catalogue...');
  const [orderBanner, setOrderBanner] = useState('');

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

  async function order(book) {
    try {
      const r = await fetch(`${API_BASE}/api/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookIds: [book.id] })
      });
      if (!r.ok) throw new Error('Order request failed');
      const data = await r.json();
      setOrderBanner(`${data.message} — ${book.title} (Order ID: ${data.orderId})`);
    } catch {
      setOrderBanner('Failed to place demo order. Please try again.');
    }
  }

  return (
    <main>
      <header>
        <h1>Campus Bookstore</h1>
        <p>Online Bookstore — React Frontend, Node.js/Express API &amp; PostgreSQL</p>
      </header>
      {message && <p>{message}</p>}
      {orderBanner && (
        <div role="status" style={{ marginTop: 16, padding: '12px 16px', borderRadius: 8, background: '#dcfce7', color: '#166534', border: '1px solid #86efac' }}>
          {orderBanner}
        </div>
      )}
      <section className="grid">
        {books.map(b => (
          <article key={b.id}>
            <h2>{b.title}</h2>
            <p>by {b.author}</p>
            <strong>${Number(b.price).toFixed(2)}</strong>
            <button onClick={() => order(b)}>Place demo order</button>
          </article>
        ))}
      </section>
      <footer>React frontend · Node API · PostgreSQL · Kubernetes &amp; Prometheus/Grafana</footer>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);

import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

const API_BASE = import.meta.env.VITE_API_URL ?? '';

function App() {
  const [books, setBooks] = useState([]);
  const [message, setMessage] = useState('Loading catalogue...');
  const [orderStatus, setOrderStatus] = useState('');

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

  useEffect(() => { load(); }, []);

  async function order(book) {
    try {
      const r = await fetch(`${API_BASE}/api/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookIds: [book.id] })
      });
      if (!r.ok) throw new Error('Order failed');
      const data = await r.json();
      setOrderStatus(`${data.message} (Order ID: ${data.orderId} for "${book.title}")`);
      alert(`${data.message} (${data.orderId})`);
    } catch {
      setOrderStatus('Failed to place demo order.');
    }
  }

  return (
    <main>
      <header>
        <h1>Campus Bookstore</h1>
        <p>Explore the starter catalogue</p>
      </header>
      {message && <p>{message}</p>}
      {orderStatus && (
        <p data-testid="order-status" style={{ padding: '12px 16px', background: '#ecfdf5', color: '#065f46', borderRadius: '8px', border: '1px solid #a7f3d0', marginTop: '16px' }}>
          {orderStatus}
        </p>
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
      <footer>React frontend · Node API · PostgreSQL</footer>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);

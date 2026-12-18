import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

// Empty by default so the browser calls the same origin and nginx (or the Ingress)
// proxies /api to the backend Service. Override with VITE_API_URL only for local dev.
const API_BASE = import.meta.env.VITE_API_URL || '';

function App() {
  const [books, setBooks] = useState([]);
  const [message, setMessage] = useState('Loading catalogue...');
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
        body: JSON.stringify({ bookIds: [book.id] }),
      });
      const data = await r.json();
      alert(`${data.message} (order ${data.orderId})`);
    } catch {
      alert('Order could not be placed. Check that the backend is running.');
    }
  }
  return (
    <main>
      <header>
        <h1>Campus Bookstore</h1>
        <p>Explore the starter catalogue</p>
      </header>
      {message && <p>{message}</p>}
      <section className="grid">
        {books.map((b) => (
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

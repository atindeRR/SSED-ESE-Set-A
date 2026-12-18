import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

// Same-origin by default: Nginx proxies /api to the backend Service.
// Set VITE_API_URL at build time only to call a different API host.
const API = import.meta.env.VITE_API_URL ?? '';

function App() {
  const [books, setBooks] = useState([]);
  const [message, setMessage] = useState('Loading catalogue...');
  const [lastOrder, setLastOrder] = useState(null);

  async function load() {
    try {
      const r = await fetch(`${API}/api/books`);
      if (!r.ok) throw new Error('API unavailable');
      setBooks(await r.json()); setMessage('');
    } catch { setMessage('Could not load books. Check that the backend is running.'); }
  }
  useEffect(() => { load(); }, []);

  async function order(book) {
    try {
      const r = await fetch(`${API}/api/orders`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookIds: [book.id] })
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || 'Order failed');
      setLastOrder({ ...data, title: book.title, status: r.status });
    } catch (e) { setLastOrder({ error: e.message }); }
  }

  return <main><header><h1>Campus Bookstore</h1><p>Explore the starter catalogue</p></header>
    {message && <p>{message}</p>}
    {lastOrder && (lastOrder.error
      ? <p className="order error">Order failed: {lastOrder.error}</p>
      : <p className="order" data-testid="order-result">HTTP {lastOrder.status} · {lastOrder.message} · <b>{lastOrder.orderId}</b> for “{lastOrder.title}”</p>)}
    <section className="grid">{books.map(b =>
      <article key={b.id}><h2>{b.title}</h2><p>by {b.author}</p>
        <strong>${Number(b.price).toFixed(2)}</strong>
        <button onClick={() => order(b)}>Place demo order</button></article>)}</section>
    <footer>React frontend · Node API · PostgreSQL · {books.length} books in catalogue</footer></main>;
}
createRoot(document.getElementById('root')).render(<App />);

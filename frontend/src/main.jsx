import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

// Empty VITE_API_URL => same-origin requests (/api/...), proxied by Nginx to the backend Service.
const API = import.meta.env.VITE_API_URL ?? '';

function App() {
  const [books, setBooks] = useState([]);
  const [message, setMessage] = useState('Loading catalogue...');
  const [selected, setSelected] = useState(null);
  const [orderResult, setOrderResult] = useState(null);

  async function load() {
    try {
      const r = await fetch(`${API}/api/books`);
      if (!r.ok) throw new Error('API unavailable');
      setBooks(await r.json()); setMessage('');
    } catch { setMessage('Could not load books. Check that the backend is running.'); }
  }
  useEffect(() => { load(); }, []);

  async function showDetails(book) {
    const r = await fetch(`${API}/api/books/${book.id}`);
    setSelected(r.ok ? await r.json() : book);
  }

  async function order(book) {
    try {
      const r = await fetch(`${API}/api/orders`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookIds: [book.id] })
      });
      const data = await r.json();
      setOrderResult({ ok: r.ok, status: r.status, book: book.title, ...data });
    } catch {
      setOrderResult({ ok: false, message: 'Order failed: backend unreachable', book: book.title });
    }
  }

  return <main>
    <header><h1>Campus Bookstore</h1><p>Explore the starter catalogue</p></header>
    {orderResult && <div className={`notice ${orderResult.ok ? 'ok' : 'err'}`} data-testid="order-result">
      <strong>{orderResult.message}</strong>
      {orderResult.orderId && <span> · Order ID <code>{orderResult.orderId}</code> · HTTP {orderResult.status}</span>}
      <span> · Book: {orderResult.book}</span>
    </div>}
    {message && <p>{message}</p>}
    <section className="grid">{books.map(b =>
      <article key={b.id} className={selected?.id === b.id ? 'active' : ''}>
        <h2>{b.title}</h2><p>by {b.author}</p>
        <strong>${Number(b.price).toFixed(2)}</strong>
        <div className="actions">
          <button className="secondary" onClick={() => showDetails(b)}>View details</button>
          <button onClick={() => order(b)}>Place demo order</button>
        </div>
      </article>)}
    </section>
    {selected && <section className="details" data-testid="book-details">
      <h3>Book details</h3>
      <dl>
        <dt>ID</dt><dd>{selected.id}</dd>
        <dt>Title</dt><dd>{selected.title}</dd>
        <dt>Author</dt><dd>{selected.author}</dd>
        <dt>Price</dt><dd>${Number(selected.price).toFixed(2)}</dd>
        <dt>Added</dt><dd>{selected.created_at ? new Date(selected.created_at).toLocaleString() : '-'}</dd>
      </dl>
    </section>}
    <footer>React frontend · Node API · PostgreSQL · served from Kubernetes namespace <code>bookstore</code></footer>
  </main>;
}
createRoot(document.getElementById('root')).render(<App />);

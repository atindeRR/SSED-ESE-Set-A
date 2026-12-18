import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

const API_BASE = import.meta.env.VITE_API_URL ?? '';

function App() {
  const [books, setBooks] = useState([]);
  const [message, setMessage] = useState('Loading catalogue...');
  const [orderStatus, setOrderStatus] = useState(null);

  async function load() {
    try {
      const r = await fetch(`${API_BASE}/api/books`);
      if (!r.ok) throw new Error('API unavailable');
      setBooks(await r.json()); setMessage('');
    } catch { setMessage('Could not load books. Check that the backend is running.'); }
  }
  useEffect(() => { load(); }, []);

  async function order(book) {
    try {
      const r = await fetch(`${API_BASE}/api/orders`, {
        method: 'POST', headers: {'Content-Type':'application/json'},
        body: JSON.stringify({bookIds:[book.id]})
      });
      if (!r.ok) throw new Error(`Order failed (${r.status})`);
      const data = await r.json();
      setOrderStatus(`${data.message} — "${book.title}" (Order ID: ${data.orderId})`);
    } catch (err) {
      setOrderStatus(`Order error: ${err.message}`);
    }
  }
  return <main><header><h1>Campus Bookstore</h1><p>Explore the starter catalogue</p></header>
    {message && <p>{message}</p>}
    {orderStatus && <p role="status" style={{padding:'0.75rem 1rem',background:'#ecfdf5',border:'1px solid #10b981',borderRadius:'8px',color:'#065f46',marginBottom:'1rem'}}>{orderStatus}</p>}
    <section className="grid">{books.map(b =>
      <article key={b.id}><h2>{b.title}</h2><p>by {b.author}</p>
        <strong>${Number(b.price).toFixed(2)}</strong>
        <button onClick={() => order(b)}>Place demo order</button></article>)}</section>
    <footer>React frontend · Node API · PostgreSQL</footer></main>;
}
createRoot(document.getElementById('root')).render(<App />);

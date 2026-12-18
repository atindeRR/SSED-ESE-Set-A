import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

// Empty VITE_API_URL (set in the Dockerfile) = same-origin calls, so nginx can proxy /api to the backend.
// '??' keeps an empty string; '||' would have fallen back to localhost and broken the app in Kubernetes.
const API = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

function App() {
  const [books, setBooks] = useState([]);
  const [message, setMessage] = useState('Loading catalogue...');
  async function load() {
    try {
      const r = await fetch(`${API}/api/books`);
      if (!r.ok) throw new Error('API unavailable');
      setBooks(await r.json()); setMessage('');
    } catch { setMessage('Could not load books. Check that the backend is running.'); }
  }
  useEffect(() => { load(); }, []);
  async function order(book) {
    const r = await fetch(`${API}/api/orders`, {
      method: 'POST', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({bookIds:[book.id]})
    });
    const data = await r.json(); alert(data.message);
  }
  return <main><header><h1>Campus Bookstore</h1><p>Explore the starter catalogue</p></header>
    {message && <p>{message}</p>}<section className="grid">{books.map(b =>
      <article key={b.id}><h2>{b.title}</h2><p>by {b.author}</p>
        <strong>${Number(b.price).toFixed(2)}</strong>
        <button onClick={() => order(b)}>Place demo order</button></article>)}</section>
    <footer>React frontend · Node API · PostgreSQL</footer></main>;
}
createRoot(document.getElementById('root')).render(<App />);

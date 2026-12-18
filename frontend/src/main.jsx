import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

const API_URL = import.meta.env.VITE_API_URL ?? '';

function App() {
  const [books, setBooks] = useState([]);
  const [selectedBook, setSelectedBook] = useState(null);
  const [message, setMessage] = useState('Loading catalogue...');
  const [orderNotice, setOrderNotice] = useState('');

  async function load() {
    try {
      const r = await fetch(`${API_URL}/api/books`);
      if (!r.ok) throw new Error('API unavailable');
      setBooks(await r.json());
      setMessage('');
    } catch {
      setMessage('Could not load books. Check that the backend is running.');
    }
  }

  useEffect(() => { load(); }, []);

  async function viewDetails(book) {
    try {
      const r = await fetch(`${API_URL}/api/books/${book.id}`);
      if (!r.ok) throw new Error('Failed to load details');
      setSelectedBook(await r.json());
    } catch {
      setSelectedBook(book);
    }
  }

  async function order(book) {
    try {
      const r = await fetch(`${API_URL}/api/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookIds: [book.id] })
      });
      if (!r.ok) throw new Error('Order request failed');
      const data = await r.json();
      setOrderNotice(`${data.message} — Order ID: ${data.orderId} (${book.title})`);
    } catch {
      setOrderNotice('Failed to place demo order.');
    }
  }

  return (
    <main>
      <header>
        <h1>Campus Bookstore</h1>
        <p>Explore the starter catalogue</p>
      </header>

      {message && <p className="notice">{message}</p>}
      {orderNotice && <p className="notice success">{orderNotice}</p>}

      {selectedBook && (
        <section className="details">
          <div>
            <h3>{selectedBook.title}</h3>
            <p>Author: {selectedBook.author} · Price: ${Number(selectedBook.price).toFixed(2)} · ID: #{selectedBook.id}</p>
          </div>
          <button className="secondary" onClick={() => setSelectedBook(null)}>Close</button>
        </section>
      )}

      <section className="grid">
        {books.map(b => (
          <article key={b.id}>
            <h2>{b.title}</h2>
            <p>by {b.author}</p>
            <strong>${Number(b.price).toFixed(2)}</strong>
            <div className="actions">
              <button onClick={() => order(b)}>Place demo order</button>
              <button className="secondary" onClick={() => viewDetails(b)}>Details</button>
            </div>
          </article>
        ))}
      </section>

      <footer>React frontend · Node API · PostgreSQL</footer>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);

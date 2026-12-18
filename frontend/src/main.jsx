import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

const API_BASE = import.meta.env.VITE_API_URL ?? '';

function App() {
  const [books, setBooks] = useState([]);
  const [selectedBook, setSelectedBook] = useState(null);
  const [orderBanner, setOrderBanner] = useState(null);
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

  useEffect(() => {
    load();
  }, []);

  async function viewDetails(book) {
    try {
      const r = await fetch(`${API_BASE}/api/books/${book.id}`);
      if (!r.ok) throw new Error('Failed to fetch book details');
      setSelectedBook(await r.json());
    } catch {
      setSelectedBook(book);
    }
  }

  async function order(book) {
    try {
      const r = await fetch(`${API_BASE}/api/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookIds: [book.id] })
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || 'Order failed');
      setOrderBanner({
        type: 'success',
        text: `${data.message} — Order ID: ${data.orderId} (${book.title})`
      });
    } catch (err) {
      setOrderBanner({
        type: 'error',
        text: err.message || 'Could not place demo order.'
      });
    }
  }

  return (
    <main>
      <header>
        <h1>Campus Bookstore</h1>
        <p>Browse books, inspect details, and place demo orders</p>
      </header>

      {orderBanner && (
        <div className={`banner ${orderBanner.type}`} role="status">
          <span>{orderBanner.text}</span>
          <button className="close-btn" onClick={() => setOrderBanner(null)}>Dismiss</button>
        </div>
      )}

      {message && <p className="status-msg">{message}</p>}

      {selectedBook && (
        <section className="details-card">
          <div className="details-header">
            <h2>{selectedBook.title}</h2>
            <button className="secondary-btn" onClick={() => setSelectedBook(null)}>Close</button>
          </div>
          <p className="author">Author: {selectedBook.author}</p>
          <p>{selectedBook.description || 'No description available.'}</p>
          <div className="details-footer">
            <strong>${Number(selectedBook.price).toFixed(2)}</strong>
            <button onClick={() => order(selectedBook)}>Place demo order</button>
          </div>
        </section>
      )}

      <section className="grid">
        {books.map((b) => (
          <article key={b.id}>
            <h2>{b.title}</h2>
            <p className="author">by {b.author}</p>
            <strong>${Number(b.price).toFixed(2)}</strong>
            <div className="actions">
              <button className="secondary-btn" onClick={() => viewDetails(b)}>View details</button>
              <button onClick={() => order(b)}>Place demo order</button>
            </div>
          </article>
        ))}
      </section>

      <footer>React frontend · Node.js API · PostgreSQL</footer>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);

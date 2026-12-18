import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

// Use same-origin relative API requests by default so Nginx/Ingress proxies to the backend Service
const API_BASE = import.meta.env.VITE_API_URL ?? '';

function App() {
  const [books, setBooks] = useState([]);
  const [selectedBook, setSelectedBook] = useState(null);
  const [message, setMessage] = useState('Loading catalogue...');
  const [orderConfirmation, setOrderConfirmation] = useState(null);
  const [orderError, setOrderError] = useState('');

  async function load() {
    try {
      const r = await fetch(`${API_BASE}/api/books`);
      if (!r.ok) throw new Error('API unavailable');
      const data = await r.json();
      setBooks(data);
      setMessage('');
    } catch {
      setMessage('Could not load books. Check that the backend is running.');
    }
  }

  useEffect(() => { load(); }, []);

  async function order(book) {
    setOrderError('');
    try {
      const r = await fetch(`${API_BASE}/api/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookIds: [book.id] })
      });
      if (!r.ok) throw new Error('Order request failed');
      const data = await r.json();
      setOrderConfirmation({
        orderId: data.orderId,
        message: data.message,
        bookTitle: book.title,
        bookIds: data.bookIds
      });
    } catch {
      setOrderError('Failed to place demo order. Please retry.');
    }
  }

  return (
    <main>
      <header>
        <h1>Campus Bookstore</h1>
        <p>Explore the starter catalogue and place a demo order</p>
      </header>

      {orderConfirmation && (
        <section className="banner success" role="status" aria-live="polite">
          <strong>{orderConfirmation.message}!</strong>
          <span> Order ID: <code>{orderConfirmation.orderId}</code> · Book: {orderConfirmation.bookTitle} (ID: {orderConfirmation.bookIds.join(', ')})</span>
        </section>
      )}

      {orderError && (
        <section className="banner error" role="alert">
          {orderError}
        </section>
      )}

      {message && <p className="status-msg">{message}</p>}

      <section className="grid">
        {books.map((b) => (
          <article key={b.id}>
            <span className="badge">Book #{b.id}</span>
            <h2>{b.title}</h2>
            <p>by {b.author}</p>
            <strong>${Number(b.price).toFixed(2)}</strong>
            <div className="actions">
              <button onClick={() => order(b)}>Place demo order</button>
              <button className="secondary" onClick={() => setSelectedBook(selectedBook?.id === b.id ? null : b)}>
                {selectedBook?.id === b.id ? 'Hide details' : 'View details'}
              </button>
            </div>
          </article>
        ))}
      </section>

      {selectedBook && (
        <section className="details-card">
          <h3>Book Details — #{selectedBook.id}</h3>
          <p><strong>Title:</strong> {selectedBook.title}</p>
          <p><strong>Author:</strong> {selectedBook.author}</p>
          <p><strong>Price:</strong> ${Number(selectedBook.price).toFixed(2)}</p>
          {selectedBook.created_at && (
            <p><strong>Catalogued At:</strong> {new Date(selectedBook.created_at).toLocaleString()}</p>
          )}
        </section>
      )}

      <footer>React frontend · Node API · PostgreSQL</footer>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);

import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

const API_BASE = import.meta.env.VITE_API_URL || '';

function App() {
  const [books, setBooks] = useState([]);
  const [message, setMessage] = useState('Loading catalogue...');
  const [selectedBook, setSelectedBook] = useState(null);
  const [orderNotice, setOrderNotice] = useState(null);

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

  async function viewDetails(bookId) {
    try {
      const r = await fetch(`${API_BASE}/api/books/${bookId}`);
      if (!r.ok) throw new Error('Unable to load book details');
      setSelectedBook(await r.json());
    } catch {
      setOrderNotice({ type: 'error', text: 'Failed to fetch book details.' });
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
      setOrderNotice({
        type: 'success',
        text: `${data.message} for "${book.title}" (Order ID: ${data.orderId})`
      });
    } catch (err) {
      setOrderNotice({ type: 'error', text: err.message });
    }
  }

  return (
    <main>
      <header>
        <h1>Campus Bookstore</h1>
        <p>Browse course textbooks, inspect details, and place demo orders</p>
      </header>

      {orderNotice && (
        <div className={`notice ${orderNotice.type}`} role="status">
          <span>{orderNotice.text}</span>
          <button className="close-btn" onClick={() => setOrderNotice(null)}>Dismiss</button>
        </div>
      )}

      {message && <p className="status-msg">{message}</p>}

      <section className="grid">
        {books.map((b) => (
          <article key={b.id}>
            <h2>{b.title}</h2>
            <p className="author">by {b.author}</p>
            <strong className="price">${Number(b.price).toFixed(2)}</strong>
            <div className="actions">
              <button className="secondary" onClick={() => viewDetails(b.id)}>View details</button>
              <button onClick={() => order(b)}>Place demo order</button>
            </div>
          </article>
        ))}
      </section>

      {selectedBook && (
        <section className="details-card" aria-label="Book details">
          <div className="details-header">
            <h2>{selectedBook.title}</h2>
            <button className="secondary" onClick={() => setSelectedBook(null)}>Close</button>
          </div>
          <p><strong>Author:</strong> {selectedBook.author}</p>
          <p><strong>ISBN:</strong> {selectedBook.isbn}</p>
          <p><strong>Price:</strong> ${Number(selectedBook.price).toFixed(2)}</p>
          <p><strong>In Stock:</strong> {selectedBook.stock} copies</p>
          <p>{selectedBook.description}</p>
          <button onClick={() => order(selectedBook)}>Order this book</button>
        </section>
      )}

      <footer>React frontend · Node.js/Express API · PostgreSQL · Kubernetes &amp; Prometheus</footer>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);

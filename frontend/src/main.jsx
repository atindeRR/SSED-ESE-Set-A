import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

const API_BASE = import.meta.env.VITE_API_URL || '';

function App() {
  const [books, setBooks] = useState([]);
  const [orders, setOrders] = useState([]);
  const [selectedBook, setSelectedBook] = useState(null);
  const [orderConfirmation, setOrderConfirmation] = useState(null);
  const [message, setMessage] = useState('Loading catalogue...');

  async function load() {
    try {
      const [booksRes, ordersRes] = await Promise.all([
        fetch(`${API_BASE}/api/books`),
        fetch(`${API_BASE}/api/orders`)
      ]);
      if (!booksRes.ok) throw new Error('API unavailable');
      const booksData = await booksRes.json();
      setBooks(booksData);
      if (ordersRes.ok) {
        setOrders(await ordersRes.json());
      }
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
      if (r.ok) {
        setSelectedBook(await r.json());
        return;
      }
    } catch {
      // Fallback to in-memory book if single-item fetch fails
    }
    setSelectedBook(book);
  }

  async function order(book) {
    setOrderConfirmation(null);
    const r = await fetch(`${API_BASE}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bookIds: [book.id], customerName: 'Prince (CSE-AI)' })
    });
    const data = await r.json();
    if (r.ok) {
      setOrderConfirmation({
        orderId: data.orderId,
        bookTitle: book.title,
        totalPrice: data.totalPrice
      });
      load();
    } else {
      setMessage(data.error || 'Failed to place order.');
    }
  }

  return (
    <main>
      <header>
        <h1>Campus Online Bookstore</h1>
        <p>Browse technical books, inspect details, and place demo orders</p>
      </header>

      {message && <p className="status-msg">{message}</p>}

      {orderConfirmation && (
        <section className="banner success" role="status">
          <strong>Order Confirmed!</strong> Order ID: <code>{orderConfirmation.orderId}</code> &mdash;{' '}
          {orderConfirmation.bookTitle} (${Number(orderConfirmation.totalPrice).toFixed(2)})
        </section>
      )}

      {selectedBook && (
        <section className="details-card">
          <div className="details-header">
            <div>
              <span className="badge">Book Details #{selectedBook.id}</span>
              <h2>{selectedBook.title}</h2>
              <p className="author">by {selectedBook.author}</p>
            </div>
            <button className="secondary" onClick={() => setSelectedBook(null)}>
              Close
            </button>
          </div>
          <p className="description">
            {selectedBook.description || 'Essential computer science and cloud-native engineering reference.'}
          </p>
          <div className="details-actions">
            <strong className="price">${Number(selectedBook.price).toFixed(2)}</strong>
            <button onClick={() => order(selectedBook)}>Place demo order</button>
          </div>
        </section>
      )}

      <section className="grid">
        {books.map((b) => (
          <article key={b.id}>
            <h2>{b.title}</h2>
            <p className="author">by {b.author}</p>
            <strong className="price">${Number(b.price).toFixed(2)}</strong>
            <div className="card-actions">
              <button className="secondary" onClick={() => viewDetails(b)}>
                View details
              </button>
              <button onClick={() => order(b)}>Place demo order</button>
            </div>
          </article>
        ))}
      </section>

      {orders.length > 0 && (
        <section className="orders-section">
          <h3>Recent Demo Orders (PostgreSQL Persisted)</h3>
          <div className="orders-list">
            {orders.slice(0, 5).map((o) => (
              <div key={o.id} className="order-item">
                <code>{o.order_code}</code>
                <span>Book IDs: {JSON.stringify(o.book_ids)}</span>
                <strong>${Number(o.total_price).toFixed(2)}</strong>
              </div>
            ))}
          </div>
        </section>
      )}

      <footer>React + Vite frontend &middot; Node.js/Express API &middot; PostgreSQL</footer>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);

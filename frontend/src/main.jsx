import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

const API_BASE = import.meta.env.VITE_API_URL ?? '';

function App() {
  const [books, setBooks] = useState([]);
  const [orders, setOrders] = useState([]);
  const [selectedBook, setSelectedBook] = useState(null);
  const [message, setMessage] = useState('Loading catalogue...');
  const [orderBanner, setOrderBanner] = useState(null);
  const [submittingId, setSubmittingId] = useState(null);
  const dialogRef = useRef(null);

  async function loadCatalogue() {
    try {
      const [booksRes, ordersRes] = await Promise.all([
        fetch(`${API_BASE}/api/books`),
        fetch(`${API_BASE}/api/orders`)
      ]);
      if (!booksRes.ok) throw new Error('API unavailable');
      setBooks(await booksRes.json());
      if (ordersRes.ok) {
        setOrders(await ordersRes.json());
      }
      setMessage('');
    } catch {
      setMessage('Could not load books. Check that the backend is running.');
    }
  }

  useEffect(() => {
    loadCatalogue();
  }, []);

  async function openBookDetails(bookId) {
    try {
      const res = await fetch(`${API_BASE}/api/books/${bookId}`);
      if (!res.ok) throw new Error('Could not fetch book details');
      const detail = await res.json();
      setSelectedBook(detail);
      if (dialogRef.current && !dialogRef.current.open) {
        dialogRef.current.showModal();
      }
    } catch {
      setOrderBanner({ type: 'error', text: 'Failed to load book details.' });
    }
  }

  function closeDetailsDialog() {
    if (dialogRef.current?.open) {
      dialogRef.current.close();
    }
  }

  async function placeOrder(book) {
    setSubmittingId(book.id);
    try {
      const res = await fetch(`${API_BASE}/api/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookIds: [book.id] })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Order failed');
      setOrderBanner({
        type: 'success',
        text: `${data.message} — Order ${data.orderId} for "${book.title}"`
      });
      const ordersRes = await fetch(`${API_BASE}/api/orders`);
      if (ordersRes.ok) {
        setOrders(await ordersRes.json());
      }
    } catch (err) {
      setOrderBanner({ type: 'error', text: err.message || 'Could not place demo order.' });
    } finally {
      setSubmittingId(null);
    }
  }

  return (
    <main>
      <header>
        <h1>Campus Bookstore</h1>
        <p>Browse course &amp; engineering books, inspect details, and place demo orders</p>
      </header>

      {orderBanner && (
        <div
          className={`status-banner ${orderBanner.type}`}
          role="status"
          aria-live="polite"
        >
          <span>{orderBanner.text}</span>
          <button
            type="button"
            className="banner-dismiss"
            onClick={() => setOrderBanner(null)}
            aria-label="Dismiss notification"
          >
            Dismiss
          </button>
        </div>
      )}

      {message && <p className="loading-msg">{message}</p>}

      <section className="grid" aria-label="Book catalogue">
        {books.map((b) => (
          <article key={b.id} className="book-card">
            <div className="book-meta">Book #{b.id}</div>
            <h2>{b.title}</h2>
            <p className="author">by {b.author}</p>
            <strong className="price">${Number(b.price).toFixed(2)}</strong>
            <div className="actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => openBookDetails(b.id)}
              >
                View details
              </button>
              <button
                type="button"
                disabled={submittingId === b.id}
                onClick={() => placeOrder(b)}
              >
                {submittingId === b.id ? 'Ordering...' : 'Place demo order'}
              </button>
            </div>
          </article>
        ))}
      </section>

      {orders.length > 0 && (
        <section className="orders-section" aria-label="Recent demo orders">
          <h2>Recent Demo Orders</h2>
          <ul className="orders-list">
            {orders.slice(0, 5).map((o) => (
              <li key={o.id}>
                <code>{o.order_ref}</code> — Book IDs: {JSON.stringify(o.book_ids)}
              </li>
            ))}
          </ul>
        </section>
      )}

      <dialog
        ref={dialogRef}
        className="book-dialog"
        aria-labelledby="book-dialog-title"
        closedby="any"
      >
        {selectedBook && (
          <div className="dialog-content">
            <h1 id="book-dialog-title">{selectedBook.title}</h1>
            <p className="author">by {selectedBook.author}</p>
            <p className="dialog-desc">
              {selectedBook.description || 'University bookstore edition.'}
            </p>
            <dl className="dialog-meta">
              <div>
                <dt>Catalogue ID</dt>
                <dd>#{selectedBook.id}</dd>
              </div>
              <div>
                <dt>Price</dt>
                <dd>${Number(selectedBook.price).toFixed(2)}</dd>
              </div>
            </dl>
            <form method="dialog" className="dialog-actions">
              <button type="submit" className="btn-secondary" autoFocus>
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  placeOrder(selectedBook);
                  closeDetailsDialog();
                }}
              >
                Place demo order
              </button>
            </form>
          </div>
        )}
      </dialog>

      <footer>React frontend · Node.js API · PostgreSQL · Kubernetes &amp; Prometheus</footer>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);

import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

// Defaults to relative path ('') so Nginx/Vite proxies /api -> backend in Docker & Kubernetes.
const API_BASE = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');

function App() {
  const [books, setBooks] = useState([]);
  const [loadingBooks, setLoadingBooks] = useState(true);
  const [booksError, setBooksError] = useState('');

  const [selectedBook, setSelectedBook] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [orderingBookId, setOrderingBookId] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const [orders, setOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [ordersError, setOrdersError] = useState('');

  async function loadBooks() {
    setLoadingBooks(true);
    setBooksError('');
    try {
      const r = await fetch(`${API_BASE}/api/books`);
      if (!r.ok) {
        const body = await r.json().catch(() => ({}));
        throw new Error(body.error || `API unavailable (${r.status})`);
      }
      setBooks(await r.json());
    } catch (err) {
      setBooksError(err.message || 'Could not load books. Check that the backend is running.');
    } finally {
      setLoadingBooks(false);
    }
  }

  async function loadOrders() {
    setLoadingOrders(true);
    setOrdersError('');
    try {
      const r = await fetch(`${API_BASE}/api/orders`);
      if (!r.ok) {
        const body = await r.json().catch(() => ({}));
        throw new Error(body.error || `Could not load orders (${r.status})`);
      }
      setOrders(await r.json());
    } catch (err) {
      setOrdersError(err.message || 'Could not load order history.');
    } finally {
      setLoadingOrders(false);
    }
  }

  useEffect(() => {
    loadBooks();
    loadOrders();
  }, []);

  async function viewDetails(book) {
    setLoadingDetail(true);
    setSelectedBook(book);
    try {
      const r = await fetch(`${API_BASE}/api/books/${book.id}`);
      if (!r.ok) throw new Error('Could not fetch book details');
      const fullBook = await r.json();
      setSelectedBook(fullBook);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setLoadingDetail(false);
    }
  }

  async function order(book) {
    setOrderingBookId(book.id);
    setFeedback(null);
    try {
      const r = await fetch(`${API_BASE}/api/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookIds: [book.id] }),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) {
        throw new Error(data.error || `Order failed (${r.status})`);
      }
      setFeedback({
        type: 'success',
        text: `${data.message}: ${data.orderId} for "${book.title}" ($${Number(data.totalAmount ?? book.price).toFixed(2)})`,
      });
      await loadOrders();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.message || 'Could not place demo order.',
      });
    } finally {
      setOrderingBookId(null);
    }
  }

  return (
    <main>
      <header>
        <h1>Campus Bookstore</h1>
        <p>Explore the catalogue, view book details, and place demo orders</p>
      </header>

      {feedback && (
        <div className={`banner ${feedback.type === 'error' ? 'banner-error' : 'banner-success'}`} role="status">
          <span>{feedback.text}</span>
          <button type="button" className="secondary" onClick={() => setFeedback(null)}>
            Dismiss
          </button>
        </div>
      )}

      {loadingBooks && (
        <div className="banner banner-info" role="status">
          <span>Loading catalogue...</span>
        </div>
      )}

      {booksError && (
        <div className="banner banner-error" role="alert">
          <span>{booksError}</span>
          <button type="button" onClick={loadBooks}>
            Retry
          </button>
        </div>
      )}

      {!loadingBooks && !booksError && books.length === 0 && (
        <div className="banner banner-info">
          <span>No books are currently available in the catalogue.</span>
        </div>
      )}

      <section className="grid" aria-label="Book catalogue">
        {books.map((b) => (
          <article key={b.id}>
            <div>
              {b.category && <span className="badge">{b.category}</span>}
              <h2>{b.title}</h2>
              <p className="author">by {b.author}</p>
            </div>
            <div>
              <strong className="price">${Number(b.price).toFixed(2)}</strong>
              <div className="actions">
                <button
                  type="button"
                  className="secondary"
                  onClick={() => viewDetails(b)}
                >
                  View details
                </button>
                <button
                  type="button"
                  disabled={orderingBookId === b.id}
                  onClick={() => order(b)}
                >
                  {orderingBookId === b.id ? 'Placing order...' : 'Place demo order'}
                </button>
              </div>
            </div>
          </article>
        ))}
      </section>

      {selectedBook && (
        <section className="details-panel" aria-label="Book details">
          <div className="details-header">
            <div>
              {selectedBook.category && <span className="badge">{selectedBook.category}</span>}
              <h2>{selectedBook.title}</h2>
              <p className="author">by {selectedBook.author}</p>
            </div>
            <button type="button" className="secondary" onClick={() => setSelectedBook(null)}>
              Close
            </button>
          </div>
          {loadingDetail ? (
            <p>Loading book details...</p>
          ) : (
            <>
              <p>{selectedBook.description || 'No description provided.'}</p>
              <div className="meta-row">
                <span><strong>Price:</strong> ${Number(selectedBook.price).toFixed(2)}</span>
                {selectedBook.isbn && <span><strong>ISBN:</strong> {selectedBook.isbn}</span>}
                <span><strong>In Stock:</strong> {selectedBook.stock ?? 10}</span>
              </div>
              <button
                type="button"
                disabled={orderingBookId === selectedBook.id}
                onClick={() => order(selectedBook)}
              >
                {orderingBookId === selectedBook.id ? 'Placing order...' : 'Place demo order'}
              </button>
            </>
          )}
        </section>
      )}

      <section className="orders-section" aria-label="Recent demo orders">
        <div className="orders-header">
          <h2>Recent Demo Orders</h2>
          <button type="button" className="secondary" onClick={loadOrders} disabled={loadingOrders}>
            {loadingOrders ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
        {ordersError && <p className="banner banner-error">{ordersError}</p>}
        {!loadingOrders && !ordersError && orders.length === 0 && (
          <p>No demo orders placed yet.</p>
        )}
        {orders.length > 0 && (
          <ul className="orders-list">
            {orders.map((o) => (
              <li key={o.orderId} className="order-row">
                <div>
                  <strong>{o.orderId}</strong> · {o.status}
                  <div className="order-sub">
                    {o.items?.map((item) => `${item.title} (x${item.quantity})`).join(', ')}
                  </div>
                </div>
                <div>
                  <strong>${Number(o.totalAmount).toFixed(2)}</strong>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <footer>React frontend · Node API · PostgreSQL</footer>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);

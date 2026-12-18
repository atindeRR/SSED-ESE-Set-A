import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

const API_BASE = import.meta.env.VITE_API_URL ?? '';

function App() {
  const [books, setBooks] = useState([]);
  const [orders, setOrders] = useState([]);
  const [health, setHealth] = useState('checking');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [orderingId, setOrderingId] = useState(null);
  const [notice, setNotice] = useState(null);
  const [showAdd, setShowAdd] = useState(false);
  const [newBook, setNewBook] = useState({ title: '', author: '', price: '' });

  async function loadAll() {
    try {
      const [booksRes, ordersRes, healthRes] = await Promise.all([
        fetch(`${API_BASE}/api/books`),
        fetch(`${API_BASE}/api/orders`),
        fetch(`${API_BASE}/health`)
      ]);
      if (!booksRes.ok) throw new Error('API unavailable');
      setBooks(await booksRes.json());
      if (ordersRes.ok) setOrders(await ordersRes.json());
      setHealth(healthRes.ok ? 'connected' : 'degraded');
    } catch {
      setHealth('offline');
      setNotice({ type: 'error', text: 'Could not load books. Check that the backend is running.' });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function placeOrder(book) {
    setOrderingId(book.id);
    try {
      const r = await fetch(`${API_BASE}/api/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookIds: [book.id] })
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || 'Order failed');
      setNotice({
        type: 'ok',
        text: `${data.message} for "${book.title}" — Order ID: ${data.orderId}`
      });
      const ordersRes = await fetch(`${API_BASE}/api/orders`);
      if (ordersRes.ok) setOrders(await ordersRes.json());
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Failed to place order' });
    } finally {
      setOrderingId(null);
    }
  }

  async function handleAddBook(e) {
    e.preventDefault();
    try {
      const r = await fetch(`${API_BASE}/api/books`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newBook.title.trim(),
          author: newBook.author.trim(),
          price: Number(newBook.price || 0)
        })
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || 'Failed to add book');
      setNewBook({ title: '', author: '', price: '' });
      setShowAdd(false);
      setNotice({ type: 'ok', text: `Added "${data.title}" to catalogue.` });
      await loadAll();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  }

  const filteredBooks = books.filter(
    (b) =>
      b.title.toLowerCase().includes(search.toLowerCase()) ||
      b.author.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <main>
      <header className="hero">
        <div>
          <h1>Campus Bookstore</h1>
          <p>Cloud-Native Online Catalogue · Kubernetes &amp; PostgreSQL</p>
        </div>
        <div className="stats">
          <span className={`pill ${health === 'connected' ? 'ok' : ''}`}>
            API &amp; DB: {health}
          </span>
          <span className="pill">{books.length} Books</span>
          <span className="pill">{orders.length} Orders</span>
        </div>
      </header>

      <div className="toolbar">
        <input
          className="search-input"
          type="search"
          placeholder="Search by book title or author..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button className="btn btn-secondary" onClick={() => setShowAdd(!showAdd)}>
          {showAdd ? 'Cancel' : '+ Add Book'}
        </button>
      </div>

      {notice && (
        <div className={`toast ${notice.type === 'error' ? 'error' : ''}`}>
          <span>{notice.text}</span>
          <button
            className="btn btn-secondary"
            style={{ padding: '4px 10px', fontSize: '0.8rem' }}
            onClick={() => setNotice(null)}
          >
            Dismiss
          </button>
        </div>
      )}

      {showAdd && (
        <form className="add-form" onSubmit={handleAddBook}>
          <label>
            Title
            <input
              required
              value={newBook.title}
              onChange={(e) => setNewBook({ ...newBook, title: e.target.value })}
              placeholder="e.g. Site Reliability Engineering"
            />
          </label>
          <label>
            Author
            <input
              required
              value={newBook.author}
              onChange={(e) => setNewBook({ ...newBook, author: e.target.value })}
              placeholder="e.g. Betsy Beyer"
            />
          </label>
          <label>
            Price ($)
            <input
              type="number"
              step="0.01"
              min="0"
              required
              value={newBook.price}
              onChange={(e) => setNewBook({ ...newBook, price: e.target.value })}
              placeholder="39.99"
            />
          </label>
          <button className="btn" type="submit">
            Save Book
          </button>
        </form>
      )}

      {loading ? (
        <p style={{ marginTop: 24, color: '#64748b' }}>Loading catalogue...</p>
      ) : (
        <section className="grid">
          {filteredBooks.map((b) => (
            <article className="card" key={b.id}>
              <div>
                <span className="card-badge">Book #{b.id}</span>
                <h2>{b.title}</h2>
                <p className="author">by {b.author}</p>
              </div>
              <div className="card-footer">
                <strong className="price">${Number(b.price).toFixed(2)}</strong>
                <button
                  className="btn"
                  disabled={orderingId === b.id}
                  onClick={() => placeOrder(b)}
                >
                  {orderingId === b.id ? 'Ordering...' : 'Place demo order'}
                </button>
              </div>
            </article>
          ))}
        </section>
      )}

      {orders.length > 0 && (
        <section className="orders-panel">
          <h3>Recent Persisted Orders ({orders.length})</h3>
          <div className="orders-list">
            {orders.slice(0, 5).map((o) => (
              <div className="order-row" key={o.id}>
                <strong>{o.order_code}</strong>
                <span>Book IDs: {JSON.stringify(o.book_ids)}</span>
                <span>{new Date(o.created_at).toLocaleString()}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <footer>React + Vite · Node.js/Express · PostgreSQL · Prometheus &amp; Grafana</footer>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);

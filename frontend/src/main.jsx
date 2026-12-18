import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

const API_BASE = import.meta.env.VITE_API_URL ?? '';

function getInitials(title) {
  return title
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');
}

function App() {
  const [books, setBooks] = useState([]);
  const [orders, setOrders] = useState([]);
  const [health, setHealth] = useState({ status: 'checking', database: 'checking' });
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [banner, setBanner] = useState(null);

  const [activeTab, setActiveTab] = useState('catalogue');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('id');

  const [selectedBook, setSelectedBook] = useState(null);
  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [newBook, setNewBook] = useState({
    title: '',
    author: '',
    price: '29.99',
    description: ''
  });

  async function loadAll() {
    setLoading(true);
    setErrorMsg('');
    try {
      const [booksRes, ordersRes, healthRes] = await Promise.all([
        fetch(`${API_BASE}/api/books`),
        fetch(`${API_BASE}/api/orders`),
        fetch(`${API_BASE}/health`)
      ]);
      if (!booksRes.ok) throw new Error('API unavailable');
      setBooks(await booksRes.json());
      if (ordersRes.ok) setOrders(await ordersRes.json());
      if (healthRes.ok) {
        setHealth(await healthRes.json());
      } else {
        setHealth({ status: 'degraded', database: 'disconnected' });
      }
    } catch {
      setErrorMsg('Could not load catalogue. Verify that the backend API is running.');
      setHealth({ status: 'offline', database: 'disconnected' });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  const bookMap = useMemo(() => {
    const map = new Map();
    books.forEach((b) => map.set(b.id, b));
    return map;
  }, [books]);

  const filteredBooks = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = books.filter((b) => {
      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        (b.description || '').toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'price-asc') return Number(a.price) - Number(b.price);
      if (sortBy === 'price-desc') return Number(b.price) - Number(a.price);
      if (sortBy === 'title') return a.title.localeCompare(b.title);
      return a.id - b.id;
    });
  }, [books, search, sortBy]);

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.qty, 0),
    [cart]
  );

  const cartSubtotal = useMemo(
    () => cart.reduce((sum, item) => sum + Number(item.book.price) * item.qty, 0),
    [cart]
  );

  async function viewDetails(bookId) {
    try {
      const r = await fetch(`${API_BASE}/api/books/${bookId}`);
      if (!r.ok) throw new Error('Could not load book details');
      setSelectedBook(await r.json());
    } catch {
      setBanner({ type: 'error', text: 'Failed to load book details.' });
    }
  }

  function addToCart(book) {
    setCart((prev) => {
      const existing = prev.find((i) => i.book.id === book.id);
      if (existing) {
        return prev.map((i) => (i.book.id === book.id ? { ...i, qty: i.qty + 1 } : i));
      }
      return [...prev, { book, qty: 1 }];
    });
    setBanner({ type: 'success', text: `Added "${book.title}" to cart.` });
  }

  function updateQty(bookId, delta) {
    setCart((prev) =>
      prev
        .map((i) => (i.book.id === bookId ? { ...i, qty: i.qty + delta } : i))
        .filter((i) => i.qty > 0)
    );
  }

  async function placeOrder(bookIds, label) {
    setSubmitting(true);
    try {
      const r = await fetch(`${API_BASE}/api/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookIds })
      });
      if (!r.ok) throw new Error('Order failed');
      const data = await r.json();
      setBanner({
        type: 'success',
        text: `${data.message} (${data.orderId}) for ${label}`
      });
      const ordersRes = await fetch(`${API_BASE}/api/orders`);
      if (ordersRes.ok) setOrders(await ordersRes.json());
      return true;
    } catch {
      setBanner({ type: 'error', text: `Failed to place demo order for ${label}.` });
      return false;
    } finally {
      setSubmitting(false);
    }
  }

  async function checkoutCart() {
    if (cart.length === 0) return;
    const bookIds = cart.flatMap((i) => Array(i.qty).fill(i.book.id));
    const ok = await placeOrder(bookIds, `${cartCount} item(s) ($${cartSubtotal.toFixed(2)})`);
    if (ok) {
      setCart([]);
      setCartOpen(false);
    }
  }

  async function handleCreateBook(e) {
    e.preventDefault();
    if (!newBook.title.trim() || !newBook.author.trim()) return;
    setSubmitting(true);
    try {
      const r = await fetch(`${API_BASE}/api/books`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newBook.title.trim(),
          author: newBook.author.trim(),
          price: Number(newBook.price) || 0,
          description: newBook.description.trim()
        })
      });
      if (!r.ok) throw new Error('Create book failed');
      const created = await r.json();
      setBooks((prev) => [...prev, created]);
      setNewBook({ title: '', author: '', price: '29.99', description: '' });
      setAddModalOpen(false);
      setBanner({ type: 'success', text: `Added "${created.title}" (#${created.id}) to catalogue.` });
    } catch {
      setBanner({ type: 'error', text: 'Could not add book to catalogue.' });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="app-shell">
      <header className="hero">
        <div className="hero-top">
          <div>
            <span className="brand-eyebrow">University Cloud Bookstore · Kubernetes &amp; PostgreSQL</span>
            <h1>Campus Bookstore</h1>
            <p className="hero-subtitle">
              Browse technical textbooks, inspect edition details, add titles, and place persistent demo orders.
            </p>
          </div>
          <div className="hero-actions">
            <span className="status-pill" title="Backend & PostgreSQL health">
              <span className={`status-dot ${health.status === 'ok' ? 'ok' : health.status === 'checking' ? '' : 'err'}`} />
              {health.status === 'ok' ? 'API & PostgreSQL Online' : 'Checking API...'}
            </span>
            <button className="ghost-light" onClick={() => setAddModalOpen(true)}>
              + Add Book
            </button>
            <button className="cart-btn" onClick={() => setCartOpen(true)}>
              Cart ({cartCount})
            </button>
          </div>
        </div>

        <div className="hero-stats">
          <div className="stat-card">
            <span className="stat-label">Catalogue Titles</span>
            <span className="stat-value">{books.length}</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Items in Cart</span>
            <span className="stat-value">{cartCount}</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Recorded Orders</span>
            <span className="stat-value">{orders.length}</span>
          </div>
        </div>
      </header>

      {banner && (
        <div className={`banner ${banner.type}`} role="status">
          <span>{banner.text}</span>
          <button className="dismiss-btn" onClick={() => setBanner(null)}>
            Dismiss
          </button>
        </div>
      )}

      <div className="toolbar">
        <div className="tabs">
          <button
            className={`tab-btn ${activeTab === 'catalogue' ? 'active' : ''}`}
            onClick={() => setActiveTab('catalogue')}
          >
            Catalogue ({books.length})
          </button>
          <button
            className={`tab-btn ${activeTab === 'orders' ? 'active' : ''}`}
            onClick={() => setActiveTab('orders')}
          >
            Recent Orders ({orders.length})
          </button>
        </div>

        {activeTab === 'catalogue' && (
          <div className="filters">
            <input
              type="search"
              className="search-input"
              placeholder="Search books by title, author, topic..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              className="sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort books"
            >
              <option value="id">Sort: Featured</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="title">Title: A – Z</option>
            </select>
          </div>
        )}
      </div>

      {loading && <div className="empty-state">Loading bookstore catalogue...</div>}
      {!loading && errorMsg && <div className="empty-state">{errorMsg}</div>}

      {!loading && !errorMsg && activeTab === 'catalogue' && (
        filteredBooks.length === 0 ? (
          <div className="empty-state">No books match "{search}".</div>
        ) : (
          <section className="grid">
            {filteredBooks.map((b, idx) => (
              <article className="book-card" key={b.id}>
                <div className={`book-cover palette-${(idx % 4) + 1}`}>
                  <span className="book-badge">Edition #{b.id}</span>
                  <span className="book-monogram">{getInitials(b.title)}</span>
                </div>
                <div className="book-body">
                  <h2>{b.title}</h2>
                  <p className="author">by {b.author}</p>
                  <p className="snippet">
                    {b.description || 'Recommended university engineering & cloud computing textbook.'}
                  </p>
                  <div className="price-row">
                    <strong className="price">${Number(b.price).toFixed(2)}</strong>
                    <span className="stock-tag">In Stock</span>
                  </div>
                  <div className="actions">
                    <button className="secondary" onClick={() => viewDetails(b.id)}>
                      Details
                    </button>
                    <button className="secondary" onClick={() => addToCart(b)}>
                      + Cart
                    </button>
                    <button
                      disabled={submitting}
                      onClick={() => placeOrder([b.id], `"${b.title}"`)}
                    >
                      Order
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </section>
        )
      )}

      {!loading && !errorMsg && activeTab === 'orders' && (
        <section className="orders-panel">
          <div className="modal-header">
            <div>
              <h2>Recent Demo Orders</h2>
              <p className="author">Persisted in PostgreSQL across container and Pod restarts</p>
            </div>
            <button className="secondary" onClick={loadAll}>
              Refresh
            </button>
          </div>
          {orders.length === 0 ? (
            <div className="empty-state">No demo orders placed yet.</div>
          ) : (
            <div className="orders-list">
              {orders.map((ord) => {
                const titles = (ord.book_ids || []).map(
                  (id) => bookMap.get(id)?.title || `Book #${id}`
                );
                return (
                  <div className="order-row" key={ord.id}>
                    <div>
                      <div className="order-id">{ord.order_id}</div>
                      <div className="order-meta">
                        Items: {titles.length > 0 ? titles.join(', ') : 'Demo order'}
                      </div>
                    </div>
                    <span className="stock-tag">
                      {new Date(ord.created_at).toLocaleString()}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {selectedBook && (
        <div className="modal-backdrop" onClick={() => setSelectedBook(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <span className="stock-tag">Book #{selectedBook.id}</span>
                <h2>{selectedBook.title}</h2>
                <p className="author">by {selectedBook.author}</p>
              </div>
              <button className="close-btn" onClick={() => setSelectedBook(null)}>
                ×
              </button>
            </div>
            <p>{selectedBook.description || 'University bookstore textbook edition.'}</p>
            <p className="order-meta">
              Price: <strong>${Number(selectedBook.price).toFixed(2)}</strong> · Added{' '}
              {new Date(selectedBook.created_at).toLocaleDateString()}
            </p>
            <div className="actions">
              <button className="secondary" onClick={() => setSelectedBook(null)}>
                Close
              </button>
              <button
                className="secondary"
                onClick={() => {
                  addToCart(selectedBook);
                  setSelectedBook(null);
                }}
              >
                Add to Cart
              </button>
              <button
                disabled={submitting}
                onClick={() => {
                  placeOrder([selectedBook.id], `"${selectedBook.title}"`);
                  setSelectedBook(null);
                }}
              >
                Order Now
              </button>
            </div>
          </div>
        </div>
      )}

      {addModalOpen && (
        <div className="modal-backdrop" onClick={() => setAddModalOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Add New Book</h2>
              <button className="close-btn" onClick={() => setAddModalOpen(false)}>
                ×
              </button>
            </div>
            <form className="form-grid" onSubmit={handleCreateBook}>
              <label>
                Book Title
                <input
                  className="field-input"
                  required
                  value={newBook.title}
                  onChange={(e) => setNewBook({ ...newBook, title: e.target.value })}
                  placeholder="e.g. Kubernetes Patterns"
                />
              </label>
              <label>
                Author
                <input
                  className="field-input"
                  required
                  value={newBook.author}
                  onChange={(e) => setNewBook({ ...newBook, author: e.target.value })}
                  placeholder="e.g. Bilgin Ibryam"
                />
              </label>
              <label>
                Price (USD)
                <input
                  className="field-input"
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={newBook.price}
                  onChange={(e) => setNewBook({ ...newBook, price: e.target.value })}
                />
              </label>
              <label>
                Description
                <textarea
                  className="field-textarea"
                  rows={3}
                  value={newBook.description}
                  onChange={(e) => setNewBook({ ...newBook, description: e.target.value })}
                  placeholder="Short description of the book..."
                />
              </label>
              <div className="actions">
                <button type="button" className="secondary" onClick={() => setAddModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" disabled={submitting}>
                  {submitting ? 'Saving...' : 'Save Book'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {cartOpen && (
        <div className="drawer-backdrop" onClick={() => setCartOpen(false)}>
          <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Shopping Cart ({cartCount})</h2>
              <button className="close-btn" onClick={() => setCartOpen(false)}>
                ×
              </button>
            </div>
            <div className="cart-items">
              {cart.length === 0 ? (
                <div className="empty-state">Your cart is empty. Add books from the catalogue.</div>
              ) : (
                cart.map(({ book, qty }) => (
                  <div className="cart-item" key={book.id}>
                    <div>
                      <strong>{book.title}</strong>
                      <div className="order-meta">
                        ${Number(book.price).toFixed(2)} each
                      </div>
                    </div>
                    <div className="qty-controls">
                      <button className="qty-btn" onClick={() => updateQty(book.id, -1)}>
                        -
                      </button>
                      <span>{qty}</span>
                      <button className="qty-btn" onClick={() => updateQty(book.id, 1)}>
                        +
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
            <div className="cart-footer">
              <div className="cart-total">
                <span>Subtotal</span>
                <span>${cartSubtotal.toFixed(2)}</span>
              </div>
              <button
                style={{ width: '100%' }}
                disabled={cart.length === 0 || submitting}
                onClick={checkoutCart}
              >
                {submitting ? 'Placing Order...' : 'Place Demo Order'}
              </button>
            </div>
          </div>
        </div>
      )}

      <footer>
        <span>React + Vite · Express API · PostgreSQL · Kubernetes</span>
        <span>PromQL Metrics &amp; Grafana Monitoring Enabled</span>
      </footer>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);

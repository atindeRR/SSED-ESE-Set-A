import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

const API_BASE = import.meta.env.VITE_API_URL ?? '';

function App() {
  const [books, setBooks] = useState([]);
  const [selectedBook, setSelectedBook] = useState(null);
  const [message, setMessage] = useState('Loading catalogue...');
  const [orderBanner, setOrderBanner] = useState('');
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [price, setPrice] = useState('');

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
      if (r.ok) {
        setSelectedBook(await r.json());
        return;
      }
    } catch {
      // Fallback to in-memory item if detail fetch fails
    }
    setSelectedBook(book);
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
      setOrderBanner(`${data.message} — "${book.title}" (Order ID: ${data.orderId})`);
    } catch (err) {
      setOrderBanner(`Order error: ${err.message}`);
    }
  }

  async function addBook(e) {
    e.preventDefault();
    if (!title.trim() || !author.trim()) return;
    try {
      const r = await fetch(`${API_BASE}/api/books`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          author: author.trim(),
          price: Number(price) || 0
        })
      });
      if (!r.ok) throw new Error('Failed to add book');
      setTitle('');
      setAuthor('');
      setPrice('');
      await load();
    } catch (err) {
      setOrderBanner(`Could not add book: ${err.message}`);
    }
  }

  return (
    <main>
      <header>
        <h1>Campus Bookstore</h1>
        <p>Browse books, inspect details, and place demo orders</p>
      </header>

      {orderBanner && (
        <div className="banner" role="status">
          <span>{orderBanner}</span>
          <button className="secondary" onClick={() => setOrderBanner('')}>Dismiss</button>
        </div>
      )}

      {message && <p className="status">{message}</p>}

      <section className="grid">
        {books.map((b) => (
          <article key={b.id}>
            <h2>{b.title}</h2>
            <p className="author">by {b.author}</p>
            <strong>${Number(b.price).toFixed(2)}</strong>
            <div className="actions">
              <button onClick={() => order(b)}>Place demo order</button>
              <button className="secondary" onClick={() => viewDetails(b)}>Details</button>
            </div>
          </article>
        ))}
      </section>

      {selectedBook && (
        <section className="details-card">
          <div className="details-header">
            <h3>{selectedBook.title}</h3>
            <button className="secondary" onClick={() => setSelectedBook(null)}>Close</button>
          </div>
          <p><strong>Author:</strong> {selectedBook.author}</p>
          <p><strong>Price:</strong> ${Number(selectedBook.price).toFixed(2)}</p>
          <p><strong>Book ID:</strong> #{selectedBook.id}</p>
          <p>{selectedBook.description || 'No additional description available.'}</p>
          <button onClick={() => order(selectedBook)}>Order this book</button>
        </section>
      )}

      <section className="add-book">
        <h3>Add a Book to Catalogue</h3>
        <form onSubmit={addBook}>
          <input
            placeholder="Book title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <input
            placeholder="Author"
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
            required
          />
          <input
            type="number"
            step="0.01"
            min="0"
            placeholder="Price (USD)"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
          />
          <button type="submit">Add Book</button>
        </form>
      </section>

      <footer>React frontend · Node.js/Express API · PostgreSQL · Kubernetes &amp; Prometheus</footer>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);

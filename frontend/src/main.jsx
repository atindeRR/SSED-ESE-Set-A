import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

const API_BASE = import.meta.env.VITE_API_URL ?? '';

function App() {
  const [books, setBooks] = useState([]);
  const [selectedBook, setSelectedBook] = useState(null);
  const [orderResult, setOrderResult] = useState(null);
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

  async function order(book) {
    try {
      const r = await fetch(`${API_BASE}/api/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookIds: [book.id] }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || 'Order failed');
      setOrderResult({ ...data, bookTitle: book.title });
    } catch (err) {
      setOrderResult({ error: err.message || 'Could not place order.' });
    }
  }

  return (
    <main>
      <header>
        <h1>Campus Bookstore</h1>
        <p>Explore the starter catalogue</p>
      </header>

      {orderResult && (
        <section className={orderResult.error ? 'banner error' : 'banner success'} role="status">
          {orderResult.error ? (
            <p>Order failed: {orderResult.error}</p>
          ) : (
            <p>
              <strong>{orderResult.message}</strong> — Order ID: <code>{orderResult.orderId}</code> (Book:{' '}
              {orderResult.bookTitle}, Book IDs: [{orderResult.bookIds.join(', ')}])
            </p>
          )}
          <button className="secondary" onClick={() => setOrderResult(null)}>
            Dismiss
          </button>
        </section>
      )}

      {message && <p>{message}</p>}

      <section className="grid">
        {books.map((b) => (
          <article key={b.id}>
            <h2>{b.title}</h2>
            <p>by {b.author}</p>
            <strong>${Number(b.price).toFixed(2)}</strong>
            <div className="actions">
              <button onClick={() => order(b)}>Place demo order</button>
              <button className="secondary" onClick={() => setSelectedBook(b)}>
                View details
              </button>
            </div>
          </article>
        ))}
      </section>

      {selectedBook && (
        <section className="details">
          <div className="details-header">
            <h2>Book Details</h2>
            <button className="secondary" onClick={() => setSelectedBook(null)}>
              Close
            </button>
          </div>
          <p>
            <strong>ID:</strong> {selectedBook.id}
          </p>
          <p>
            <strong>Title:</strong> {selectedBook.title}
          </p>
          <p>
            <strong>Author:</strong> {selectedBook.author}
          </p>
          <p>
            <strong>Price:</strong> ${Number(selectedBook.price).toFixed(2)}
          </p>
          <button onClick={() => order(selectedBook)}>Place demo order for this book</button>
        </section>
      )}

      <footer>React frontend · Node API · PostgreSQL</footer>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);

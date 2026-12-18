import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

const API_BASE = import.meta.env.VITE_API_URL ?? '';

function App() {
  const [books, setBooks] = useState([]);
  const [selectedBook, setSelectedBook] = useState(null);
  const [orderNotice, setOrderNotice] = useState('');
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

  async function viewDetails(bookId) {
    try {
      const r = await fetch(`${API_BASE}/api/books/${bookId}`);
      if (!r.ok) throw new Error('Failed to load book details');
      setSelectedBook(await r.json());
    } catch {
      setOrderNotice('Could not load book details.');
    }
  }

  async function order(book) {
    try {
      const r = await fetch(`${API_BASE}/api/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookIds: [book.id] })
      });
      if (!r.ok) throw new Error('Order request failed');
      const data = await r.json();
      setOrderNotice(`${data.message} for "${book.title}" (Order ID: ${data.orderId})`);
    } catch {
      setOrderNotice('Failed to place demo order. Please try again.');
    }
  }

  return (
    <main>
      <header>
        <h1>Campus Bookstore</h1>
        <p>Explore the starter catalogue</p>
      </header>

      {orderNotice && (
        <div className="notice" role="status">
          <span>{orderNotice}</span>
          <button className="secondary" onClick={() => setOrderNotice('')}>Dismiss</button>
        </div>
      )}

      {selectedBook && (
        <section className="details-card">
          <div>
            <h2>{selectedBook.title}</h2>
            <p>Author: {selectedBook.author}</p>
            <p>Catalog ID: #{selectedBook.id}</p>
            <p>Price: ${Number(selectedBook.price).toFixed(2)}</p>
          </div>
          <div className="actions">
            <button onClick={() => order(selectedBook)}>Place demo order</button>
            <button className="secondary" onClick={() => setSelectedBook(null)}>Close</button>
          </div>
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
              <button className="secondary" onClick={() => viewDetails(b.id)}>View details</button>
            </div>
          </article>
        ))}
      </section>

      <footer>React frontend · Node API · PostgreSQL</footer>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);

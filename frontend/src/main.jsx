import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

const API_BASE = import.meta.env.VITE_API_URL ?? '';

function App() {
  const [books, setBooks] = useState([]);
  const [message, setMessage] = useState('Loading catalogue...');
  const [orderNotice, setOrderNotice] = useState(null);
  const [selectedBook, setSelectedBook] = useState(null);
  const [busyBookId, setBusyBookId] = useState(null);
  const dialogRef = useRef(null);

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
      if (!r.ok) throw new Error('Book details unavailable');
      const details = await r.json();
      setSelectedBook(details);
      dialogRef.current?.showModal();
    } catch {
      setOrderNotice({ type: 'error', text: 'Could not load book details.' });
    }
  }

  async function order(book) {
    setBusyBookId(book.id);
    try {
      const r = await fetch(`${API_BASE}/api/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookIds: [book.id] }),
      });
      const data = await r.json();
      if (!r.ok) {
        throw new Error(data.error || 'Order request failed');
      }
      setOrderNotice({
        type: 'success',
        text: `${data.message}: "${book.title}" (Order ID: ${data.orderId})`,
      });
    } catch (err) {
      setOrderNotice({
        type: 'error',
        text: err.message || 'Could not submit demo order.',
      });
    } finally {
      setBusyBookId(null);
    }
  }

  return (
    <div className="page">
      <header className="hero">
        <h1>Campus Bookstore</h1>
        <p>Browse course textbooks, inspect details, and place demo orders</p>
      </header>

      <main>
        <div className="status-region" aria-live="polite" aria-atomic="true">
          {orderNotice && (
            <p className={`notice notice-${orderNotice.type}`}>{orderNotice.text}</p>
          )}
        </div>

        {message && <p className="loading-text">{message}</p>}

        <ul className="grid">
          {books.map((b) => (
            <li key={b.id} className="card">
              <article>
                <h2>{b.title}</h2>
                <p className="author">by {b.author}</p>
                <strong className="price">${Number(b.price).toFixed(2)}</strong>
                <div className="actions">
                  <button
                    type="button"
                    className="btn-secondary"
                    aria-label={`View details for ${b.title}`}
                    onClick={() => viewDetails(b.id)}
                  >
                    View details
                  </button>
                  <button
                    type="button"
                    className="btn-primary"
                    aria-label={`Place demo order for ${b.title}`}
                    disabled={busyBookId === b.id}
                    onClick={() => order(b)}
                  >
                    {busyBookId === b.id ? 'Ordering...' : 'Place demo order'}
                  </button>
                </div>
              </article>
            </li>
          ))}
        </ul>

        <dialog
          ref={dialogRef}
          className="book-dialog"
          aria-labelledby="book-dialog-title"
          onClose={() => setSelectedBook(null)}
        >
          {selectedBook && (
            <div className="dialog-body">
              <h1 id="book-dialog-title">{selectedBook.title}</h1>
              <p className="author">by {selectedBook.author}</p>
              <p className="description">
                {selectedBook.description || 'Standard university course edition.'}
              </p>
              <p className="price">Price: ${Number(selectedBook.price).toFixed(2)}</p>
              <form method="dialog" className="dialog-actions">
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => {
                    const book = selectedBook;
                    dialogRef.current?.close();
                    order(book);
                  }}
                >
                  Place demo order
                </button>
                <button type="submit" className="btn-secondary" autoFocus>
                  Close
                </button>
              </form>
            </div>
          )}
        </dialog>
      </main>

      <footer>React frontend · Node API · PostgreSQL · Kubernetes</footer>
    </div>
  );
}

createRoot(document.getElementById('root')).render(<App />);

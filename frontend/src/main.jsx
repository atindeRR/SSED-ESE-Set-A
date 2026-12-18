
import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

// Use relative URLs so Nginx can forward requests to the backend.
const API_BASE = import.meta.env.VITE_API_URL || '';

function App() {
  const [books, setBooks] = useState([]);
  const [message, setMessage] = useState('Loading catalogue...');
  const [loading, setLoading] = useState(false);

  async function loadBooks() {
    try {
      const response = await fetch(`${API_BASE}/api/books`);

      if (!response.ok) {
        throw new Error('Unable to fetch books');
      }

      const data = await response.json();
      setBooks(data);
      setMessage('');
    } catch (error) {
      setMessage('Could not load books. Check backend connection.');
    }
  }

  useEffect(() => {
    loadBooks();
  }, []);

  async function orderBook(book) {
    try {
      setLoading(true);

      const response = await fetch(`${API_BASE}/api/orders`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          bookIds: [book.id]
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Order failed');
      }

      alert(data.message || 'Demo order placed successfully!');
    } catch (error) {
      alert(error.message || 'Could not place order.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main>
      <header>
        <h1>Campus Bookstore</h1>
        <p>Explore the starter catalogue</p>
      </header>

      {message && <p>{message}</p>}

      <section className="grid">
        {books.map((book) => (
          <article key={book.id}>
            <h2>{book.title}</h2>
            <p>By {book.author}</p>

            <strong>
              ${Number(book.price).toFixed(2)}
            </strong>

            <button
              onClick={() => orderBook(book)}
              disabled={loading}
            >
              {loading ? 'Processing...' : 'Place demo order'}
            </button>
          </article>
        ))}
      </section>

      <footer>
        React frontend · Node API · PostgreSQL
      </footer>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);

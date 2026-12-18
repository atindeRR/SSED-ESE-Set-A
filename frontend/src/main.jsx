
import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

function App() {
  const [books, setBooks] = useState([]);
  const [message, setMessage] = useState('Loading catalogue...');

  async function load() {
    try {
      const r = await fetch('/api/books');

      if (!r.ok) {
        throw new Error('API unavailable');
      }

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
      const r = await fetch('/api/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ bookIds: [book.id] })
      });

      const data = await r.json();
      alert(data.message || 'Order request completed');
    } catch {
      alert('Order failed. Please check the backend connection.');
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
        {books.map(book => (
          <article key={book.id}>
            <h2>{book.title}</h2>
            <p>by {book.author}</p>
            <strong>${Number(book.price).toFixed(2)}</strong>
            <button onClick={() => order(book)}>
              Place demo order
            </button>
          </article>
        ))}
      </section>

      <footer>React frontend · Node API · PostgreSQL</footer>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);

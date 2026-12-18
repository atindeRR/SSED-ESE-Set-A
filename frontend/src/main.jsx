
import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

function App() {
  const [books, setBooks] = useState([]);
  const [message, setMessage] = useState('Loading catalogue...');

  async function load() {
    try {
      const response = await fetch('/api/books');

      if (!response.ok) {
        throw new Error('API unavailable');
      }

      const data = await response.json();
      setBooks(data);
      setMessage(data.length === 0 ? 'No books available.' : '');
    } catch (error) {
      setMessage('Could not load books. Check backend connection.');
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function order(book) {
    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          bookIds: [book.id]
        })
      });

      if (!response.ok) {
        throw new Error('Order failed');
      }

      const data = await response.json();
      alert(data.message);
    } catch (error) {
      alert('Could not place order. Please try again.');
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

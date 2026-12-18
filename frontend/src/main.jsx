import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

const api = import.meta.env.VITE_API_URL || '';
function Cover({book}) {
  const blue = book.id % 2 === 1;
  return <div className={blue ? 'cover blue' : 'cover coral'} aria-hidden="true">
    <strong>{book.title}</strong>
    <svg viewBox="0 0 160 112" fill="none" stroke="currentColor" strokeWidth="1.7">
      {Array.from({length: 12}, (_, i) => blue ?
        <ellipse key={i} cx="80" cy="56" rx="52" ry="21" transform={`rotate(${i*15} 80 56)`}/> :
        <path key={i} transform={`translate(0 ${i*6})`} d="M-10 25 C32 -40 81 94 110 20 S159 20 180 14"/>
      )}
    </svg><small>{book.author}</small>
  </div>;
}
function App() {
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(null);
  const [receipt, setReceipt] = useState(null);
  async function load() {
    setLoading(true); setError('');
    try {
      const r = await fetch(api + '/api/books');
      if (!r.ok) throw new Error();
      setBooks(await r.json());
    } catch { setError('Could not load the catalogue.'); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);
  async function order(book) {
    setPending(book.id); setReceipt(null); setError('');
    try {
      const r = await fetch(api + '/api/orders', {
        method: 'POST', headers: {'Content-Type':'application/json'},
        body: JSON.stringify({bookIds:[book.id]})
      });
      if (r.status !== 201) throw new Error();
      setReceipt({...await r.json(), title:book.title});
    } catch { setError('Order failed. Please try again.'); }
    finally { setPending(null); }
  }
  return <>
    <header><div className="wrap">
      <svg width="36" height="32" viewBox="0 0 36 32" fill="none" stroke="currentColor" strokeWidth="2.4">
        <path d="M3 6q9 -1 15 4q6 -5 15 -4v20q-9 -1 -15 3q-6 -4 -15 -3Z M18 10v19"/>
        <path d="M7 2q6 0 11 4q5 -4 11 -4"/>
      </svg>
      Campus Bookstore<span>Student edition</span>
    </div></header>
    <main className="wrap">
      <div className="shelf"><h1>Book catalogue</h1><span>{books.length} {books.length === 1 ? 'title' : 'titles'}</span></div>
      {loading && <p>Loading catalogue…</p>}
      {error && <p role="alert">{error} {!books.length && <button onClick={load}>Retry</button>}</p>}
      <section className="grid">{books.map(book =>
        <article key={book.id}>
          <div className="display"><Cover book={book}/></div>
          <div className="info"><h2>{book.title}</h2><p>{book.author}</p>
            <div className="buy"><strong>${Number(book.price).toFixed(2)}</strong>
              <button disabled={pending !== null} onClick={() => order(book)}>
                {pending === book.id ? 'Ordering…' : 'Place demo order'}
              </button>
            </div>
          </div>
        </article>)}</section>
      {receipt && <div role="status"><b>✓ &nbsp;{receipt.message}</b>
        <span>{receipt.orderId} &nbsp; / &nbsp; {receipt.title}</span>
        <button aria-label="Dismiss" onClick={() => setReceipt(null)}>×</button>
      </div>}
      <footer>Demo orders are saved without payment.</footer>
    </main>
  </>;
}
createRoot(document.getElementById('root')).render(<App />);

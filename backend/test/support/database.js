// Keep HTTP tests independent of PostgreSQL; only the database boundary is stubbed.
import pg from 'pg';
pg.Pool.prototype.query = async function (sql, values) {
  if (sql.startsWith('SELECT COUNT')) return { rows: [{ count: '1' }] };
  if (sql.startsWith('SELECT *')) return { rows: [{ id: 1, title: 'Test Book', author: 'Test Author', price: '12.50' }] };
  if (sql.startsWith('INSERT')) return { rows: [{ id: 2, title: values[0], author: values[1], price: values[2] }] };
  return { rows: [] };
};

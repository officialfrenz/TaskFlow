const { Pool } = require('pg');

const pool = new Pool({
  user: process.env.PGUSER,
  password: process.env.PGPASSWORD,
  database: process.env.PGDATABASE,
  host: process.env.PGHOST,
  port: process.env.PGPORT || 5432,
});

pool.on('connect', () => console.log('[db] connected to postgres'));
pool.on('error', (err) => console.error('[db] unexpected error', err.message));

module.exports = { pool };

const { Pool } = require('pg');

// En Supabase se necesita SSL. Para una base local sin SSL: DB_SSL=false en el .env
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DB_SSL === 'false' ? false : { rejectUnauthorized: false }
});

module.exports = pool;

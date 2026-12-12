// One PostgreSQL connection pool per process.
// On Vercel each function instance gets max: 1 connection through Supabase's Transaction pooler,
// which does NOT support named prepared statements: we only ever call pool.query(text, params).
import pg from 'pg';
import { env } from '../config/env.js';

const { Pool } = pg;

export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  max: env.IS_VERCEL ? 1 : 5,
  idleTimeoutMillis: 10_000,
  connectionTimeoutMillis: 10_000,
  ssl: { rejectUnauthorized: false },
});

// An idle client can error if the pooler drops it; log and let pg replace it instead of crashing.
pool.on('error', (err) => {
  console.error('[db] idle client error:', err.code ?? err.message);
});

/** Shorthand for parameterised queries: query('SELECT ... WHERE id = $1', [id]) */
export const query = (text, params) => pool.query(text, params);

/** Today's date in UTC as the database sees it (used for daily limits). */
export const UTC_TODAY = "(now() AT TIME ZONE 'utc')::date";
